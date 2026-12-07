import { useRef, useState } from "react";
import { Alert, Button, Space } from "antd";
import { Link } from "react-router-dom";
import { deviationApi, type Observation } from "@/api/deviations";
import { uaApi, type UATask } from "@/api/ua";
import { useAuth } from "@/auth/AuthProvider";
import { useUA } from "@/hooks/useUA";
import { DeviationBasis } from "../operating/DeviationBasis";
import { DeviationGraph } from "../telemetry/DeviationGraph";
export function DeviationTaskContext({ task }: { task: UATask }) {
  const auth = useAuth(),
    ua = useUA(),
    [graph, setGraph] = useState<Observation | true | null>(null),
    [error, setError] = useState(""),
    [note, setNote] = useState<Observation | null>(null),
    [busy, setBusy] = useState(false),
    [freshTask, setFreshTask] = useState<UATask | null>(null),
    operation = useRef<{ task: UATask; id: string; request: string } | null>(
      null,
    ),
    lock = useRef(false);
  const c = task.deviation_context;
  if (!c) return null;
  const returnURL =
    "/operating-reports?" +
    new URLSearchParams({
      view: "deviations",
      deviation_query: JSON.stringify(c.query),
    }).toString();
  async function link() {
    if (lock.current || !note) return;
    const ticket = auth.capturePrivate();
    operation.current ??= {
      task: freshTask ?? task,
      id: note.observation_id,
      request: crypto.randomUUID(),
    };
    lock.current = true;
    setBusy(true);
    try {
      const op = operation.current;
      await deviationApi.linkObservation(op.task, op.id, op.request);
      if (!ticket.current()) return;
      operation.current = null;
      setNote(null);
      setError("");
      await ua.controller.loadTask(task.task_id);
      await ua.controller.loadHistory(task.task_id);
    } catch {
      if (ticket.current())
        setError(
          "Связь не подтверждена. Повторите прежнюю операцию или перечитайте задание при конфликте.",
        );
    } finally {
      lock.current = false;
      if (ticket.current()) setBusy(false);
    }
  }
  return (
    <section className="ua-stack">
      <DeviationBasis context={c} />
      <Space wrap>
        <Link to={returnURL}>К исходной сводке</Link>
        {auth.can("telemetry.read") ? (
          <Button onClick={() => setGraph(true)}>
            График исходного замера
          </Button>
        ) : null}
      </Space>
      {task.observations?.map((o) => (
        <section className="ua-stack" key={o.observation_id}>
          <h3>Наблюдение № {o.observation_id}</h3>
          <p>{o.comment}</p>
          <p>
            {o.from} — {o.to} · {o.recorded_at}
          </p>
          <Button onClick={() => setGraph(o)}>Открыть наблюдение</Button>
        </section>
      ))}
      {error ? (
        <>
          <Alert type="warning" message={error} />
          <Button
            disabled={busy}
            onClick={async () => {
              const ticket = auth.capturePrivate();
              setBusy(true);
              try {
                const current = await uaApi.task(task.task_id);
                if (!ticket.current()) return;
                setFreshTask(current);
                operation.current = null;
                if (
                  current.observations?.some(
                    (o) => o.observation_id === note?.observation_id,
                  )
                ) {
                  setNote(null);
                  setError("Наблюдение уже связано с заданием.");
                } else
                  setError(
                    "Задание перечитано. Проверьте наблюдение и подтвердите новую операцию.",
                  );
              } catch {
                if (ticket.current())
                  setError("Задание недоступно. Проверьте права.");
              } finally {
                if (ticket.current()) setBusy(false);
              }
            }}
          >
            Перечитать задание для новой операции
          </Button>
        </>
      ) : null}
      {note && task.actions.complete ? (
        <Button disabled={busy} onClick={() => void link()}>
          {operation.current
            ? "Повторить связь"
            : "Связать наблюдение № " + note.observation_id}
        </Button>
      ) : null}
      {graph ? (
        <DeviationGraph
          context={c}
          observation={graph === true ? undefined : graph}
          onClose={() => setGraph(null)}
          onSaved={(observation) => setNote(observation)}
        />
      ) : null}
    </section>
  );
}
