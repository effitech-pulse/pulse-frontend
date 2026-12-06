import { useEffect, useRef, useState } from "react";
import { Alert, Button, Input, type InputRef } from "antd";
import type { UATask } from "../../api/ua";
import type { TaskSubmission } from "../../lib/taskReviews";
import { reviewReason } from "../../lib/taskReviews";
import { TaskReviewController } from "../../lib/taskReviewController";
import { taskReviewsApi } from "../../api/taskReviews";
import { useAuth } from "../../auth/AuthProvider";
import { useUA } from "../../hooks/useUA";
import { notifyTaskReviewChanged } from "../../hooks/useTaskReviews";
export function UATaskReviewForm({
  task,
  submission,
  reason,
  onReason,
  onBusy,
  onRefresh,
}: {
  task: UATask;
  submission: TaskSubmission;
  reason: string;
  onReason: (value: string) => void;
  onBusy: (busy: boolean) => void;
  onRefresh: () => void;
}) {
  const ua = useUA(),
    auth = useAuth(),
    latest = useRef({ ua, auth, onRefresh });
  latest.current = { ua, auth, onRefresh };
  const [, redraw] = useState(0),
    [returning, setReturning] = useState(!!reason),
    [validation, setValidation] = useState(false);
  const textarea = useRef<InputRef>(null),
    returnTrigger = useRef<HTMLButtonElement>(null);
  const controller = useRef<TaskReviewController>();
  if (!controller.current)
    controller.current = new TaskReviewController({
      capturePrivate: () => latest.current.auth.capturePrivate(),
      verify: () => latest.current.ua.controller.verifySession(),
      send: taskReviewsApi.review,
      onChange: () => redraw((v) => v + 1),
      onSuccess: () => {
        notifyTaskReviewChanged();
        void latest.current.ua.controller.loadTask(task.task_id);
        void latest.current.ua.controller.loadHistory(task.task_id);
      },
    });
  const c = controller.current,
    state = c.state;
  useEffect(
    () => () => {
      c.dispose();
      onBusy(false);
    },
    [c],
  );
  useEffect(
    () => onBusy(state.pending || !!state.command),
    [state.pending, state.command],
  );
  useEffect(() => {
    if (returning) textarea.current?.focus();
  }, [returning]);
  useEffect(() => {
    if (state.error && [401, 403, 404].includes(state.error.status)) {
      onReason("");
      void ua.controller.loadTask(task.task_id);
    }
  }, [state.error]);
  const disabled =
    state.pending ||
    !!ua.lastCommand ||
    ua.pending ||
    ua.capabilities?.notice.required;
  function submit(verdict: "accepted" | "returned") {
    if (verdict === "returned") {
      try {
        reviewReason(reason);
        setValidation(false);
      } catch {
        setValidation(true);
        textarea.current?.focus();
        return;
      }
    }
    void c.submit(task, submission, verdict, reason);
  }
  return (
    <div
      className="ua-review-form ua-stack"
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          event.nativeEvent.isComposing ||
          document.querySelector(
            '.ant-modal-wrap:not([style*="display: none"]),.ant-select-dropdown:not(.ant-select-dropdown-hidden),.ant-picker-dropdown:not(.ant-picker-dropdown-hidden),.ant-dropdown:not(.ant-dropdown-hidden)',
          )
        )
          return;
        if (!returning && !state.command && !state.pending) return;
        event.preventDefault();
        event.stopPropagation();
        if (state.pending || state.command) return;
        setReturning(false);
        requestAnimationFrame(() => returnTrigger.current?.focus());
      }}
    >
      {state.error && (
        <Alert
          type="warning"
          message={state.error.message}
          action={
            state.error.status === 409 ? (
              <Button onClick={onRefresh} disabled={state.pending}>
                Обновить карточку
              </Button>
            ) : undefined
          }
        />
      )}
      {state.pending && <p role="status">Ожидание квитанции решения</p>}
      {state.command ? (
        <div className="ua-review-buttons">
          <Button disabled={state.pending} onClick={() => void c.retry()}>
            Повторить ту же операцию
          </Button>
          <Button disabled={state.pending} onClick={c.abandon}>
            Изменить черновик · новая операция
          </Button>
        </div>
      ) : returning ? (
        <form
          className="ua-stack"
          onSubmit={(event) => {
            event.preventDefault();
            submit("returned");
          }}
        >
          <label htmlFor={"review-reason-" + submission.submission_id}>
            Причина возврата · обязательно
          </label>
          <Input.TextArea
            ref={textarea}
            id={"review-reason-" + submission.submission_id}
            value={reason}
            onChange={(event) => {
              onReason(event.target.value);
              setValidation(false);
            }}
            aria-invalid={validation}
            aria-describedby={"review-reason-hint-" + submission.submission_id}
            disabled={disabled}
            autoSize={{ minRows: 3, maxRows: 10 }}
          />
          <p id={"review-reason-hint-" + submission.submission_id}>
            {validation
              ? "Укажите, что нужно доработать. Допустимо до 1000 символов."
              : "Причина будет видна исполнителю"}
          </p>
          <div className="ua-review-buttons">
            <Button type="primary" htmlType="submit" disabled={disabled}>
              Отправить на доработку
            </Button>
            <Button
              type="text"
              disabled={disabled}
              onClick={() => {
                setReturning(false);
                requestAnimationFrame(() => returnTrigger.current?.focus());
              }}
            >
              Отмена
            </Button>
          </div>
        </form>
      ) : (
        <div className="ua-review-buttons">
          {submission.actions.accept && (
            <Button
              type="primary"
              disabled={disabled}
              onClick={() => submit("accepted")}
            >
              Принять
            </Button>
          )}
          {submission.actions.return && (
            <Button
              ref={returnTrigger}
              disabled={disabled}
              onClick={() => setReturning(true)}
            >
              Вернуть на доработку
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
