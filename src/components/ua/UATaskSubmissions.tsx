import { useEffect, useRef, useState } from "react";
import { Alert, Button, Spin } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import type { UATask } from "../../api/ua";
import { taskReviewsApi } from "../../api/taskReviews";
import { useTaskReviewPage } from "../../hooks/useTaskReviews";
import { REVIEW_LABELS } from "../../lib/taskReviews";
import { uaID } from "../../lib/uaLinks";
import { UAReadRetry } from "./UAReadRetry";
import { UAResultPicker } from "./UAResultPicker";
import { UATaskReviewForm } from "./UATaskReviewForm";
import "./taskReviews.css";
export const reviewTime = (at: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(at)) + " МСК";
export function UATaskSubmissions({
  task,
  onOpen,
  onBusy,
  reason,
  onReason,
}: {
  task: UATask;
  onOpen: (token: string) => void;
  onBusy: (busy: boolean) => void;
  reason: string;
  onReason: (value: string) => void;
}) {
  const location = useLocation(),
    navigate = useNavigate();
  const page = useTaskReviewPage(
    task.result_review ? "submissions:" + task.task_id : null,
    (cursor, signal) =>
      taskReviewsApi.submissions(task.task_id, cursor, signal),
    (row) => row.submission_id,
  );
  const [selected, setSelected] = useState<string>();
  let requested: string | undefined;
  try {
    const id = new URLSearchParams(location.search).get("submission");
    if (id) requested = uaID(id);
  } catch {
    /* Invalid IDs never become lookups. */
  }
  const target =
    requested ??
    selected ??
    task.result_review?.pending_submission_id ??
    task.result_review?.latest_submission_id;
  const submission = page.items.find((s) => s.submission_id === target),
    heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (submission && requested) heading.current?.focus();
  }, [submission?.submission_id, requested]);
  useEffect(() => {
    if (
      requested &&
      !submission &&
      page.ready &&
      page.next &&
      !page.loading &&
      !page.error
    )
      page.more();
  }, [requested, submission, page.next, page.loading, page.error, page.ready]);
  if (!task.result_review) return null;
  const choose = (id: string) => {
    setSelected(id);
    const search = new URLSearchParams(location.search);
    search.set("submission", id);
    navigate(
      { pathname: location.pathname, search: "?" + search },
      { replace: true },
    );
  };
  return (
    <section className="ua-submissions ua-stack" aria-label="Сдачи и решения">
      <h3 ref={heading} tabIndex={-1}>
        Приёмка результата
      </h3>
      {page.loading && (
        <div role="status">
          <Spin /> Загрузка сдач
        </div>
      )}
      {page.error && (
        <Alert
          type="warning"
          message={page.error.message}
          action={
            <UAReadRetry scope="history" onRetry={page.refresh}>
              Обновить сдачи
            </UAReadRetry>
          }
        />
      )}
      {submission ? (
        <article className="ua-submission ua-panel">
          <h4>{REVIEW_LABELS[submission.state]}</h4>
          <p>
            {submission.attempt_number
              ? `Сдача № ${submission.attempt_number}`
              : "Номер попытки не известен"}{" "}
            · {reviewTime(submission.submitted_at)}
          </p>
          <p>
            Автор сдачи —{" "}
            {submission.submitted_by?.display_name ?? "Недоступен"} ·
            Исполнитель при сдаче —{" "}
            {submission.assignee?.display_name ?? "Недоступен"}
          </p>
          {submission.attempt_number === null && (
            <p>История первой сдачи не известна</p>
          )}
          <h4>Заключение при сдаче</h4>
          <p className="ua-plain">
            {submission.completion?.note ?? "Заключение недоступно"}
          </p>
          {submission.completion?.conclusion && (
            <p>
              {
                {
                  confirmed: "Подтверждено",
                  not_confirmed: "Не подтверждено",
                  inconclusive: "Недостаточно данных",
                }[submission.completion.conclusion]
              }
            </p>
          )}
          <h4>Ссылки при сдаче · {submission.links.length}</h4>
          <UAResultPicker links={submission.links} onOpen={onOpen} />
          <p>Заключение и список ссылок зафиксированы при сдаче.</p>
          {submission.resolution && (
            <div className="ua-review-resolution">
              <p>
                {REVIEW_LABELS[submission.state]} ·{" "}
                {reviewTime(submission.resolution.recorded_at)} ·{" "}
                {submission.resolution.actor?.display_name ??
                  "Автор недоступен"}
              </p>
              {submission.resolution.kind !== "accepted" &&
                !submission.resolution.reason && <p>Причина недоступна</p>}
              {submission.resolution.reason && (
                <p className="ua-plain">{submission.resolution.reason}</p>
              )}
            </div>
          )}
          {submission.state === "pending" &&
            task.result_review.can_review &&
            (submission.actions.accept || submission.actions.return) && (
              <UATaskReviewForm
                key={submission.submission_id}
                task={task}
                submission={submission}
                reason={reason}
                onReason={onReason}
                onBusy={onBusy}
                onRefresh={() => {
                  page.refresh();
                  window.dispatchEvent(
                    new CustomEvent("pulse-task-review-refresh", {
                      detail: task.task_id,
                    }),
                  );
                }}
              />
            )}
        </article>
      ) : (
        page.ready && (
          <p>
            {requested
              ? page.next
                ? "Загрузка выбранной сдачи…"
                : "Выбранная сдача недоступна."
              : "Сдач для проверки пока нет."}
          </p>
        )
      )}
      {page.items.length > 0 && (
        <div className="ua-stack">
          <h4>История сдач</h4>
          {page.items.map((s) => (
            <Button
              type="text"
              key={s.submission_id}
              onClick={() => choose(s.submission_id)}
              aria-pressed={s.submission_id === target}
            >
              {s.attempt_number
                ? `Сдача № ${s.attempt_number}`
                : "Номер попытки не известен"}{" "}
              · {REVIEW_LABELS[s.state]} · {reviewTime(s.submitted_at)}
              {s.resolution?.reason ? ` · ${s.resolution.reason}` : ""}
            </Button>
          ))}
        </div>
      )}
      {page.next && (
        <UAReadRetry
          scope="history"
          disabled={page.loading}
          onRetry={page.more}
        >
          Загрузить ещё сдачи
        </UAReadRetry>
      )}
    </section>
  );
}
