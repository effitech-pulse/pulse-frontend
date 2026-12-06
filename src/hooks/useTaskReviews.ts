import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { useUA } from "./useUA";
import { uaError, type UAError } from "../lib/uaController";
export const REVIEW_CHANGED = "pulse-task-review-changed";
export function notifyTaskReviewChanged() {
  window.dispatchEvent(new Event(REVIEW_CHANGED));
}
/** Приватные страницы очереди и сдач перечитываются после подтверждённого решения. */
export function useTaskReviewPage<T>(
  key: string | null,
  load: (
    cursor: string | undefined,
    signal: AbortSignal,
  ) => Promise<{ items: T[]; next_cursor: string | null; as_of?: string }>,
  identity: (row: T) => string,
) {
  const ua = useUA(),
    auth = useAuth(),
    latest = useRef({ load, identity, auth });
  latest.current = { load, identity, auth };
  const [page, setPage] = useState<{
      key: string;
      items: T[];
      next_cursor: string | null;
      as_of?: string;
    }>(),
    [error, setError] = useState<UAError>(),
    [loading, setLoading] = useState(false),
    [cursor, setCursor] = useState<{ key: string; value: string }>(),
    [revision, setRevision] = useState(0);
  const sequence = useRef(0);
  const requestKey =
    key === null
      ? null
      : [key, auth.privateEpoch, ua.capabilities?.generation].join(":");
  const requestCursor = cursor?.key === requestKey ? cursor.value : undefined;
  const refresh = () => {
    setCursor(undefined);
    setPage(undefined);
    setError(undefined);
    setRevision((v) => v + 1);
  };
  useEffect(() => {
    window.addEventListener(REVIEW_CHANGED, refresh);
    return () => window.removeEventListener(REVIEW_CHANGED, refresh);
  }, []);
  useEffect(() => {
    const loadPage = latest.current.load;
    const id = ++sequence.current,
      abort = new AbortController(),
      ticket = latest.current.auth.capturePrivate();
    const current = () =>
      id === sequence.current && !abort.signal.aborted && ticket.current();
    setError(undefined);
    if (!requestKey) {
      setPage(undefined);
      setLoading(false);
      return;
    }
    setLoading(true);
    if (!requestCursor) setPage(undefined);
    void (async () => {
      try {
        if (!ua.controller.canRead("history"))
          throw { response: { status: 429 } };
        if (!(await ua.controller.verifySession())) return;
        const next = await loadPage(requestCursor, abort.signal);
        if (current())
          setPage((previous) => ({
            key: requestKey,
            ...next,
            items:
              requestCursor && previous?.key === requestKey
                ? [
                    ...previous.items,
                    ...next.items.filter(
                      (row) =>
                        !previous.items.some(
                          (old) =>
                            latest.current.identity(old) ===
                            latest.current.identity(row),
                        ),
                    ),
                  ]
                : next.items,
          }));
      } catch (cause) {
        if (current()) {
          const problem = uaError(cause);
          ua.controller.recordReadError("history", problem, ticket);
          setError(problem);
          if ([401, 403, 404, 409].includes(problem.status)) setPage(undefined);
        }
      } finally {
        if (current()) setLoading(false);
      }
    })();
    return () => abort.abort();
  }, [requestKey, requestCursor, revision, ua.controller]);
  const shown = page?.key === requestKey ? page : undefined;
  return {
    items: shown?.items ?? [],
    asOf: shown?.as_of,
    next: shown?.next_cursor,
    loading,
    error,
    ready: !!shown,
    refresh,
    retry: () => setRevision((v) => v + 1),
    more: () => {
      if (shown?.next_cursor && !loading)
        setCursor({ key: requestKey!, value: shown.next_cursor });
    },
  };
}
