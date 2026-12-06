import type { UATask } from "../api/ua";
import type {
  TaskSubmission,
  TaskReviewCommand,
  TaskReviewResponse,
} from "./taskReviews";
import { reviewReason } from "./taskReviews.ts";
import { uaID } from "./uaLinks.ts";
export interface ReviewError {
  status: number;
  message: string;
}
export interface ReviewState {
  pending: boolean;
  command: TaskReviewCommand | null;
  error: ReviewError | null;
  receipt: TaskReviewResponse["receipt"] | null;
}
export class TaskReviewController {
  state: ReviewState = {
    pending: false,
    command: null,
    error: null,
    receipt: null,
  };
  private taskID = "";
  private abort?: AbortController;
  private sequence = 0;
  private options: {
    capturePrivate: () => { current: () => boolean };
    verify: () => Promise<boolean>;
    requestID?: () => string;
    send: (
      id: string,
      command: TaskReviewCommand,
      signal: AbortSignal,
    ) => Promise<TaskReviewResponse>;
    onChange?: () => void;
    onSuccess?: (response: TaskReviewResponse) => void;
  };
  constructor(options: {
    capturePrivate: () => { current: () => boolean };
    verify: () => Promise<boolean>;
    requestID?: () => string;
    send: (
      id: string,
      command: TaskReviewCommand,
      signal: AbortSignal,
    ) => Promise<TaskReviewResponse>;
    onChange?: () => void;
    onSuccess?: (response: TaskReviewResponse) => void;
  }) {
    this.options = options;
  }
  private update(patch: Partial<ReviewState>) {
    this.state = { ...this.state, ...patch };
    this.options.onChange?.();
  }
  submit = async (
    task: Pick<UATask, "task_id" | "revision" | "result_review">,
    submission: Pick<TaskSubmission, "submission_id" | "actions">,
    verdict: "accepted" | "returned",
    reason = "",
  ) => {
    if (
      this.state.pending ||
      this.state.command ||
      !task.result_review?.can_review ||
      !(verdict === "accepted"
        ? submission.actions.accept
        : submission.actions.return)
    )
      return;
    this.taskID = uaID(task.task_id);
    const body: TaskReviewCommand = {
      request_id: this.options.requestID?.() ?? crypto.randomUUID(),
      expected_revision: uaID(task.revision),
      submission_id: uaID(submission.submission_id),
      verdict,
      ...(verdict === "returned" ? { reason: reviewReason(reason) } : {}),
    };
    this.update({ command: body });
    await this.retry();
  };
  retry = async () => {
    const body = this.state.command;
    if (!body || this.state.pending) return;
    const ticket = this.options.capturePrivate(),
      sequence = ++this.sequence;
    this.abort = new AbortController();
    const signal = this.abort.signal;
    const current = () =>
      sequence === this.sequence && ticket.current() && !signal.aborted;
    this.update({ pending: true, error: null, receipt: null });
    try {
      if (!(await this.options.verify())) return;
      const response = await this.options.send(this.taskID, body, signal);
      if (current()) {
        this.update({
          pending: false,
          command: null,
          receipt: response.receipt,
          error: null,
        });
        this.options.onSuccess?.(response);
      }
    } catch (error) {
      if (current()) {
        const status =
          (error as { response?: { status?: number } })?.response?.status ?? 0;
        this.update({
          error: {
            status,
            message:
              status === 409
                ? "Результат уже изменился. Обновите карточку. Причина возврата сохранена."
                : [401, 403, 404].includes(status)
                  ? "Сдача недоступна. Обновите карточку."
                  : "Ответ не получен. Повторите ту же операцию.",
          },
        });
      }
    } finally {
      if (current()) this.update({ pending: false });
    }
  };
  abandon = () => {
    if (!this.state.pending)
      this.update({ command: null, error: null, receipt: null });
  };
  dispose = () => {
    this.sequence++;
    this.abort?.abort();
    this.state = { pending: false, command: null, error: null, receipt: null };
  };
}
