import type { DeviationPair } from "../api/deviations";
import { channels } from "./telemetry";

const channelName = (key: string) =>
  channels.find((channel) => channel.key === key)?.label ?? key;
const side = (pair: DeviationPair) =>
  pair.direction === "above" ? "выше уставки" : "ниже уставки";

function baseLabel(pair: DeviationPair): string {
  const unit = pair.unit ? `, ${pair.unit}` : "";
  return `${channelName(pair.measurement_channel)}${unit} · ${side(pair)}${pair.demo ? " · демо" : ""}`;
}

/** Подписи пар по-русски; ID пары добавляется только для различения одинаковых. */
export function deviationPairOptions(pairs: DeviationPair[]) {
  const labels = pairs.map(baseLabel);
  return pairs.map((pair, index) => ({
    value: pair.pair_id,
    label:
      labels.indexOf(labels[index]) === labels.lastIndexOf(labels[index])
        ? labels[index]
        : `${labels[index]} · ${pair.pair_id}`,
  }));
}

function age(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600} ч`;
  if (seconds % 60 === 0) return `${seconds / 60} мин`;
  return `${seconds} с`;
}

/** Правило расчёта выбранной пары, включая технические коды для сверки. */
export function deviationPairHint(pair: DeviationPair): string {
  const parts = [`Отклонение: значение ${side(pair)} ${pair.setpoint_channel}.`];
  if (pair.running_field)
    parts.push(
      `Только работающие установки: ${channelName(pair.running_field)} больше ${pair.running_threshold}.`,
    );
  if (pair.max_age_seconds)
    parts.push(`Замер не старше ${age(pair.max_age_seconds)} на момент среза.`);
  return parts.join(" ");
}
