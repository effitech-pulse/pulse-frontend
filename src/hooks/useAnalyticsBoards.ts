import { useEffect, useRef, useSyncExternalStore } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import axios from 'axios';
import { useAuth } from '@/auth/AuthProvider';
import { analyticsBoardsApi } from '@/api/analyticsBoards';
import type {
  AnalyticsScope,
  BoardResponse,
  Capabilities,
  Catalog,
  CreateRequest,
  DashboardDefinition,
  DeleteRequest,
  MutationReceipt,
  OptionRequest,
  Page,
  PreviewRequest,
  Runtime,
  UpdateRequest,
  WidgetDefinition,
} from '@/api/analyticsBoardTypes';
import { AnalyticsMemory } from '@/lib/analyticsDefinition';
import {
  analyticsAbort,
  analyticsDebounce,
  analyticsKey,
} from '@/lib/analyticsRuntime';
import {
  analyticsCanonical,
  StableAnalyticsSubmission,
} from '@/lib/analyticsSubmission';

interface SessionSnapshot {
  capabilities?: Capabilities;
  catalog?: Catalog;
  epoch: number;
  blocked?: boolean;
}
/** Shared only within this QueryClient. No state or tokens enter browser persistence. */
class AnalyticsSession {
  snapshot: SessionSnapshot;
  users = 0;
  detached = false;
  readonly memory = new AnalyticsMemory();
  private boards = new Map<string, AnalyticsMemory>();
  private listeners = new Set<() => void>();
  constructor(epoch: number) {
    this.snapshot = { epoch };
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.snapshot;
  publish(patch: Partial<SessionSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((f) => f());
  }
  board(id: string) {
    let memory = this.boards.get(id);
    if (!memory) {
      memory = new AnalyticsMemory(this.memory.queue);
      this.boards.set(id, memory);
    }
    return memory;
  }
  clear() {
    this.memory.clear();
    for (const memory of this.boards.values()) memory.clear();
    this.boards.clear();
    this.publish({ capabilities: undefined, catalog: undefined });
  }
  acceptCapabilities(value: Capabilities) {
    const old = this.snapshot.capabilities;
    if (
      old &&
      (old.scope_revision !== value.scope_revision ||
        old.namespace !== value.namespace ||
        old.enabled !== value.enabled ||
        old.can_read !== value.can_read ||
        old.can_edit !== value.can_edit ||
        old.can_query !== value.can_query ||
        old.can_create !== value.can_create ||
        old.can_delete !== value.can_delete ||
        old.can_preview !== value.can_preview)
    )
      this.clear();
    this.publish({ capabilities: value, blocked: false });
  }
  requireCatalog() {
    this.memory.handleError(409, 'catalog_changed');
    for (const memory of this.boards.values())
      memory.handleError(409, 'catalog_changed');
    this.publish({ catalog: undefined });
  }
  acceptCatalog(value: Catalog) {
    if (
      this.snapshot.catalog &&
      this.snapshot.catalog.catalog_revision !== value.catalog_revision
    ) {
      for (const memory of this.boards.values())
        memory.handleError(409, 'catalog_changed');
      this.memory.invalidate('widgets');
    }
    this.publish({ catalog: value });
  }
  scope(): AnalyticsScope {
    return {
      epoch: this.snapshot.epoch,
      namespace: this.snapshot.capabilities?.namespace ?? 'account',
      scope_revision: this.snapshot.capabilities?.scope_revision ?? '',
      catalog_revision: this.snapshot.catalog?.catalog_revision ?? '',
    };
  }
  deny() {
    this.clear();
    this.publish({ blocked: true });
  }
}
const sessions = new WeakMap<QueryClient, AnalyticsSession>();
function useSession() {
  const auth = useAuth();
  const client = useQueryClient();
  let existing = sessions.get(client);
  if (!existing || existing.snapshot.epoch !== auth.privateEpoch) {
    existing?.clear();
    existing = new AnalyticsSession(auth.privateEpoch);
    sessions.set(client, existing);
  }
  const session = existing;
  const snapshot = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  );
  const live = useRef(auth);
  live.current = auth;
  useEffect(() => {
    session.users++;
    session.detached = false;
    return () => {
      session.users--;
      session.detached = session.users === 0;
      // StrictMode immediately resubscribes; actual last-unmount still clears.
      queueMicrotask(() => {
        if (session.users === 0) session.clear();
      });
    };
  }, [session]);
  const eligible =
    !auth.privateBlocked &&
    !!auth.principal &&
    (auth.mode === 'legacy' || auth.canOperate);
  const scope = session.scope();
  const ready =
    eligible &&
    !snapshot.blocked &&
    snapshot.capabilities?.enabled === true &&
    !!snapshot.catalog;
  async function request<T>(
    memory: AnalyticsMemory,
    branch: string,
    work: (signal: AbortSignal) => Promise<T>,
    external?: AbortSignal,
  ): Promise<T> {
    if (
      sessions.get(client) !== session ||
      (session.snapshot.blocked && branch !== 'capabilities')
    )
      throw analyticsAbort();
    const privateTicket = live.current.capturePrivate();
    const ticket = memory.capture(
      branch,
      external,
      () => !session.detached && privateTicket.current(),
    );
    try {
      const value = await work(ticket.signal);
      if (!ticket.current() || sessions.get(client) !== session)
        throw analyticsAbort();
      // Scope can change server-side even when /auth/me returns identical account JSON.
      const envelope = value as {
        scope_revision?: string;
        catalog_revision?: string;
        meta?: { scope_revision: string; catalog_revision: string };
        execution_context?: { scope_revision: string };
      };
      const returnedScope =
        envelope?.meta?.scope_revision ??
        envelope?.execution_context?.scope_revision ??
        envelope?.scope_revision;
      if (
        branch !== 'capabilities' &&
        returnedScope !== undefined &&
        returnedScope !== scope.scope_revision
      ) {
        session.deny();
        void client.cancelQueries({ queryKey: ['analytics'] });
        client.removeQueries({ queryKey: ['analytics'] });
        void live.current.refreshSession();
        throw analyticsAbort();
      }
      const returnedCatalog =
        envelope?.meta?.catalog_revision ?? envelope?.catalog_revision;
      if (
        branch !== 'catalog' &&
        returnedCatalog !== undefined &&
        scope.catalog_revision &&
        returnedCatalog !== scope.catalog_revision
      ) {
        session.requireCatalog();
        throw new Error('catalog_changed');
      }
      return value;
    } catch (error) {
      if (!ticket.current() || sessions.get(client) !== session)
        throw analyticsAbort();
      if (axios.isAxiosError(error)) {
        const status = error.response?.status ?? 0;
        const code = error.response?.data?.code ?? '';
        memory.handleError(status, code);
        if (status === 409 && code === 'catalog_changed')
          session.requireCatalog();
        if ([401, 403, 404].includes(status)) {
          session.deny();
          // Invalidating the generation precedes cancel/remove so late callbacks cannot refill caches.
          void client.cancelQueries({ queryKey: ['analytics'] });
          client.removeQueries({ queryKey: ['analytics'] });
          void live.current.refreshSession();
        } else if (
          status === 409 &&
          ['context_expired', 'revision_conflict', 'catalog_changed'].includes(
            code,
          )
        ) {
          void client.cancelQueries({
            queryKey: ['analytics'],
            predicate: (q) =>
              q.queryKey[5] === 'widget' || q.queryKey[5] === 'preview',
          });
          client.removeQueries({
            queryKey: ['analytics'],
            predicate: (q) =>
              q.queryKey[5] === 'widget' || q.queryKey[5] === 'preview',
          });
        }
      }
      throw error;
    }
  }
  return { auth, client, session, snapshot, scope, ready, eligible, request };
}
const readPolicy = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  staleTime: Infinity,
  gcTime: 0,
} as const;
export function useAnalyticsCapabilities() {
  const s = useSession();
  const query = useQuery({
    ...readPolicy,
    queryKey: analyticsKey(
      {
        ...s.scope,
        namespace: s.auth.mode === 'legacy' ? 'legacy_workspace' : 'account',
      },
      'capabilities',
    ),
    enabled: s.eligible && !s.snapshot.blocked,
    queryFn: async ({ signal }) => {
      const value = await s.request(
        s.session.memory,
        'capabilities',
        analyticsBoardsApi.capabilities,
        signal,
      );
      const old = s.session.snapshot.capabilities;
      s.session.acceptCapabilities(value);
      if (
        old &&
        (old.scope_revision !== value.scope_revision ||
          old.namespace !== value.namespace ||
          old.enabled !== value.enabled)
      ) {
        void s.client.cancelQueries({
          queryKey: ['analytics'],
          predicate: (q) => q.queryKey[5] !== 'capabilities',
        });
        s.client.removeQueries({
          queryKey: ['analytics'],
          predicate: (q) => q.queryKey[5] !== 'capabilities',
        });
      }
      return value;
    },
  });
  useEffect(() => {
    if (!s.eligible) return;
    const wake = async () => {
      if (document.visibilityState === 'hidden') return;
      const ticket = s.auth.capturePrivate();
      await s.auth.refreshSession();
      if (ticket.current()) void query.refetch();
    };
    window.addEventListener('focus', wake);
    window.addEventListener('online', wake);
    return () => {
      window.removeEventListener('focus', wake);
      window.removeEventListener('online', wake);
    };
  }, [s.eligible, s.auth.privateEpoch]);
  return query;
}
export function useAnalyticsCatalog() {
  const s = useSession();
  return useQuery({
    ...readPolicy,
    queryKey: analyticsKey(s.scope, 'catalog'),
    enabled:
      s.eligible &&
      s.snapshot.capabilities?.enabled === true &&
      s.snapshot.capabilities.can_read,
    queryFn: async ({ signal }) => {
      const value = await s.request(
        s.session.memory,
        'catalog',
        analyticsBoardsApi.catalog,
        signal,
      );
      s.session.acceptCatalog(value);
      return value;
    },
  });
}
export function useAnalyticsBoards(
  page: { limit?: number; cursor?: string } = {},
) {
  const s = useSession();
  return useQuery({
    ...readPolicy,
    queryKey: analyticsKey(s.scope, 'boards', page),
    enabled: s.ready && s.snapshot.capabilities?.can_read,
    queryFn: ({ signal }) =>
      s.request(
        s.session.memory,
        'list',
        (sig) => analyticsBoardsApi.list(page, sig),
        signal,
      ),
  });
}
export function useAnalyticsBoard(id: string) {
  const s = useSession();
  const memory = s.session.board(id);
  const state = useSyncExternalStore(
    memory.subscribe,
    memory.getSnapshot,
    memory.getSnapshot,
  );
  const query = useQuery({
    ...readPolicy,
    queryKey: analyticsKey(s.scope, 'board', { id }),
    enabled: s.ready && !!id && s.snapshot.capabilities?.can_read,
    queryFn: async ({ signal }) => {
      const value = await s.request(
        memory,
        'board',
        (sig) => analyticsBoardsApi.read(id, sig),
        signal,
      );
      memory.acceptBoard(value);
      return value;
    },
  });
  return {
    ...query,
    data:
      state.board && state.context
        ? { board: state.board, execution_context: state.context }
        : undefined,
    state,
    acknowledgeCatalog: () => memory.acknowledgeCatalog(),
    setSelectedWidget: (widget: WidgetDefinition | undefined) =>
      memory.setSelectedWidget(widget),
    setDraft: (draft: DashboardDefinition) => memory.setDraft(draft),
    setRuntime: (wid: string, runtime: Runtime) =>
      memory.setRuntime(wid, runtime),
    /** Explicit refresh is the only operation that reloads a context and runs all saved widgets. */
    refresh: async () => {
      const privateTicket = s.auth.capturePrivate();
      void s.client.cancelQueries({
        queryKey: ['analytics'],
        predicate: (q) => q.queryKey[5] === 'widget',
      });
      s.client.removeQueries({
        queryKey: ['analytics'],
        predicate: (q) => q.queryKey[5] === 'widget',
      });
      return memory.refresh(
        (sig) =>
          s.request(
            memory,
            'refresh-read',
            (signal) => analyticsBoardsApi.read(id, signal),
            sig,
          ),
        (response, w, sig) => {
          const runtime = memory.snapshot.runtime.get(w.id) ?? { filters: [] };
          const page = { size: 50 };
          // Mounted widgets and explicit refresh share the exact query key and in-flight request.
          return s.client.fetchQuery({
            ...readPolicy,
            gcTime: 60_000,
            queryKey: analyticsKey(s.scope, 'widget', {
              board_id: response.board.id,
              widget_id: w.id,
              revision: response.board.revision,
              context: response.execution_context.token,
              runtime,
              page,
            }),
            queryFn: ({ signal }) =>
              s.request(
                memory,
                'widgets',
                (shared) =>
                  s.session.memory.queue.run(
                    () =>
                      analyticsBoardsApi.queryWidget(
                        id,
                        w.id,
                        {
                          definition_revision: response.board.revision,
                          context_token: response.execution_context.token,
                          runtime,
                          page,
                        },
                        shared,
                      ),
                    shared,
                  ),
                AbortSignal.any([signal, sig]),
              ),
          });
        },
        privateTicket.current,
        true,
      );
    },
    reloadSaved: async () => {
      const ticket = s.auth.capturePrivate();
      const value = await s.request(memory, 'reload', (signal) =>
        analyticsBoardsApi.read(id, signal),
      );
      if (ticket.current()) memory.replaceWithSaved(value);
      return value;
    },
  };
}
export function useAnalyticsWidgetQuery(
  response: BoardResponse | undefined,
  wid: string,
  runtime: Runtime = { filters: [] },
  page: Page = { size: 50 },
  enabled = true,
) {
  const s = useSession();
  const memory = s.session.board(response?.board.id ?? '');
  const state = useSyncExternalStore(
    memory.subscribe,
    memory.getSnapshot,
    memory.getSnapshot,
  );
  const matches =
    !!response &&
    response.execution_context.scope_revision === s.scope.scope_revision &&
    state.context?.token === response.execution_context.token;
  return useQuery({
    ...readPolicy,
    queryKey: analyticsKey(s.scope, 'widget', {
      board_id: response?.board.id,
      widget_id: wid,
      revision: response?.board.revision,
      context: response?.execution_context.token,
      runtime,
      page,
    }),
    enabled:
      enabled &&
      s.ready &&
      s.snapshot.capabilities?.can_query &&
      matches &&
      !state.problem,
    queryFn: async ({ signal }) => {
      if (!response) throw analyticsAbort();
      const ticket = memory.capture(
        'widgets',
        signal,
        s.auth.capturePrivate().current,
      );
      const result = await s.request(
        memory,
        'widgets',
        (sig) =>
          s.session.memory.queue.run(
            () =>
              analyticsBoardsApi.queryWidget(
                response.board.id,
                wid,
                {
                  definition_revision: response.board.revision,
                  context_token: response.execution_context.token,
                  runtime,
                  page,
                },
                sig,
              ),
            sig,
          ),
        ticket.signal,
      );
      memory.setResult(wid, result, ticket);
      return result;
    },
  });
}
export function useAnalyticsOptions(request: OptionRequest | undefined) {
  const s = useSession();
  const identity = analyticsCanonical(request);
  const memory = s.session.memory;
  return useQuery({
    ...readPolicy,
    queryKey: analyticsKey(s.scope, 'options', request),
    enabled:
      s.ready &&
      !!request &&
      s.snapshot.capabilities?.can_read &&
      (s.snapshot.capabilities.can_create || s.snapshot.capabilities.can_edit),
    queryFn: async ({ signal }) => {
      if (!request) throw analyticsAbort();
      const ticket = memory.capture(
        'options',
        signal,
        s.auth.capturePrivate().current,
      );
      const value = await s.request(
        memory,
        'options',
        (sig) => analyticsBoardsApi.options(request, sig),
        ticket.signal,
      );
      if (value.scope_revision !== s.scope.scope_revision) {
        s.session.clear();
        void s.client.cancelQueries({ queryKey: ['analytics'] });
        s.client.removeQueries({ queryKey: ['analytics'] });
        void s.auth.refreshSession();
        throw analyticsAbort();
      }
      if (value.catalog_revision !== s.scope.catalog_revision) {
        s.session.requireCatalog();
        throw new Error('catalog_changed');
      }
      memory.setOptions(identity, value, ticket);
      return value;
    },
  });
}
export function useAnalyticsPreview(
  request: PreviewRequest | undefined,
  boardId = 'new',
) {
  const s = useSession();
  const memory = s.session.board(boardId);
  return useQuery({
    ...readPolicy,
    queryKey: analyticsKey(s.scope, 'preview', { boardId, request }),
    enabled: s.ready && !!request && s.snapshot.capabilities?.can_preview,
    queryFn: ({ signal }) =>
      s.request(
        memory,
        'preview',
        async (sig) => {
          if (!request) throw analyticsAbort();
          await analyticsDebounce(sig);
          return s.session.memory.queue.run(
            () => analyticsBoardsApi.preview(request, sig),
            sig,
          );
        },
        signal,
      ),
  });
}
export type BoardMutation =
  | { kind: 'create'; definition: DashboardDefinition }
  | {
      kind: 'update';
      id: string;
      expected_revision: string;
      definition: DashboardDefinition;
    }
  | { kind: 'delete'; id: string; expected_revision: string };
