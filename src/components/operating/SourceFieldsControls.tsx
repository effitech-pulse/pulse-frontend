import { CloseOutlined } from "@ant-design/icons";
import { SOURCE_FIELD_LIMITS } from "@/lib/operatingSelectionLimits";
import { useState, type KeyboardEvent } from "react";
import { Alert, Button, Input, Select, Space, Tag } from "antd";
import type {
  SourceFieldDefinition,
  SourceFieldSelection,
} from "@/api/sourceFields";
import {
  buildSourceFilter,
  sourceFieldLabel,
  sourceFieldOptions,
  sourceSelectionErrors,
} from "@/lib/sourceFields";
const opLabels: Record<string, string> = {
  range: "В диапазоне · границы включены",
  in: "Одно из значений",
  contains: "Содержит",
  gt: "Строго больше",
  lt: "Строго меньше",
};
function options(fields: SourceFieldDefinition[]) {
  return [
    ...new Set(
      fields
        .filter((f) => f.column_enabled || f.filter_enabled)
        .map((f) => f.source_id),
    ),
  ].map((source) => ({
    label: `${fields.find((f) => f.source_id === source)?.source_name ?? "Источник"} · ${source}`,
    options: fields
      .filter((f) => f.source_id === source)
      .map((f) => ({ value: f.field_id, label: sourceFieldLabel(f) })),
  }));
}
export function SourceFieldsControls({
  fields,
  value,
  onChange,
  asOf,
  onAsOf,
  loading,
  error,
  onRefresh,
  disabled = false,
}: {
  fields: SourceFieldDefinition[];
  value: SourceFieldSelection;
  onChange: (v: SourceFieldSelection) => void;
  asOf: string;
  onAsOf: (v: string) => void;
  loading: boolean;
  error: string;
  onRefresh: () => void;
  disabled?: boolean;
}) {
  const [columnsOpen, setColumnsOpen] = useState(false),
    [presenceOpen, setPresenceOpen] = useState(false),
    [valuesOpen, setValuesOpen] = useState(false),
    [tagSearch, setTagSearch] = useState("");
  const [filterID, setFilterID] = useState<string>(),
    [op, setOp] = useState(""),
    [text, setText] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [values, setValues] = useState<string[]>([]),
    [validation, setValidation] = useState("");
  const field = fields.find((f) => f.field_id === filterID),
    errors = sourceSelectionErrors(value, fields),
    locked = disabled || loading;
  function leavePicker(event: KeyboardEvent, setOpen: (v: boolean) => void) {
    if (event.key === "Tab") {
      setOpen(false);
      event.stopPropagation();
    }
  }
  function leaveValues(event: KeyboardEvent) {
    if (event.key !== "Tab") return;
    const pending = field?.type === "string" ? tagSearch : tagSearch.trim();
    if (
      !locked &&
      field?.type !== "boolean" &&
      pending &&
      !values.includes(pending)
    ) {
      if (values.length >= 100) setValidation("Не более 100 значений");
      else setValues([...values, pending]);
    }
    setTagSearch("");
    setValuesOpen(false);
    event.stopPropagation();
  }
  function apply() {
    if (!field) return;
    try {
      if (
        !value.query.filters.some((f) => f.field === field.field_id) &&
        value.query.filters.length >= SOURCE_FIELD_LIMITS.filters
      )
        throw Error("Не более 50 условий. Сначала удалите одно из текущих.");
      const filter = buildSourceFilter(field, op, { text, from, to, values });
      onChange({
        ...value,
        query: {
          ...value.query,
          filters: [
            ...value.query.filters.filter((f) => f.field !== field.field_id),
            filter,
          ],
        },
      });
      setValidation("");
    } catch (e) {
      setValidation((e as Error).message);
    }
  }
  const sort = value.query.sort[0];
  return (
    <section
      className="operating-panel source-fields-controls"
      aria-label="Поля подключённых источников"
    >
      <div className="operating-heading">
        <h2>Поля источников</h2>
        <Button loading={loading} onClick={onRefresh}>
          Обновить словарь
        </Button>
      </div>
      {disabled ? (
        <p>
          Поля источников доступны в режиме «На момент». Настройки сохранятся
          при возврате из периода.
        </p>
      ) : null}
      {error ? <Alert type="warning" message={error} /> : null}
      {!loading && !error && !fields.length ? (
        <p>
          Нет доступных полей источников. После настройки администратором
          обновите словарь.
        </p>
      ) : null}
      {loading ? <p role="status">Чтение словаря источников…</p> : null}
      {!!fields.length && !disabled && !error ? <>
      <div className="operating-controls source-fields-main">
        <label
          className="operating-field"
          onKeyDownCapture={(e) => leavePicker(e, setColumnsOpen)}
        >
          Колонки по источникам
          <Select
            aria-label="Колонки по источникам"
            open={columnsOpen}
            onOpenChange={setColumnsOpen}
            mode="multiple"
            maxCount={SOURCE_FIELD_LIMITS.columns}
            allowClear
            showSearch
            optionFilterProp="label"
            disabled={locked || !!error}
            value={value.columns}
            options={options(sourceFieldOptions(fields, "column"))}
            onChange={(columns) => {
              setColumnsOpen(false);
              onChange({ ...value, columns });
            }}
            placeholder="Выберите разрешённые поля"
          />
        </label>
        <label
          className="operating-field"
          onKeyDownCapture={(e) => leavePicker(e, setPresenceOpen)}
        >
          Скважины с данными источника
          <Select
            aria-label="Скважины с данными источника"
            open={presenceOpen}
            onOpenChange={setPresenceOpen}
            mode="multiple"
            maxCount={SOURCE_FIELD_LIMITS.presence}
            showSearch
            optionFilterProp="label"
            allowClear
            disabled={locked || !!error}
            value={value.presence}
            options={[
              ...new Set(
                fields
                  .filter((f) => f.column_enabled || f.filter_enabled)
                  .map((f) => f.source_id),
              ),
            ].map((id) => ({
              value: id,
              label: `${fields.find((f) => f.source_id === id)?.source_name ?? "Источник"} · ${id}`,
            }))}
            onChange={(presence) => {
              setPresenceOpen(false);
              onChange({ ...value, presence });
            }}
            placeholder="Все источники"
          />
        </label>
        <label className="operating-field">
          Момент значений · RFC3339
          <Input
            aria-label="Момент значений · RFC3339"
            disabled={locked}
            value={asOf}
            onChange={(e) => onAsOf(e.target.value)}
            placeholder="Текущий момент фиксирует сервер"
          />
        </label>
      </div>
      <details className="source-fields-advanced" open={value.query.filters.length || sort ? true : undefined}>
        <summary>Условия и сортировка</summary>
      <div className="operating-controls">
        <label className="operating-field">
          Поле для фильтра
          <Select
            aria-label="Поле для фильтра источника"
            showSearch
            optionFilterProp="label"
            disabled={locked || !!error}
            value={filterID}
            options={options(sourceFieldOptions(fields, "filter"))}
            onChange={(id) => {
              setFilterID(id);
              setOp(fields.find((f) => f.field_id === id)?.operators[0] ?? "");
              setText("");
              setFrom("");
              setTo("");
              setValues([]);
              setValidation("");
            }}
            placeholder="Можно выбрать скрытую колонку"
          />
        </label>
        <label className="operating-field">
          Оператор
          <Select
            aria-label="Оператор фильтра источника"
            disabled={locked || !field?.filter_enabled}
            value={op || undefined}
            options={(field?.operators ?? []).map((o) => ({
              value: o,
              label: opLabels[o] ?? o,
            }))}
            onChange={setOp}
          />
        </label>
        {op === "range" ? (
          <>
            <label className="operating-field">
              От · включительно
              <Input
                aria-label="Нижняя граница поля источника"
                disabled={locked}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                placeholder={
                  field?.type === "datetime"
                    ? "RFC3339 с часовым поясом"
                    : "Не ограничено"
                }
              />
            </label>
            <label className="operating-field">
              До · включительно
              <Input
                aria-label="Верхняя граница поля источника"
                disabled={locked}
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder={
                  field?.type === "datetime"
                    ? "RFC3339 с часовым поясом"
                    : "Не ограничено"
                }
              />
            </label>
          </>
        ) : op === "in" ? (
          <label className="operating-field" onKeyDownCapture={leaveValues}>
            Значения
            <Select
              aria-label="Значения фильтра источника"
              open={valuesOpen}
              onOpenChange={setValuesOpen}
              searchValue={tagSearch}
              onSearch={setTagSearch}
              optionFilterProp="label"
              mode={field?.type === "boolean" ? "multiple" : "tags"}
              disabled={locked}
              value={values}
              options={
                field?.type === "boolean"
                  ? [
                      { value: "true", label: "Да" },
                      { value: "false", label: "Нет" },
                    ]
                  : undefined
              }
              maxCount={100}
              onChange={(next) => {
                setValuesOpen(false);
                setValues(next);
              }}
              tokenSeparators={field?.type === "boolean" ? undefined : [";"]}
            />
          </label>
        ) : op ? (
          <label className="operating-field">
            Значение
            <Input
              aria-label="Значение фильтра источника"
              disabled={locked}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        ) : null}
        <Button
          disabled={locked || !field?.filter_enabled || !op}
          onClick={apply}
        >
          Применить условие поля
        </Button>
      </div>
      {validation ? <Alert type="error" message={validation} /> : null}
      <Space wrap>
        {value.query.filters.map((f) => {
          const definition = fields.find((x) => x.field_id === f.field),
            label = definition ? sourceFieldLabel(definition) : f.field;
          return (
            <Tag key={f.field} className="source-field-filter-tag">
              <span>
                {label} · {opLabels[f.op] ?? f.op} ·{" "}
                {"values" in f
                  ? f.values
                      .map((v) => (v === false ? "Нет" : String(v)))
                      .join("; ")
                  : "value" in f
                    ? f.value
                    : `${f.from ?? "…"} — ${f.to ?? "…"}`}
              </span>
              <Button
                type="text"
                icon={<CloseOutlined />}
                aria-label={`Удалить условие ${label}`}
                onClick={() =>
                  onChange({
                    ...value,
                    query: {
                      ...value.query,
                      filters: value.query.filters.filter(
                        (x) => x.field !== f.field,
                      ),
                    },
                  })
                }
              />
            </Tag>
          );
        })}
      </Space>
      {sort ? (
        <p>
          Сортировка поля источника имеет приоритет; основной порядок отчёта
          применяется при равенстве.
        </p>
      ) : null}
      <div className="operating-controls">
        <label className="operating-field">
          Сортировка поля источника
          <Select
            aria-label="Сортировка поля источника"
            allowClear
            showSearch
            optionFilterProp="label"
            disabled={locked || !!error}
            value={sort?.field}
            options={options(sourceFieldOptions(fields, "sort"))}
            placeholder="Основной порядок отчёта"
            onChange={(id) =>
              onChange({
                ...value,
                query: {
                  ...value.query,
                  sort: id
                    ? [{ field: id, direction: sort?.direction ?? "asc" }]
                    : [],
                },
              })
            }
          />
        </label>
        {sort ? (
          <label className="operating-field">
            Порядок
            <Select
              aria-label="Порядок поля источника"
              disabled={locked}
              value={sort.direction}
              options={[
                { value: "asc", label: "По возрастанию" },
                { value: "desc", label: "По убыванию" },
              ]}
              onChange={(direction) =>
                onChange({
                  ...value,
                  query: { ...value.query, sort: [{ ...sort, direction }] },
                })
              }
            />
          </label>
        ) : null}
      </div>
      </details>
      </> : null}
      {!disabled && errors.length ? (
        <>
          <Alert type="warning" message={errors.join(" ")} />
          <Button
            onClick={() =>
              onChange({
                columns: [],
                presence: [],
                query: { version: 1, filters: [], sort: [] },
              })
            }
          >
            Очистить недоступные настройки источников
          </Button>
        </>
      ) : null}
    </section>
  );
}
