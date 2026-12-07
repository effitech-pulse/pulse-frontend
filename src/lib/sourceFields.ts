import {
  OPERATING_SELECTION_MAX_CHARS,
  SOURCE_FIELD_LIMITS,
} from "./operatingSelectionLimits.ts";
import type {
  SourceFieldDefinition,
  SourceFieldSelection,
  SourceFieldValue,
  SourceFieldFilter,
} from "../api/sourceFields.ts";
import { parseTableNumberBound, type Scalar } from "./tableQuery.ts";
import { operatingTimeKey } from "./operatingReports.ts";
export const emptySourceSelection = (): SourceFieldSelection => ({
  columns: [],
  presence: [],
  query: { version: 1, filters: [], sort: [] },
});
export const hasSourceSelection = (s: SourceFieldSelection) =>
  !!(
    s.columns.length ||
    s.presence.length ||
    s.query.filters.length ||
    s.query.sort.length
  );
export const sourceFieldLabel = (f: SourceFieldDefinition) =>
  `${f.name}${f.unit ? " · " + f.unit : ""} · ${f.source_name ? f.source_name + " · " : ""}${f.source_id} / ${f.key}`;
export const sourceFieldOptions = (
  fields: SourceFieldDefinition[],
  purpose: "column" | "filter" | "sort",
) => fields.filter((field) => field[`${purpose}_enabled`]);
export function validSourceInstant(value: string) {
  try {
    if ((/\.(\d+)/.exec(value)?.[1]?.length ?? 0) > 9) return false;
    operatingTimeKey(value.replace(/(\.\d{6})\d+/, "$1"));
    return true;
  } catch {
    return false;
  }
}
export function sourceSelectionErrors(
  selection: SourceFieldSelection,
  fields: SourceFieldDefinition[],
): string[] {
  const map = new Map(fields.map((f) => [f.field_id, f]));
  const errors: string[] = [];
  if (
    selection.columns.length > SOURCE_FIELD_LIMITS.columns ||
    selection.presence.length > SOURCE_FIELD_LIMITS.presence ||
    selection.query.filters.length > SOURCE_FIELD_LIMITS.filters ||
    selection.query.sort.length > SOURCE_FIELD_LIMITS.sort
  )
    errors.push("Превышен лимит полей или условий отчёта");
  for (const id of selection.columns)
    if (!map.get(id)?.column_enabled)
      errors.push(`Колонка ${id} недоступна. Уберите её или обновите словарь.`);
  for (const filter of selection.query.filters) {
    const field = map.get(filter.field);
    if (!field?.filter_enabled || !field.operators.includes(filter.op))
      errors.push(
        `Условие ${filter.field} недоступно. Уберите его или обновите словарь.`,
      );
  }
  for (const sort of selection.query.sort)
    if (!map.get(sort.field)?.sort_enabled)
      errors.push(
        `Сортировка ${sort.field} недоступна. Уберите её или обновите словарь.`,
      );
  for (const id of selection.presence)
    if (
      !fields.some(
        (f) => f.source_id === id && (f.column_enabled || f.filter_enabled),
      )
    )
      errors.push(
        `Источник ${id} недоступен. Уберите его или обновите словарь.`,
      );
  return errors;
}
export function buildSourceFilter(
  field: SourceFieldDefinition,
  op: string,
  input: { from?: string; to?: string; text?: string; values?: string[] },
): SourceFieldFilter {
  if (!field.filter_enabled || !field.operators.includes(op))
    throw Error("Этот оператор недоступен для поля");
  const number = (v: string) => {
    const n = parseTableNumberBound(v);
    if (n === undefined) throw Error("Укажите значение");
    const numeric = Number(n);
    if (
      !Number.isFinite(numeric) ||
      (Number.isInteger(numeric) && !Number.isSafeInteger(numeric)) ||
      parseTableNumberBound(String(numeric)) !== n
    )
      throw Error("Нужно конечное число без потери точности");
    return numeric;
  };
  if (op === "contains") {
    if (!input.text || input.text.length > 500)
      throw Error("Введите текст до 500 знаков");
    return { field: field.field_id, op, value: input.text };
  }
  if (op === "range") {
    const convert = (v: string | undefined) =>
      !v
        ? undefined
        : field.type === "number"
          ? number(v)
          : validSourceInstant(v)
            ? v
            : (() => {
                throw Error("Нужно время RFC3339 с часовым поясом");
              })();
    const from = convert(input.from),
      to = convert(input.to);
    if (from === undefined && to === undefined)
      throw Error("Укажите хотя бы одну границу");
    if (
      from !== undefined &&
      to !== undefined &&
      (field.type === "number"
        ? Number(from) > Number(to)
        : Date.parse(String(from)) > Date.parse(String(to)))
    )
      throw Error("Нижняя граница должна быть не больше верхней");
    return {
      field: field.field_id,
      op,
      ...(from !== undefined ? { from } : {}),
      ...(to !== undefined ? { to } : {}),
    };
  }
  if (op === "gt" || op === "lt") {
    const value = Number(number(input.text ?? ""));
    if (
      !Number.isFinite(value) ||
      (Number.isInteger(value) && !Number.isSafeInteger(value))
    )
      throw Error(
        "Для строгого сравнения нужно конечное число без потери точности",
      );
    return { field: field.field_id, op, values: [value] };
  }
  if (op === "in") {
    if (!input.values?.length || input.values.length > 100)
      throw Error("Укажите от 1 до 100 значений");
    const values: Scalar[] = input.values.map((value) => {
      if (field.type === "number") return number(value);
      if (field.type === "boolean") {
        if (value !== "true" && value !== "false")
          throw Error("Выберите Да или Нет");
        return value === "true";
      }
      if (field.type === "datetime" && !validSourceInstant(value))
        throw Error("Нужно время RFC3339 с часовым поясом");
      return value;
    });
    return { field: field.field_id, op, values };
  }
  throw Error("Неподдерживаемый оператор");
}
const reasons: Record<string, string> = {
  mapping_history_changed: "В истории менялись единицы, тип или связь канала",
  ambiguous_mapping: "Неоднозначная связь со скважиной",
  missing_value: "Нет значения",
  missing_measurement: "Нет измерения",
  missing_setpoint: "Нет исторической уставки",
  ambiguous_setpoint: "Неоднозначная история уставок",
  incompatible_mapping_history:
    "В истории менялись единицы или настройка канала",
  bad_quality: "Плохое качество",
  source_unavailable: "Источник недоступен",
};
export function sourceValueText(
  cell: SourceFieldValue | undefined,
  field: Pick<SourceFieldDefinition, "unit" | "type">,
) {
  if (!cell) return "Нет данных";
  if (cell.reason) return reasons[cell.reason] ?? "Значение недоступно";
  if (cell.status === "unavailable") return "Значение недоступно";
  if (
    cell.status === "missing" ||
    cell.value === null ||
    cell.value === undefined
  )
    return "Нет данных";
  const value =
    typeof cell.value === "boolean"
      ? cell.value
        ? "Да"
        : "Нет"
      : String(cell.value);
  return value + (field.unit ? " " + field.unit : "");
}
/** Shared selection is data, never a capability; catalog validation still runs before a query. */
export function sourceLinkSelection(search: string): {
  source_fields?: SourceFieldSelection;
  as_of?: string;
} {
  try {
    const raw = new URLSearchParams(search).get("selection");
    if (!raw || raw.length > OPERATING_SELECTION_MAX_CHARS) return {};
    const value = JSON.parse(raw),
      s = value?.source_fields;
    const moment =
      value && value.as_of !== undefined
        ? {
            as_of:
              typeof value.as_of === "string" && value.as_of.length <= 128
                ? value.as_of
                : "Некорректный момент в ссылке",
          }
        : {};
    if (!s) return moment;
    if (
      !s ||
      !Array.isArray(s.columns) ||
      !Array.isArray(s.presence) ||
      s.columns.length > SOURCE_FIELD_LIMITS.columns ||
      s.presence.length > SOURCE_FIELD_LIMITS.presence ||
      ![...s.columns, ...s.presence].every(
        (x) => typeof x === "string" && x.length > 0 && x.length <= 400,
      ) ||
      s.query?.version !== 1 ||
      !Array.isArray(s.query.filters) ||
      s.query.filters.length > SOURCE_FIELD_LIMITS.filters ||
      !Array.isArray(s.query.sort) ||
      s.query.sort.length > SOURCE_FIELD_LIMITS.sort
    )
      return {};
    for (const f of s.query.filters) {
      if (typeof f?.field !== "string" || f.field.length > 400) return {};
      if (f.op === "contains") {
        if (typeof f.value !== "string" || f.value.length > 500) return {};
      } else if (f.op === "in") {
        if (
          !Array.isArray(f.values) ||
          f.values.length > 100 ||
          f.values.some(
            (v: unknown) =>
              v !== null && !["string", "number", "boolean"].includes(typeof v),
          )
        )
          return {};
      } else if (f.op === "gt" || f.op === "lt") {
        if (
          !Array.isArray(f.values) ||
          f.values.length !== 1 ||
          typeof f.values[0] !== "number" ||
          !Number.isFinite(f.values[0])
        )
          return {};
      } else if (f.op === "range") {
        if (
          [f.from, f.to].some(
            (v) => v !== undefined && !["string", "number"].includes(typeof v),
          )
        )
          return {};
      } else return {};
    }
    if (
      s.query.sort.some(
        (x: { field?: unknown; direction?: unknown }) =>
          typeof x?.field !== "string" ||
          typeof x.direction !== "string" ||
          !["asc", "desc"].includes(x.direction),
      )
    )
      return {};
    return {
      source_fields: s,
      ...moment,
    };
  } catch {
    return {};
  }
}
export function sourceFieldPatches(fields: SourceFieldDefinition[]) {
  return fields.map((field) => {
    if (!field.name.trim() || [...field.name.trim()].length > 200)
      throw Error("Название поля: от 1 до 200 знаков");
    if (field.purpose !== "attribute" && field.type !== "number")
      throw Error("Измерения и уставки должны иметь числовой тип");
    return {
      key: field.key,
      name: field.name.trim(),
      type: field.type,
      purpose: field.purpose,
      column_enabled: field.column_enabled,
      filter_enabled: field.filter_enabled,
      sort_enabled: field.sort_enabled,
    };
  });
}
export function extendOperatingSourceQuery(
  query: import("../api/operatingReports.ts").OperatingQuery | null,
  selection: SourceFieldSelection,
  asOf: string,
  fields: SourceFieldDefinition[],
  ready: boolean,
) {
  if (!query || query.mode === "period") return query;
  if (asOf && !validSourceInstant(asOf))
    throw Error("Момент значений: укажите RFC3339 с часовым поясом");
  const snapshot = asOf ? { ...query, as_of: asOf } : query;
  if (!hasSourceSelection(selection)) return snapshot;
  if (!ready) return null;
  const errors = sourceSelectionErrors(selection, fields);
  if (errors.length) throw Error(errors.join(" "));

  return { ...snapshot, source_fields: selection };
}
