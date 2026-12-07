import { operatingTimeKey } from "./operatingReports.ts";
export function telemetryTimeKey(value: string) {
  const match = /\.(\d{1,9})(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return operatingTimeKey(value) * 1000n;
  const whole = value.slice(0, match.index) + match[2];
  return operatingTimeKey(whole) * 1000n + BigInt(match[1].padEnd(9, "0"));
}
