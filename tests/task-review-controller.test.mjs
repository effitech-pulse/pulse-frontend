import test from "node:test";
import assert from "node:assert/strict";
import { TaskReviewController } from "../src/lib/taskReviewController.ts";
const task = {
    task_id: "51",
    revision: "7",
    result_review: { can_review: true },
  },
  submission = { submission_id: "24", actions: { accept: true, return: true } };
test("lost response retries the same UUID and payload; accepted need not grow task revision", async () => {
  const bodies = [];
  let fail = true;
  const c = new TaskReviewController({
    capturePrivate: () => ({ current: () => true }),
    verify: async () => true,
    requestID: () => "identity",
    send: async (id, body) => {
      bodies.push(body);
      if (fail) {
        fail = false;
        throw { response: { status: 503 } };
      }
      return {
        receipt: { request_id: "identity" },
        task: { ...task },
        submission: { state: "accepted" },
      };
    },
  });
  await c.submit(task, submission, "accepted");
  assert.equal(c.state.command.request_id, "identity");
  await c.retry();
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0], bodies[1]);
  assert.equal(c.state.receipt.request_id, "identity");
  assert.equal(c.state.command, null);
});
test("conflict keeps reason and command until explicit new operation, private invalidation discards late receipt", async () => {
  let current = true,
    resolve;
  const c = new TaskReviewController({
    capturePrivate: () => ({ current: () => current }),
    verify: async () => true,
    requestID: () => "id",
    send: async () => {
      throw { response: { status: 409 } };
    },
  });
  await c.submit(task, submission, "returned", " Уточнить ");
  assert.equal(c.state.command.reason, "Уточнить");
  assert.equal(c.state.error.status, 409);
  c.abandon();
  assert.equal(c.state.command, null);
  const late = new TaskReviewController({
    capturePrivate: () => ({ current: () => current }),
    verify: async () => true,
    send: () => new Promise((r) => (resolve = r)),
    requestID: () => "id",
  });
  const pending = late.submit(task, submission, "accepted");
  await new Promise((r) => setTimeout(r, 0));
  current = false;
  resolve({ receipt: { request_id: "id" } });
  await pending;
  assert.equal(late.state.receipt, null);
});
