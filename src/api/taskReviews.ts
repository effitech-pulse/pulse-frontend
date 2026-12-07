import { parseUATask } from "./ua";
import { apiClient } from "./client";
import {
  parseTaskReviewQueue,
  parseTaskSubmissionPage,
  parseTaskSubmission,
  type TaskReviewResponse,
  type TaskReviewCommand,
} from "../lib/taskReviews";
import { uaID, uaURL } from "../lib/uaLinks";
export const taskReviewsApi = {
  async queue(employee_id?: string, cursor?: string, signal?: AbortSignal) {
    const { data } = await apiClient.get(
      uaURL("/api/v1/ua/task-reviews", {
        employee_id: employee_id ? uaID(employee_id) : undefined,
        cursor,
        limit: 30,
      }),
      { signal },
    );
    return parseTaskReviewQueue(data);
  },
  async submissions(taskID: string, cursor?: string, signal?: AbortSignal) {
    const id = uaID(taskID);
    const { data } = await apiClient.get(
      uaURL("/api/v1/ua/tasks/" + id + "/submissions", { cursor, limit: 30 }),
      { signal },
    );
    const page = parseTaskSubmissionPage(data);
    if (page.items.some((s) => s.task_id !== id))
      throw new Error("task_review_response_mismatch");
    return page;
  },
  async review(
    taskID: string,
    command: TaskReviewCommand,
    signal?: AbortSignal,
  ) {
    const id = uaID(taskID);
    const { data } = await apiClient.post(
      "/api/v1/ua/tasks/" + id + "/review",
      command,
      { signal },
    );
    return parseTaskReviewResponse(data, id, command);
  },
};

function parseTaskReviewResponse(
  v: unknown,
  taskID: string,
  command: TaskReviewCommand,
): TaskReviewResponse {
  const o = v as Record<string, unknown>,
    r = o.receipt as TaskReviewResponse["receipt"],
    task = parseUATask(o.task),
    submission = parseTaskSubmission(o.submission);
  if (
    task.task_id !== taskID ||
    submission.task_id !== taskID ||
    submission.submission_id !== command.submission_id ||
    submission.state !== command.verdict ||
    r.request_id !== command.request_id ||
    r.task_id !== taskID ||
    r.action !==
      (command.verdict === "accepted" ? "review_accept" : "review_return") ||
    !Number.isFinite(Date.parse(r.recorded_at)) ||
    typeof r.changed !== "boolean"
  )
    throw new Error("task_review_invalid_response");
  return {
    task,
    submission,
    receipt: { ...r, applied_revision: uaID(r.applied_revision) },
  };
}
