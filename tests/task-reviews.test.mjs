import test from "node:test";
import assert from "node:assert/strict";
import {
  parseTaskSubmission,
  parseTaskReviewQueue,
  reviewReason,
  taskSubmissionLink,
} from "../src/lib/taskReviews.ts";
export const submission = {
  submission_id: "9007199254740993",
  task_id: "51",
  completion_revision: "7",
  attempt_number: "1",
  submitted_at: "2026-12-06T09:00:00Z",
  submitted_by: { account_id: "8", display_name: "Оператор", active: true },
  assignee: { account_id: "8", display_name: "Оператор", active: true },
  completion: { kind: "self_reported", note: "Расчёт приложен" },
  links: [],
  state: "pending",
  resolution: null,
  actions: { accept: true, return: true },
};
test("frozen submission preserves exact IDs, attempt null and unavailable frozen links", () => {
  const p = parseTaskSubmission({
    ...submission,
    attempt_number: null,
    links: [
      {
        link_id: "1",
        availability: "unavailable",
        result: { label: "SECRET" },
      },
    ],
  });
  assert.equal(p.submission_id, submission.submission_id);
  assert.equal(p.attempt_number, null);
  assert.equal(p.links[0].result, null);
  assert.equal(p.completion.note, "Расчёт приложен");
  assert.throws(() =>
    parseTaskSubmission({ ...submission, state: "accepted" }),
  );
});
test("queue validates task identity, preserves cursor and no total fabrication", () => {
  const q = parseTaskReviewQueue({
    as_of: "2026-12-06T12:00:00Z",
    items: [
      {
        task_id: "51",
        task_revision: "7",
        title: "Проверить",
        due_date: "2026-12-07",
        submission,
      },
    ],
    next_cursor: "next",
  });
  assert.equal(q.next_cursor, "next");
  assert.throws(() =>
    parseTaskReviewQueue({ ...q, items: [{ ...q.items[0], task_id: "52" }] }),
  );
  assert.equal(
    taskSubmissionLink("51", submission.submission_id),
    "/work/tasks/51?submission=" + submission.submission_id,
  );
});
test("return reason trims Unicode whitespace, counts codepoints and rejects controls", () => {
  assert.equal(reviewReason("  Уточнить расчёт  "), "Уточнить расчёт");
  assert.throws(() => reviewReason("  "));
  assert.throws(() => reviewReason("x".repeat(1001)));
  assert.equal(reviewReason("😀".repeat(1000)).length, 2000);
  assert.throws(() => reviewReason("bad\u0001"));
});

test("queue return retains independent report period and scoped review filter", async () => {
  const { uaWorkReturn } = await import("../src/lib/uaLinks.ts");
  const value = uaWorkReturn(
    "/work/team?view=reviews&review_employee=8&report_from=2026-12-01&report_to=2026-12-05&report_employee=9&task=51&submission=24",
  );
  const q = new URLSearchParams(value.split("?")[1]);
  assert.equal(q.get("view"), "reviews");
  assert.equal(q.get("review_employee"), "8");
  assert.equal(q.get("report_from"), "2026-12-01");
  assert.equal(q.get("report_employee"), "9");
  assert.equal(q.has("submission"), false);
});

test("redacted return/withdrawal reason remains nullable without rejecting submission history", () => {
  for (const state of ["returned", "withdrawn"]) {
    const row = parseTaskSubmission({
      ...submission,
      state,
      resolution: {
        kind: state,
        recorded_at: "2026-12-06T10:00:00Z",
        actor: null,
        reason: null,
      },
      actions: { accept: false, return: false },
    });
    assert.equal(row.resolution.reason, null);
    assert.equal(row.state, state);
  }
});
