import { DeviationFundControls } from "./DeviationFundControls";
import { readDeviationQuery, readDeviationFund } from "@/lib/deviationSelection";
import { PulseTable } from "../common/PulseTable";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
} from "antd";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { useUA } from "@/hooks/useUA";
import {
  deviationApi,
  type DeviationPair,
  type DeviationTaskSummary,
  type DeviationQuery,
  type DeviationReport,
  type DeviationRow,
} from "@/api/deviations";
import {
  DeviationAssignment,
  type DeviationDraft,
} from "@/lib/deviationAssignment";
import { operatingProblem } from "@/lib/operatingReports";
import { UATaskForm } from "@/components/ua/UATaskForm";
import { UATaskPreview } from "@/components/ua/UATaskPreview";
import { DeviationBasis } from "./DeviationBasis";
import { DeviationGraph } from "../telemetry/DeviationGraph";
import { UA_STATUS_LABELS } from "@/components/ua/UATaskList";
import type { UADraft } from "@/lib/uaController";
const emptySelection = {
  well_ids: [],
  ngdu_ids: [],
  department_ids: [],
  search: "",
  include_archived: false,
};
const reasons: Record<string, string> = {
  idle: "Установка остановлена",
  unknown_state: "Неизвестно состояние установки",
  missing_measurement: "Нет измерения",
  stale_measurement: "Измерение устарело",
  bad_quality: "Плохое качество",
  missing_setpoint: "Нет исторической уставки",
  ambiguous_setpoint: "Неоднозначная история уставок",
  incompatible_units: "Несовместимые единицы",
  invalid_percent_base: "Недопустимая процентная база",
  incompatible_mapping_history:
    "В истории источника менялись единицы или настройка канала",
  ambiguous_mapping: "Неоднозначная связь со скважиной",
};
export function DeviationsReport() {
  const auth = useAuth(),
    ua = useUA(),
    location = useLocation(),
    navigate = useNavigate();
  const restored = readDeviationQuery(location.search);
  const [pairs, setPairs] = useState<DeviationPair[]>([]),
    [query, setQuery] = useState<DeviationQuery>(
      () =>
        restored ?? {
          as_of: readDeviationFund(location.search)?.as_of ?? new Date().toISOString(),
          selection: readDeviationFund(location.search)?.selection ?? emptySelection,
          pair_id: "",
          direction: "below",
          mode: "absolute",
          threshold: 0,
          view: "deviations",
        },
    );
  const [report, setReport] = useState<DeviationReport | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [row, setRow] = useState<DeviationRow | null>(null),
    [graph, setGraph] = useState<DeviationRow | null>(null),
    [draft, setDraft] = useState<UADraft | null>(null),
    [taskID, setTaskID] = useState<string | null>(null),
    [uncertain, setUncertain] = useState(false);
  const transaction = useRef<DeviationAssignment<
      Awaited<ReturnType<typeof deviationApi.assign>>
    > | null>(null),
    sequence = useRef(0),
    working = useRef(false),
    lastQuery = useRef<DeviationQuery | null>(null);
  const pair = pairs.find((p) => p.pair_id === query.pair_id),
    canAssign =
      !!ua.capabilities?.can_manage_tasks &&
      !ua.capabilities.notice.required &&
      auth.can("ua.tasks.employee.manage");
  useEffect(() => {
    const ticket = auth.capturePrivate(),
      abort = new AbortController();
    void deviationApi
      .catalog(abort.signal)
      .then((result) => {
        if (!ticket.current()) return;
        setPairs(result.items);
        if (!restored && result.items.length)
          setQuery((q) => ({
            ...q,
            pair_id: result.items[0].pair_id,
            direction: result.items[0].direction,
          }));
      })
      .catch((e) => {
        if (ticket.current() && !abort.signal.aborted) setError(message(e));
      });
    return () => abort.abort();
  }, [auth.privateEpoch]);
  function message(e: unknown) {
    const problem = operatingProblem(e);
    return [401, 403, 404].includes(problem.status ?? 0)
      ? "Доступ недоступен. Проверьте сеанс и права."
      : problem.code === "deviation_context_changed"
        ? "Основание изменилось. Черновик сохранён. Обновите основание перед новой операцией."
        : problem.status === 409
          ? "Конфликт. Черновик и прежняя операция сохранены."
          : "Не удалось получить ответ сервера. Повторите операцию.";
  }
  async function load(input = query, more = false) {
    const ticket = auth.capturePrivate(),
      seq = ++sequence.current;
    setBusy(true);
    setError("");
    try {
      const data = await deviationApi.query({
        ...input,
        page_size: 50,
        ...(more && report?.next_cursor
          ? { cursor: report.next_cursor, expected_view_id: report.view_id }
          : {}),
      });
      if (!ticket.current() || seq !== sequence.current) return;
      setReport((old) =>
        more && old ? { ...data, items: [...old.items, ...data.items] } : data,
      );
      lastQuery.current = data.normalized_query;
      return data;
    } catch (e) {
      if (ticket.current() && seq === sequence.current) {
        setError(message(e));
        if ([401, 403, 404].includes(operatingProblem(e).status ?? 0)) {
          setReport(null);
          setRow(null);
          setGraph(null);
        }
      }
    } finally {
      if (ticket.current() && seq === sequence.current) setBusy(false);
    }
  }
  useEffect(() => {
    const wake = () => {
      if (document.visibilityState !== "hidden" && lastQuery.current)
        void load(lastQuery.current);
    };
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [auth.privateEpoch]);
  useEffect(() => {
    if (restored && pairs.length) {
      setQuery(restored);
      void load(restored);
    }
  }, [pairs.length, location.search]);
  function begin(value: DeviationRow) {
    setRow(value);
    setDraft({
      title: "Проверить отклонение",
      description: "",
      assignee_id: "",
      due_date: "",
      well_ids: [value.well_id],
    });
    setUncertain(false);
    transaction.current = null;
    setError("");
  }
  async function assign(input?: DeviationDraft) {
    if (working.current || !row?.context_token) return;
    const ticket = auth.capturePrivate();
    if (input) {
      const tx = new DeviationAssignment(deviationApi.assign, ticket.current);
      tx.begin(row.context_token, input);
      transaction.current = tx;
    }
    if (!transaction.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await transaction.current.save();
      if (!result || !ticket.current()) return;
      setTaskID(result.task.task_id);
      setRow(null);
      setDraft(null);
      setUncertain(false);
      transaction.current = null;
      await load(report?.normalized_query ?? query);
    } catch (e) {
      if (ticket.current()) {
        setUncertain(true);
        setError(message(e));
      }
    } finally {
      working.current = false;
      if (ticket.current()) setBusy(false);
    }
  }
  function change(next: Partial<DeviationQuery>) {
    setQuery((q) => ({ ...q, ...next }));
    setReport(null);
    lastQuery.current = null;
    ++sequence.current;
    setBusy(false);
  }
  function remember() {
    if (report)
      navigate(
        {
          pathname: location.pathname,
          search: new URLSearchParams({
            view: "deviations",
            deviation_query: JSON.stringify(report.normalized_query),
          }).toString(),
        },
        { replace: true },
      );
  }
  return (
    <section className="operating-page" aria-label="Отклонения от уставок">
      <h2>Отклонения от индивидуальных уставок</h2>
      {readDeviationFund(location.search) ? <p>Из отчёта перенесён фонд. Условия состояния и полей источников здесь не применяются.</p> : null}
      <section className="operating-panel">
        <div className="operating-controls">
          <DeviationFundControls value={query.selection} onChange={(selection) => change({selection})}/>
          <label className="operating-field">
            Измерение / индивидуальная уставка
            <Select
              aria-label="Пара полей"
              value={query.pair_id || undefined}
              placeholder="Выберите пару"
              options={pairs.map((p) => ({
                value: p.pair_id,
                label: `${p.measurement_channel} / ${p.setpoint_channel} · ${p.unit} · Источник ${p.source_id} · Пара ${p.pair_id}${p.demo ? " · Демонстрация" : ""}`,
              }))}
              onChange={(id) => {
                const p = pairs.find((p) => p.pair_id === id)!;
                change({
                  pair_id: id,
                  direction: p.direction,
                  mode: "absolute",
                });
              }}
            />
          </label>
          <label className="operating-field">
            Момент среза · RFC3339
            <Input
              value={query.as_of}
              onChange={(e) => change({ as_of: e.target.value })}
            />
          </label>
          <label className="operating-field">
            Направление
            <Select
              disabled
              value={query.direction}
              options={[
                { value: "above", label: "Выше уставки" },
                { value: "below", label: "Ниже уставки" },
              ]}
              onChange={(direction) => change({ direction })}
            />
          </label>
          <label className="operating-field">
            Режим
            <Select
              value={query.mode}
              options={[
                {
                  value: "absolute",
                  label: pair?.absolute_unit ?? "Абсолютная разница",
                },
                {
                  value: "percent",
                  label: "Относительно уставки, %",
                  disabled: !pair?.relative_allowed,
                },
              ]}
              onChange={(mode) => change({ mode })}
            />
          </label>
          <label className="operating-field">
            Строго более
            <InputNumber
              min={0}
              value={query.threshold}
              onChange={(value) => change({ threshold: value ?? 0 })}
            />
          </label>
          <label className="operating-field">
            Показать
            <Select
              value={query.view}
              options={[
                { value: "deviations", label: "Отклонения" },
                { value: "all", label: "Весь фонд" },
                { value: "checks", label: "Проверки и результаты" },
              ]}
              onChange={(view) => change({ view })}
            />
          </label>
          <label className="operating-field">
            Поиск скважины
            <Input
              maxLength={200}
              value={query.selection.search}
              onChange={(e) =>
                change({
                  selection: { ...query.selection, search: e.target.value },
                })
              }
            />
          </label>
          <Checkbox
            checked={query.selection.include_archived}
            onChange={(e) =>
              change({
                selection: {
                  ...query.selection,
                  include_archived: e.target.checked,
                },
              })
            }
          >
            Включая архивные
          </Checkbox>
          <Button
            type="primary"
            disabled={
              busy || !pair || !Number.isFinite(Date.parse(query.as_of))
            }
            onClick={() => void load()}
          >
            Сформировать отчёт
          </Button>
        </div>
      </section>
      {error ? <Alert showIcon type="warning" message={error} /> : null}
      {report ? (
        <>
          <p>
            Срез: {report.normalized_query.as_of} · Получено:{" "}
            {report.captured_at}
          </p>
          <PulseTable<DeviationRow>
            mode="static"
            ariaLabel="Отклонения от уставок"
            rowKey="well_id"
            loading={busy}
            pagination={false}
            scroll={{ x: 1690 }}
            rows={report.items}
            locale={{ emptyText: "Нет скважин в выбранных условиях" }}
            columns={[
              {
                key: "well",
                width: 180,
                title: "Скважина",
                render: (_, r) => (
                  <Link to={"/wells/" + r.well_id} onClick={remember}>
                    {r.well_number ?? "—"} · ID Pulse {r.well_id}
                  </Link>
                ),
              },
              {
                key: "measured",
                width: 280,
                title: "Измерено",
                render: (_, r) => r.context?.measured_at ?? "—",
              },
              {
                key: "fact",
                width: 120,
                title: "Факт",
                render: (_, r) =>
                  r.context
                    ? `${r.context.fact} ${r.context.measurement_unit}`
                    : "—",
              },
              {
                key: "setpoint",
                width: 120,
                title: "Уставка",
                render: (_, r) =>
                  r.context
                    ? `${r.context.setpoint} ${r.context.measurement_unit}`
                    : "—",
              },
              {
                key: "difference",
                width: 130,
                title: "Разница",
                render: (_, r) =>
                  r.difference === null
                    ? "—"
                    : `${r.difference.toLocaleString("ru", { maximumFractionDigits: 6 })} ${query.mode === "percent" ? "%" : (pair?.absolute_unit ?? "")}`,
              },
              {
                key: "status",
                width: 200,
                title: "Оценка",
                render: (_, r) =>
                  r.status === "unavailable"
                    ? (reasons[r.reason ?? ""] ?? r.reason)
                    : r.status === "deviation"
                      ? "Отклонение"
                      : "В пределах порога",
              },
              {
                key: "checks",
                width: 360,
                title: "Проверка / результат",
                render: (_, r) => (
                  <DeviationResults
                    row={r}
                    onOpen={(id) => {
                      remember();
                      setTaskID(id);
                    }}
                  />
                ),
              },
              {
                key: "actions",
                width: 200,
                title: "Действия",
                render: (_, r) => (
                  <Space direction="vertical">
                    <Button
                      disabled={
                        !canAssign ||
                        busy ||
                        r.status !== "deviation" ||
                        !r.context_token
                      }
                      onClick={() => begin(r)}
                    >
                      Назначить проверку
                    </Button>
                    {auth.can("telemetry.read") && r.context ? (
                      <Button
                        onClick={() => {
                          remember();
                          setGraph(r);
                        }}
                      >
                        График
                      </Button>
                    ) : null}
                  </Space>
                ),
              },
            ]}
          />
          {report.next_cursor ? (
            <Button
              loading={busy}
              onClick={() => void load(report.normalized_query, true)}
            >
              Загрузить ещё
            </Button>
          ) : null}
        </>
      ) : busy ? (
        <p role="status">Загрузка отчёта…</p>
      ) : null}
      <Modal
        className="ua-modal"
        title="Назначить проверку отклонения"
        open={!!row}
        footer={null}
        width={720}
        onCancel={() => {
          if (!busy && !uncertain) setRow(null);
        }}
        destroyOnClose
      >
        <div className="ua-view">
          {row?.context ? <DeviationBasis context={row.context} /> : null}
          {error ? <Alert type="warning" message={error} /> : null}
          {row ? (
            <UATaskForm
              mode="create"
              managed
              fixedWell={{ well_id: row.well_id, number: row.well_number }}
              draft={draft}
              pending={busy}
              locked={uncertain}
              onChange={setDraft}
              onCancel={() => {
                if (!uncertain) setRow(null);
              }}
              onSubmit={(input) => {
                if (!("action" in input) && input.visibility === "managed")
                  void assign({
                    assignee_id: input.assignee_id,
                    title: input.title,
                    description: input.description,
                    due_date: input.due_date,
                  });
              }}
            />
          ) : null}
          {uncertain ? (
            <Space wrap>
              <Button disabled={busy} onClick={() => void assign()}>
                Повторить ту же операцию
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  transaction.current = null;
                  setUncertain(false);
                }}
              >
                Изменить черновик · новая операция
              </Button>
              <Button
                disabled={busy}
                onClick={async () => {
                  if (!row) return;
                  const fresh = await load(report?.normalized_query ?? query);
                  const updated = fresh?.items.find(
                    (r) => r.well_id === row.well_id,
                  );
                  if (updated?.context_token) {
                    setRow(updated);
                    transaction.current = null;
                    setUncertain(false);
                    setError(
                      "Основание обновлено. Проверьте значения перед назначением.",
                    );
                  }
                }}
              >
                Обновить основание
              </Button>
            </Space>
          ) : null}
        </div>
      </Modal>
      <UATaskPreview
        id={taskID}
        onClose={() => setTaskID(null)}
        onClosed={() => {
          if (report) void load(report.normalized_query);
        }}
      />
      {graph?.context ? (
        <DeviationGraph
          context={graph.context}
          onClose={() => setGraph(null)}
        />
      ) : null}
    </section>
  );
}
export function DeviationResults({
  row,
  onOpen,
}: {
  row: DeviationRow;
  onOpen: (id: string) => void;
}) {
  const result = row.results;
  if (!result) return <span>Проверка недоступна</span>;
  const task = (t: DeviationTaskSummary, completed = false) => (
    <section key={t.task_id}>
      <Button type="link" onClick={() => onOpen(t.task_id)}>
        {completed ? "Последнее заключение" : "Уже назначено"} · № {t.task_id}
      </Button>
      <p>
        {UA_STATUS_LABELS[t.status]} ·{" "}
        {t.assignee?.display_name ?? "Исполнитель недоступен"} · Срок:{" "}
        {t.due_date}
      </p>
      {completed ? (
        <>
          <p>{t.completion?.note ?? "Заключение недоступно"}</p>
          <p>
            {t.terminal_at} · Ревизия {t.revision}
          </p>
          {t.observations?.map((note) => (
            <p key={note.observation_id}>
              Наблюдение № {note.observation_id} · {note.comment}
            </p>
          ))}
        </>
      ) : null}
    </section>
  );
  return (
    <>
      {result.open ? task(result.open) : <span>Нет открытой проверки</span>}
      {result.latest_completed ? task(result.latest_completed, true) : null}
    </>
  );
}