/** Stable operation identity and callback guards apply to both lost-response replay and double clicks. */
export function useAnalyticsBoardMutation(
  onSuccess?: (receipt: MutationReceipt) => void,
) {
  const s = useSession();
  const submission = useRef(new StableAnalyticsSubmission());
  const mutation = useMutation({
    retry: false,
    mutationFn: async (operation: BoardMutation) => {
      const cap = s.session.snapshot.capabilities;
      if (
        !s.ready ||
        !cap ||
        !(operation.kind === 'create'
          ? cap.can_create
          : operation.kind === 'update'
            ? cap.can_edit
            : cap.can_delete)
      )
        throw new Error('analytics_forbidden');
      const memory =
        operation.kind === 'create'
          ? s.session.memory
          : s.session.board(operation.id);
      const ticket = memory.capture(
        'mutation',
        undefined,
        s.auth.capturePrivate().current,
      );
      const payload =
        operation.kind === 'create'
          ? { definition: operation.definition }
          : operation.kind === 'update'
            ? {
                definition: operation.definition,
                expected_revision: operation.expected_revision,
              }
            : { expected_revision: operation.expected_revision };
      const receipt = await submission.current.submit(
        operation.kind === 'create'
          ? 'create'
          : `${operation.kind}:${operation.id}`,
        payload,
        (body) =>
          s.request(
            memory,
            'mutation',
            (signal) =>
              operation.kind === 'create'
                ? analyticsBoardsApi.create(body as CreateRequest, signal)
                : operation.kind === 'update'
                  ? analyticsBoardsApi.update(
                      operation.id,
                      body as UpdateRequest,
                      signal,
                    )
                  : analyticsBoardsApi.remove(
                      operation.id,
                      body as DeleteRequest,
                      signal,
                    ),
            ticket.signal,
          ),
      );
      if (!ticket.current()) throw analyticsAbort();
      return { receipt, current: ticket.current };
    },
    onSuccess: (result) => {
      if (!result.current()) return;
      void s.client.invalidateQueries({
        queryKey: ['analytics'],
        predicate: (q) => q.queryKey[5] === 'boards',
      });
      onSuccess?.(result.receipt);
    },
  });
  return { ...mutation, newOperation: () => submission.current.reset() };
}
