import { uaID, uaOpaque, uaURL } from "./uaLinks.ts";
import type {
  UAEmployee,
  UACompletion,
  UALink,
  UATask,
  UAReceipt,
} from "../api/ua.ts";
import { parseUALink } from "./uaResultParsing.ts";
export interface TaskSubmission {
  submission_id: string;
  task_id: string;
  completion_revision: string;
  attempt_number: string | null;
  submitted_at: string;
  submitted_by: UAEmployee | null;
  assignee: UAEmployee | null;
  completion: UACompletion | null;
  links: UALink[];
  state: "pending" | "accepted" | "returned" | "withdrawn";
  resolution: {
    kind: "accepted" | "returned" | "withdrawn";
    recorded_at: string;
    actor: UAEmployee | null;
    reason: string | null;
  } | null;
  actions: { accept: boolean; return: boolean };
}
export interface TaskReviewQueueItem {
  task_id: string;
  task_revision: string;
  title: string;
  due_date: string;
  submission: TaskSubmission;
}
export interface TaskSubmissionPage {
  items: TaskSubmission[];
  next_cursor: string | null;
}
export interface TaskReviewQueuePage {
  as_of: string;
  items: TaskReviewQueueItem[];
  next_cursor: string | null;
}
export interface TaskReviewCommand {
  request_id: string;
  expected_revision: string;
  submission_id: string;
  verdict: "accepted" | "returned";
  reason?: string;
}
export interface TaskReviewResponse {
  receipt: UAReceipt;
  task: UATask;
  submission: TaskSubmission;
}
export const REVIEW_LABELS = {
  pending: "Ждёт проверки",
  accepted: "Принято",
  returned: "Возвращено на доработку",
  withdrawn: "Снята с проверки",
};
const invalid = (): never => {
  throw new Error("task_review_invalid_response");
};
function obj(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : invalid();
}
function text(v: unknown, max = 2000): string {
  return typeof v === "string" &&
    [...v].length <= max &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)
    ? v
    : invalid();
}
function bool(v: unknown): boolean {
  return typeof v === "boolean" ? v : invalid();
}
function time(v: unknown): string {
  const s = text(v, 64);
  return Number.isFinite(Date.parse(s)) ? s : invalid();
}
function nullable<T>(v: unknown, parse: (v: unknown) => T): T | null {
  return v === null ? null : parse(v);
}
function array<T>(v: unknown, parse: (v: unknown) => T): T[] {
  return Array.isArray(v) ? v.map(parse) : invalid();
}
function employee(v: unknown): UAEmployee {
  const o = obj(v);
  return {
    account_id: uaID(o.account_id),
    display_name: text(o.display_name),
    active: bool(o.active),
  };
}
export function reviewReason(value: string): string {
  const s = value.trim();
  if (
    !s ||
    [...s].length > 1000 ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s)
  )
    throw new Error("invalid_review_reason");
  return s;
}
export const taskSubmissionLink = (taskID: string, submissionID: string) =>
  uaURL("/work/tasks/" + uaID(taskID), { submission: uaID(submissionID) });
export function parseTaskSubmission(v: unknown): TaskSubmission {
  const o = obj(v),
    actions = obj(o.actions);
  if (
    !["pending", "accepted", "returned", "withdrawn"].includes(String(o.state))
  )
    return invalid();
  const state = o.state as TaskSubmission["state"];
  const resolution = nullable(o.resolution, (v) => {
    const r = obj(v);
    if (!["accepted", "returned", "withdrawn"].includes(String(r.kind)))
      return invalid();
    return {
      kind: r.kind as NonNullable<TaskSubmission["resolution"]>["kind"],
      recorded_at: time(r.recorded_at),
      actor: nullable(r.actor, employee),
      reason: nullable(r.reason, (v) => text(v, 1000)),
    };
  });
  if (
    (state === "pending") !== (resolution === null) ||
    (resolution && resolution.kind !== state)
  )
    return invalid();
  if (
    resolution &&
    resolution.kind !== "accepted" &&
    !resolution.reason?.trim()
  )
    return invalid();
  const completion = nullable(o.completion, (v) => {
    const c = obj(v);
    if (c.kind !== "result" && c.kind !== "self_reported") return invalid();
    const conclusion = c.conclusion ?? null;
    if (
      conclusion !== null &&
      !["confirmed", "not_confirmed", "inconclusive"].includes(
        String(conclusion),
      )
    )
      return invalid();
    return {
      kind: c.kind,
      note: nullable(c.note, (v) => text(v, 1000)),
      conclusion,
    } as UACompletion;
  });
  const links = array(o.links, parseUALink);
  if (links.length > 20) return invalid();
  return {
    submission_id: uaID(o.submission_id),
    task_id: uaID(o.task_id),
    completion_revision: uaID(o.completion_revision),
    attempt_number: nullable(o.attempt_number, uaID),
    submitted_at: time(o.submitted_at),
    submitted_by: nullable(o.submitted_by, employee),
    assignee: nullable(o.assignee, employee),
    completion,
    links,
    state,
    resolution,
    actions: { accept: bool(actions.accept), return: bool(actions.return) },
  };
}
export function parseTaskSubmissionPage(v: unknown): TaskSubmissionPage {
  const o = obj(v);
  return {
    items: array(o.items, parseTaskSubmission),
    next_cursor: nullable(o.next_cursor, uaOpaque),
  };
}
export function parseTaskReviewQueue(v: unknown): TaskReviewQueuePage {
  const o = obj(v);
  return {
    as_of: time(o.as_of),
    next_cursor: nullable(o.next_cursor, uaOpaque),
    items: array(o.items, (v) => {
      const r = obj(v),
        submission = parseTaskSubmission(r.submission),
        task_id = uaID(r.task_id);
      if (task_id !== submission.task_id || submission.state !== "pending")
        return invalid();
      return {
        task_id,
        task_revision: uaID(r.task_revision),
        title: text(r.title, 160),
        due_date: text(r.due_date, 10),
        submission,
      };
    }),
  };
}
