import type { Source } from "../api/integrations";
import type { DeviationPair } from "../api/deviations";
export type PairDraft = Omit<
  DeviationPair,
  | "measurement_field_id"
  | "setpoint_field_id"
  | "unit"
  | "setpoint_unit"
  | "absolute_unit"
>;
export function buildDeviationPair(
  draft: PairDraft,
  source: Pick<Source, "id" | "mappings">,
): DeviationPair {
  const measurement = source.mappings.find(
      (m) => m.parameter === draft.measurement_channel && !m.is_set,
    ),
    setpoint = source.mappings.find(
      (m) => m.parameter === draft.setpoint_channel && m.is_set,
    ),
    running = source.mappings.find(
      (m) => m.parameter === draft.running_field && !m.is_set,
    );
  if (
    source.id !== draft.source_id ||
    !measurement ||
    !setpoint ||
    !running ||
    measurement.unit !== setpoint.unit ||
    !draft.pair_id.trim() ||
    !draft.mapping_version.trim() ||
    !Number.isFinite(draft.max_age_seconds) ||
    draft.max_age_seconds <= 0 ||
    draft.max_age_seconds > 86400 ||
    !Number.isInteger(draft.max_age_seconds) ||
    !Number.isFinite(draft.running_threshold)
  )
    throw Error(
      "Выберите совместимые измерение и уставку, канал состояния и версию связи",
    );
  return {
    ...draft,
    measurement_field_id: source.id + ":" + measurement.parameter,
    setpoint_field_id: source.id + ":" + setpoint.parameter,
    unit: measurement.unit,
    setpoint_unit: setpoint.unit,
    absolute_unit: measurement.unit === "%" ? "п.п." : measurement.unit,
  };
}
