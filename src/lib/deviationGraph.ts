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
  const start = nanoseconds(bounds.graph_from),
    duration = nanoseconds(bounds.graph_to) - start;
  if (duration <= 0n) return null;
  return [
    Number(nanoseconds(from) - start) / Number(duration),
    Number(nanoseconds(to) - start) / Number(duration),
  ];
}
export function observationView(
  context: {
    well_id: string;
    source_id: string;
    measurement_channel?: string;
    channels?: string[];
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
        channels: context.channels ?? (context.measurement_channel ? [context.measurement_channel] : []),
        graph_from: context.graph_from,
        graph_to: context.graph_to,
      };
}

/** Insert uses PostgreSQL microseconds; historical snapshots still render unchanged. */
export function observationCreateError(from: string, to: string): string {
  return [from,to].some(v => /\.\d{7,9}(?:Z|[+-]\d{2}:\d{2})$/.test(v) && nanoseconds(v) % 1000n !== 0n)
    ? "Для сохранения укажите границы с точностью до микросекунд (6 дробных знаков)" : "";
}
export function observationSelection(value: [number, number], bounds: {graph_from: string; graph_to: string}): [string,string] {
  const start=nanoseconds(bounds.graph_from), duration=nanoseconds(bounds.graph_to)-start;
  const at=(fraction: number) => {
    if(fraction===0)return bounds.graph_from;
    if(fraction===1)return bounds.graph_to;
    const ns=start+BigInt(Math.round(Number(duration)*fraction/1000))*1000n;
    const ms=ns/1000000n;
    return new Date(Number(ms)).toISOString().replace(/\.\d{3}Z$/, '.'+(ns%1000000000n).toString().padStart(9,'0').slice(0,6)+'Z');
  };
  return [at(value[0]),at(value[1])];
}
export function withinObservation(timestamp: string, from: string, to: string): boolean {
  try {const t=nanoseconds(timestamp);return t>=nanoseconds(from)&&t<nanoseconds(to);} catch {return false;}
}
