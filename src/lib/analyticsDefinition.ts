import type {
  Board,
  BoardResponse,
  DashboardDefinition,
  ExecutionContext,
  NewAnalyticsDashboard,
  OptionResponse,
  QueryResult,
  Runtime,
  WidgetDefinition,
} from '../api/analyticsBoardTypes.ts';
import { parseLosslessJSON } from './fileJobs.ts';
import {
  analyticsAbort,
  AnalyticsRequestQueue,
  resolveRuntime,
} from './analyticsRuntime.ts';
export const parseAnalyticsJSON = parseLosslessJSON;
export function newAnalyticsDashboard(): NewAnalyticsDashboard {
  return {
    schema_version: 1,
    title: '',
    description: '',
    timezone: 'Europe/Moscow',
    cohort_run: { kind: 'latest' },
    widgets: [],
    layouts: { lg: [], md: [], sm: [] },
  };
}
export interface AnalyticsTicket {
  signal: AbortSignal;
  current: () => boolean;
}
export interface AnalyticsSnapshot {
  board?: Board;
  context?: ExecutionContext;
  draft?: DashboardDefinition;
  selectedWidget?: WidgetDefinition;
  problem?: string;
  runtime: Map<string, Runtime>;
  results: Map<string, QueryResult>;
  options: Map<string, OptionResponse>;
}
const empty = (): AnalyticsSnapshot => ({
  runtime: new Map(),
  results: new Map(),
  options: new Map(),
});
/** In-memory branch controller. Generation advances BEFORE abort/clear, including partial invalidation. */
export class AnalyticsMemory {
  snapshot: AnalyticsSnapshot = empty();
  readonly queue: AnalyticsRequestQueue;
  constructor(queue = new AnalyticsRequestQueue()) {
    this.queue = queue;
  }
  private generation = 0;
  private branches = new Map<string, AbortController>();
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.snapshot;
  private publish(patch: Partial<AnalyticsSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((f) => f());
  }
  capture(
    branch = 'board',
    external?: AbortSignal,
    privateCurrent: () => boolean = () => true,
  ): AnalyticsTicket {
    let controller = this.branches.get(branch);
    if (!controller) {
      controller = new AbortController();
      this.branches.set(branch, controller);
    }
    const generation = this.generation;
    const signal = external
      ? AbortSignal.any([external, controller.signal])
      : controller.signal;
    return {
      signal,
      current: () =>
        generation === this.generation && !signal.aborted && privateCurrent(),
    };
  }
  invalidate(branch?: string) {
    this.generation++;
    // All captures also carry the generation. Abort all dependent work for a board transition.
    for (const controller of this.branches.values()) controller.abort();
    this.branches.clear();
    if (branch === 'widgets')
      this.publish({ results: new Map(), context: undefined });
    else {
      this.snapshot = empty();
      this.listeners.forEach((f) => f());
    }
  }
  clear() {
    this.invalidate();
  }
  acknowledgeCatalog() {
    if (this.snapshot.problem === 'catalog_changed')
      this.publish({ problem: undefined });
  }
  setSelectedWidget(widget: WidgetDefinition | undefined) {
    this.publish({
      selectedWidget: widget ? structuredClone(widget) : undefined,
    });
  }
  setDraft(draft: DashboardDefinition) {
    this.publish({ draft: structuredClone(draft) });
  }
  setRuntime(id: string, runtime: Runtime) {
    const widget = this.snapshot.board?.definition.widgets.find(
      (w) => w.id === id,
    );
    if (widget) resolveRuntime(widget, runtime);
    const next = new Map(this.snapshot.runtime);
    next.set(id, structuredClone(runtime));
    this.publish({ runtime: next });
  }
  acceptBoard(response: BoardResponse, ticket?: AnalyticsTicket): boolean {
    if (ticket && !ticket.current()) return false;
    if (this.snapshot.board && this.snapshot.board.id !== response.board.id)
      this.invalidate();
    const old = this.snapshot.board;
    if (old && old.revision !== response.board.revision) {
      this.handleError(409, 'revision_conflict');
      throw new Error('revision_conflict');
    }
    this.publish({
      board: structuredClone(response.board),
      context: structuredClone(response.execution_context),
      problem: undefined,
    });
    return true;
  }
  /** Only the explicit confirmed reload action replaces an existing editor draft. */
  replaceWithSaved(response: BoardResponse) {
    this.clear();
    this.acceptBoard(response);
    this.setDraft(response.board.definition);
  }
  setResult(id: string, result: QueryResult, ticket: AnalyticsTicket) {
    if (!ticket.current()) return false;
    const next = new Map(this.snapshot.results);
    next.set(id, result);
    this.publish({ results: next });
    return true;
  }
  setOptions(key: string, value: OptionResponse, ticket: AnalyticsTicket) {
    if (!ticket.current()) return false;
    const next = new Map(this.snapshot.options);
    next.set(key, value);
    this.publish({ options: next });
    return true;
  }
  handleError(status: number, code: string) {
    if ([401, 403, 404].includes(status)) {
      this.clear();
      return;
    }
    if (
      status === 409 &&
      ['context_expired', 'revision_conflict', 'catalog_changed'].includes(code)
    ) {
      this.invalidate('widgets');
      this.publish({
        problem: code,
        ...(code === 'catalog_changed' ? { options: new Map() } : {}),
      });
    }
  }
  /** Explicit refresh: a fresh GET followed by all widgets. No automatic retry on context expiry. */
  async refresh(
    read: (signal: AbortSignal) => Promise<BoardResponse>,
    query: (
      response: BoardResponse,
      widget: WidgetDefinition,
      signal: AbortSignal,
    ) => Promise<QueryResult>,
    privateCurrent: () => boolean = () => true,
    queryManagesQueue = false,
  ) {
    this.invalidate('widgets');
    const ticket = this.capture('refresh', undefined, privateCurrent);
    const response = await read(ticket.signal);
    if (!ticket.current()) throw analyticsAbort();
    this.acceptBoard(response, ticket);
    const runtime = new Map<string, Runtime>();
    for (const widget of response.board.definition.widgets) {
      const existing = this.snapshot.runtime.get(widget.id);
      if (existing) {
        try {
          resolveRuntime(widget, existing);
          runtime.set(widget.id, existing);
        } catch {
          /* Incompatible temporary controls reset; saved defaults stay unchanged. */
        }
      }
    }
    this.publish({ runtime });
    return Promise.allSettled(
      response.board.definition.widgets.map((widget) => {
        const execute = async () => {
          const result = await query(response, widget, ticket.signal);
          if (!ticket.current()) throw analyticsAbort();
          this.setResult(widget.id, result, ticket);
          return result;
        };
        return queryManagesQueue
          ? execute()
          : this.queue.run(execute, ticket.signal);
      }),
    );
  }
}
