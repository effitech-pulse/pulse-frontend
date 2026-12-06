import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { fileURLToPath } from "node:url";
import { loadDependency } from "./load-dependency.mjs";
const parent = fileURLToPath(
  new URL("../src/components/ua/UATaskSubmissions.tsx", import.meta.url),
);
test("deep submission link continues server pages and never falls back to latest submission", () => {
  let more = 0;
  const effects = [];
  const page = {
    ready: true,
    loading: false,
    items: [],
    next: "page2",
    more() {
      more++;
    },
  };
  const { UATaskSubmissions } = loadDependency(
    "@/components/ua/UATaskSubmissions",
    parent,
    {
      react: {
        ...React,
        useState: (v) => [v, () => {}],
        useRef: (v) => ({ current: v }),
        useEffect: (fn) => effects.push(fn),
      },
      "react-router-dom": {
        useLocation: () => ({
          pathname: "/work/tasks/1",
          search: "?submission=2",
        }),
        useNavigate: () => () => {},
      },
      "../../hooks/useTaskReviews": { useTaskReviewPage: () => page },
    },
  );
  const task = {
    task_id: "1",
    result_review: {
      pending_submission_id: "99",
      latest_submission_id: "99",
      can_review: false,
    },
  };
  UATaskSubmissions({
    task,
    onOpen() {},
    onBusy() {},
    onReason() {},
    reason: "",
  });
  for (const effect of effects) effect();
  assert.equal(more, 1);
  page.next = null;
  effects.length = 0;
  UATaskSubmissions({
    task,
    onOpen() {},
    onBusy() {},
    onReason() {},
    reason: "",
  });
  for (const effect of effects) effect();
  assert.equal(more, 1);
});
