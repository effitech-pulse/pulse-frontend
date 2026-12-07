import "../operating/OperatingReports.css";
import {
  observationRangeError,
  observationCreateError,
  observationSelection,
  withinObservation,
  observationZoom,
  observationView,
} from "@/lib/deviationGraph";
import { useEffect, useRef, useState, useId } from "react";
import { Alert, Button, Drawer, Empty, Input, Slider, Space } from "antd";
import { apiClient } from "@/api/client";
import {
  deviationApi,
  type DeviationContext,
  type Observation,
} from "@/api/deviations";
import type { Measurement } from "@/api/integrations";
import { useAuth } from "@/auth/AuthProvider";
import { TelemetryChart, type ZoomRange } from "./TelemetryChart";
export interface ObservationArchive {
  well_id: string;
  source_id: string;
  channels: string[];
  graph_from: string;
  graph_to: string;
  metadata: Record<string, {label: string; unit: string}>;
}
/** Exact saved source and bounds are used without substituting a latest period. */
export function DeviationGraph({
  context: c,
  onClose,
  onSaved,
  observation,
  archive,
}: {
  context?: DeviationContext;
  archive?: ObservationArchive;
  observation?: Observation;
  onClose: () => void;
  onSaved?: (observation: Observation) => void;
}) {
  const fieldID = useId();
  const initial = archive ?? c!;
  const auth = useAuth(),
    [activeObservation, setActiveObservation] = useState<Observation | null>(
      observation ?? null,
    ),
    [metadata, setMetadata] = useState<
      Record<string, { label: string; unit: string }>
    >({}),
    [points, setPoints] = useState<Measurement[]>([]),
    [observations, setObservations] = useState<Observation[]>([]),
    [zoom, setZoom] = useState<ZoomRange>([0, 1]),
    [cursor, setCursor] = useState<number | null>(null),
    [from, setFrom] = useState(observation?.from ?? initial.graph_from),
    [to, setTo] = useState(observation?.to ?? initial.graph_to),
    [comment, setComment] = useState(observation?.comment ?? ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState<Observation | null>(observation ?? null);
  const operation = useRef<Parameters<typeof deviationApi.observe>[0] | null>(
      null,
    ),
    lock = useRef(false);
  const view = observationView(initial, activeObservation);
  const selected = view.channels;
  useEffect(() => {
    const ticket = auth.capturePrivate(),
      abort = new AbortController();
    setBusy(true);
    setPoints([]);
    setObservations([]);
    setMetadata({});
    setError("");
    setFrom(view.graph_from);
    setTo(view.graph_to);
    setZoom([0, 1]);
    void Promise.allSettled([
      apiClient.get<{ points: Measurement[]; truncated: boolean }>(
        `/api/v1/wells/${encodeURIComponent(view.well_id)}/telemetry`,
        {
          params: {
            start: view.graph_from,
            end: view.graph_to,
            source_id: view.source_id,
          },
          signal: abort.signal,
        },
      ),
      auth.can("telemetry.observations.read")
        ? deviationApi.observations(view.well_id, view.source_id, abort.signal)
        : Promise.resolve({ items: [] }),
      c ? deviationApi.catalog(abort.signal) : Promise.resolve({items: []}),
    ]).then(([telemetry, notes, catalog]) => {
      if (!ticket.current() || abort.signal.aborted) return;
      if (telemetry.status === "fulfilled") {
        setPoints(telemetry.value.data.points.filter(p => withinObservation(p.timestamp, view.graph_from, view.graph_to)));
        if (telemetry.value.data.truncated)
          setError("Достигнут лимит архива. Сократите интервал.");
      } else setError("Архив исходного источника недоступен.");
      if (notes.status === "fulfilled") setObservations(notes.value.items);
      else setError(previous => [previous, "Наблюдения недоступны. Проверьте права."].filter(Boolean).join(" "));
      const dictionary: Record<string, { label: string; unit: string }> = archive?.source_id === view.source_id ? {...archive.metadata} : {};
      if (catalog.status === "fulfilled")
        for (const pair of catalog.value.items) {
          if (pair.source_id !== view.source_id) continue;
          dictionary[pair.measurement_channel] = {
            label: pair.measurement_channel,
            unit: pair.unit,
          };
          dictionary[pair.setpoint_channel] = {
            label: pair.setpoint_channel,
            unit: pair.setpoint_unit,
          };
        }
      if (!activeObservation && c)
        dictionary[c.measurement_channel] = {
          label: c.measurement_channel,
          unit: c.measurement_unit,
        };
      setMetadata(dictionary);
      setBusy(false);
    });
    return () => abort.abort();
  }, [
    auth.privateEpoch,
    view.well_id,
    view.source_id,
    view.graph_from,
    view.graph_to,
  ]);
  const rangeError = observationRangeError(from, to, view);
  const createError = rangeError || observationCreateError(from,to);
  function updateRange(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    const nextZoom = observationZoom(nextFrom, nextTo, view);
    if (nextZoom) setZoom(nextZoom);
  }
  function selection(value: ZoomRange) {
    const [nextFrom,nextTo] = observationSelection(value,view);
    const nextZoom = observationZoom(nextFrom,nextTo,view);
    if (!nextZoom) return;
    setZoom(nextZoom);
    setFrom(nextFrom);
    setTo(nextTo);
  }
  async function save() {
    if (lock.current || createError || !auth.can("telemetry.observations.create")) return;
    const ticket = auth.capturePrivate();
    if (!operation.current)
      operation.current = {
        request_id: crypto.randomUUID(),
        well_id: view.well_id,
        source_id: view.source_id,
        channels: selected,
        from,
        to,
        comment: comment.trim(),
      };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const note = await deviationApi.observe(operation.current);
      if (!ticket.current()) return;
      setSaved(note);
      setObservations((items) => [
        note,
        ...items.filter((n) => n.observation_id !== note.observation_id),
      ]);
      operation.current = null;
      onSaved?.(note);
    } catch {
      if (ticket.current())
        setError(
          "Наблюдение не подтверждено. Повторите ту же операцию; комментарий сохранён.",
        );
    } finally {
      lock.current = false;
      if (ticket.current()) setBusy(false);
    }
  }
  async function download() {
    const ticket = auth.capturePrivate();
    try {
      const data = await deviationApi.exportObservations(
        view.well_id,
        view.source_id,
      );
      if (!ticket.current()) return;
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "observations.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      if (ticket.current()) setError("Выгрузка недоступна.");
    }
  }
  return (
    <Drawer
      open
      width={1100}
      title={`Телеметрия · ID Pulse ${view.well_id}`}
      onClose={onClose}
      destroyOnClose
    >
      <div className="operating-page">
        <p>
          {c?.demo ? "Демонстрационный источник · " : ""}
          {view.source_id} · {view.graph_from} — {view.graph_to}
        </p>
        <p>Каналы: {selected.join(", ")}</p>
        {!activeObservation && c ? (
          <p>
            Уставка на момент замера {c.measured_at}: {c.setpoint}{" "}
            {c.measurement_unit}. Действует с {c.setpoint_valid_from} до{" "}
            {c.setpoint_valid_to ?? "открытой границы"}. На графике показан
            измеряемый параметр.
          </p>
        ) : activeObservation ? (
          <p>
            Наблюдение № {activeObservation.observation_id} · Зарегистрировано:{" "}
            {activeObservation.recorded_at} · Автор ID {activeObservation.author_id}
          </p>
        ) : null}
        {error ? <Alert type="warning" message={error} /> : null}
        {busy ? <p role="status">Загрузка…</p> : null}
        {points.length ? (
          <div className="ua-stack">
            {selected.map((channel) => (
              <section key={channel}>
                {selected.length > 1 ? (
                  <h3>
                    {metadata[channel]?.label ?? channel} ·{" "}
                    {metadata[channel]?.unit ?? "единица недоступна"}
                  </h3>
                ) : null}
                <TelemetryChart
                  points={points}
                  timeBounds={[view.graph_from, view.graph_to]}
                  selected={[channel]}
                  channelMetadata={{
                    [channel]: metadata[channel] ?? {
                      label: channel,
                      unit: "единица недоступна",
                    },
                  }}
                  highlightedRange={observationZoom(from, to, view) ?? undefined}
                  zoom={zoom}
                  onZoom={(next) => {
                    if (!busy && !operation.current) selection(next);
                  }}
                  cursor={cursor}
                  onCursor={setCursor}
                />
              </section>
            ))}
          </div>
        ) : (
          <Empty description="В исходном интервале нет доступных измерений" />
        )}
        <Slider
          range
          aria-label="Выделенный интервал наблюдения"
          disabled={busy || !!operation.current}
          min={0}
          max={1000}
          value={[zoom[0] * 1000, zoom[1] * 1000]}
          onChange={(v) => {
            if (Array.isArray(v) && v[0] < v[1])
              selection([v[0] / 1000, v[1] / 1000]);
          }}
        />
        <section className="operating-panel">
          <h3>Наблюдение на выделенном интервале</h3>
          <div className="operating-controls">
            <label className="operating-field" htmlFor={fieldID + "-from"}>
              Начало · RFC3339
              <Input
                id={fieldID + "-from"}
                aria-label="Начало · RFC3339"
                disabled={busy || !!operation.current}
                value={from}
                onChange={(e) => updateRange(e.target.value, to)}
              />
            </label>
            <label className="operating-field" htmlFor={fieldID + "-to"}>
              Конец · не включительно
              <Input
                id={fieldID + "-to"}
                aria-label="Конец · не включительно"
                disabled={busy || !!operation.current}
                value={to}
                onChange={(e) => updateRange(from, e.target.value)}
              />
            </label>
          </div>
          <label className="operating-field" htmlFor={fieldID + "-comment"}>
            Комментарий
            <Input.TextArea
              id={fieldID + "-comment"}
              aria-label="Комментарий"
              disabled={busy || !!operation.current}
              value={comment}
              maxLength={2000}
              onChange={(e) => setComment(e.target.value)}
            />
          </label>
          {createError ? <p role="alert">{createError}</p> : null}
          <p>Наблюдение не является подтверждением отказа.</p>
          <Space wrap>
            {auth.can("telemetry.observations.create") ? (
              <Button
                type="primary"
                loading={busy}
                disabled={!comment.trim() || !!createError || busy}
                onClick={() => void save()}
              >
                {operation.current
                  ? "Повторить сохранение"
                  : "Сохранить наблюдение"}
              </Button>
            ) : null}
            {operation.current ? (
              <Button
                disabled={busy}
                onClick={() => {
                  operation.current = null;
                  setError("");
                }}
              >
                Изменить черновик · новая операция
              </Button>
            ) : null}
            {auth.can("telemetry.observations.export") ? (
              <Button onClick={() => void download()}>
                Выгрузить наблюдения
              </Button>
            ) : null}
          </Space>
          {saved ? (
            <p role="status">
              Наблюдение № {saved.observation_id} сохранено ·{" "}
              {saved.recorded_at}
            </p>
          ) : null}
        </section>
        <section className="operating-panel">
          <h3>Сохранённые наблюдения</h3>
          {observations.length ? (
            observations.map((note) => (
              <article className="operating-event" key={note.observation_id}>
                <h3>Наблюдение № {note.observation_id}</h3>
                <p>
                  {note.from} — {note.to} · {note.channels.join(", ")}
                </p>
                <p>{note.comment}</p>
                <p>
                  Зарегистрировано: {note.recorded_at} · Автор ID{" "}
                  {note.author_id}
                </p>
                <Button
                  disabled={busy || !!operation.current}
                  onClick={() => {
                    setActiveObservation(note);
                    updateRange(note.from, note.to);
                    setComment(note.comment);
                    setSaved(note);
                  }}
                >
                  Открыть интервал
                </Button>
                {onSaved ? (
                  <Button
                    disabled={busy || !!operation.current}
                    onClick={() => onSaved(note)}
                  >
                    Выбрать наблюдение для задания
                  </Button>
                ) : null}
              </article>
            ))
          ) : (
            <p>Нет доступных наблюдений</p>
          )}
        </section>
      </div>
    </Drawer>
  );
}
