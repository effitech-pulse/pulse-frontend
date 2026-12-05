import { operatingTimeKey } from "./operatingReports.ts";
function nanoseconds(value: string) {
  const match = /\.(\d{1,9})(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return operatingTimeKey(value) * 1000n;
  const whole = value.slice(0, match.index) + match[2];
  return operatingTimeKey(whole) * 1000n + BigInt(match[1].padEnd(9, "0"));
}
export function observationRangeError(
  from: string,
  to: string,
  bounds: { graph_from: string; graph_to: string },
): string {
  try {
    const a = nanoseconds(from),
      b = nanoseconds(to);
    if (a < nanoseconds(bounds.graph_from) || b > nanoseconds(bounds.graph_to))
      return "Выберите интервал внутри открытого архива";
    if (b <= a) return "Конец должен быть позже начала";
    if (b - a > 7776000000000000n) return "Интервал не более 90 суток";
    return "";
  } catch {
    return "Укажите обе границы RFC3339 с часовым поясом";
  }
}
/** Rendering uses the requested archive bounds, even if it contains one sample. */
export function observationZoom(
  from: string,
  to: string,
  bounds: { graph_from: string; graph_to: string },
): [number, number] | null {
  if (observationRangeError(from, to, bounds)) return null;
  const start = Date.parse(bounds.graph_from),
    duration = Date.parse(bounds.graph_to) - start;
  if (duration <= 0) return null;
  return [
    (Date.parse(from) - start) / duration,
    (Date.parse(to) - start) / duration,
  ];
}
export function observationView(
  context: {
    well_id: string;
    source_id: string;
    measurement_channel: string;
    graph_from: string;
    graph_to: string;
  },
  observation?: {
    well_id: string;
    source_id: string;
    channels: string[];
    from: string;
    to: string;
  } | null,
) {
  return observation
    ? {
        well_id: observation.well_id,
        source_id: observation.source_id,
        channels: observation.channels,
        graph_from: observation.from,
        graph_to: observation.to,
      }
    : {
        well_id: context.well_id,
        source_id: context.source_id,
        channels: [context.measurement_channel],
        graph_from: context.graph_from,
        graph_to: context.graph_to,
      };
}
