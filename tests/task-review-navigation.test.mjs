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

test("Escape cancels only the free inline return form, keeps draft and respects IME/pending", () => {
  let slot = 0,
    refslot = 0,
    focused = false,
    prevented = 0,
    stopped = 0;
  const state = [],
    refs = [];
  const oldDocument = globalThis.document,
    oldFrame = globalThis.requestAnimationFrame;
  globalThis.document = { querySelector: () => null };
  globalThis.requestAnimationFrame = (fn) => fn();
  try {
    const react = {
      ...React,
      useEffect() {},
      useState(initial) {
        const i = slot++;
        if (!(i in state)) state[i] = initial;
        return [
          state[i],
          (value) =>
            (state[i] = typeof value === "function" ? value(state[i]) : value),
        ];
      },
      useRef(initial) {
        const i = refslot++;
        return refs[i] ?? (refs[i] = { current: initial });
      },
    };
    const path = fileURLToPath(
      new URL("../src/components/ua/UATaskReviewForm.tsx", import.meta.url),
    );
    const { UATaskReviewForm } = loadDependency(
      "@/components/ua/UATaskReviewForm",
      path,
      {
        react,
        "../../auth/AuthProvider": {
          useAuth: () => ({ capturePrivate: () => ({ current: () => true }) }),
        },
        "../../hooks/useUA": {
          useUA: () => ({
            capabilities: { notice: { required: false } },
            controller: {},
            pending: false,
          }),
        },
      },
    );
    const props = {
      task: { task_id: "1", revision: "2" },
      submission: {
        submission_id: "3",
        actions: { accept: true, return: true },
      },
      reason: "Сохранённая причина",
      onReason() {
        throw Error("draft must remain");
      },
      onBusy() {},
      onRefresh() {},
    };
    const render = () => {
      slot = 0;
      refslot = 0;
      return UATaskReviewForm(props);
    };
    let tree = render();
    refs[2].current = {
      focus() {
        focused = true;
      },
    };
    const event = (ime = false) => ({
      key: "Escape",
      nativeEvent: { isComposing: ime },
      preventDefault() {
        prevented++;
      },
      stopPropagation() {
        stopped++;
      },
    });
    tree.props.onKeyDown(event(true));
    assert.equal(prevented, 0);
    assert.equal(state[1], true);
    tree.props.onKeyDown(event());
    assert.equal(state[1], false);
    assert.equal(focused, true);
    assert.equal(prevented, 1);
    assert.equal(stopped, 1);
    state[1] = true;
    const controller = refs.find((r) => r.current?.state)?.current;
    controller.state.pending = true;
    tree = render();
    tree.props.onKeyDown(event());
    assert.equal(state[1], true);
    assert.equal(stopped, 2);
  } finally {
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
    if (oldFrame === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = oldFrame;
  }
});
