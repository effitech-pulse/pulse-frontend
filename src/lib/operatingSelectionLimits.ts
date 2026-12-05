/** Shared-link and controls limits agree with the WO-R1 source-field request. */
export const OPERATING_SELECTION_MAX_CHARS = 50000;
export const SOURCE_FIELD_LIMITS = {
  columns: 50,
  presence: 20,
  filters: 50,
  sort: 10,
} as const;
export function operatingSelectionJSON(value: unknown) {
  const raw = JSON.stringify(value);
  if (raw.length > OPERATING_SELECTION_MAX_CHARS)
    throw Error(
      "Параметры выборки слишком длинные для ссылки. Сократите число условий или значений.",
    );
  return raw;
}
