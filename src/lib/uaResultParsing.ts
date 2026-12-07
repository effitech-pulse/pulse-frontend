import { uaID, uaOpaque } from "./uaLinks.ts";
import type { UAResult, UALink, UAWell, UAEmployee } from "../api/ua";
const invalid = (): never => {
  throw new Error("ua_invalid_response");
};
function obj(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : invalid();
}
function str(v: unknown, max = 2000): string {
  return typeof v === "string" &&
    [...v].length <= max &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v)
    ? v
    : invalid();
}
function bool(v: unknown): boolean {
  return typeof v === "boolean" ? v : invalid();
}
function nullable<T>(v: unknown, parse: (v: unknown) => T): T | null {
  return v === null ? null : parse(v);
}
function one<T extends string>(v: unknown, values: readonly T[]): T {
  return typeof v === "string" && values.includes(v as T)
    ? (v as T)
    : invalid();
}
function time(v: unknown): string {
  return typeof v === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(v) &&
    Number.isFinite(Date.parse(v))
    ? v
    : invalid();
}
function employee(v: unknown): UAEmployee {
  const o = obj(v);
  return {
    account_id: uaID(o.account_id),
    display_name: str(o.display_name, 256),
    active: bool(o.active),
  };
}
function well(v: unknown): UAWell {
  const o = obj(v);
  return {
    well_id: uaID(o.well_id),
    number: nullable(o.number, (x) => str(x, 256)),
  };
}
export function parseUAResult(v: unknown): UAResult {
  const o = obj(v);
  return {
    result_token: uaOpaque(o.result_token),
    kind: one(o.kind, [
      "manual_check",
      "check_review",
      "alert_review",
      "well_event",
      "file_check",
      "file_check_review",
      "passport_receipt",
      "work_event",
    ]),
    recorded_at: time(o.recorded_at),
    actor: employee(o.actor),
    well: nullable(o.well, well),
    exact_revision: nullable(o.exact_revision, uaID),
    outcome: one(o.outcome, ["committed", "no_op"]),
    label: str(o.label, 256),
    claimed_performer: nullable(o.claimed_performer, (x) => str(x, 256)),
    can_link: bool(o.can_link),
    open_token: uaOpaque(o.open_token),
  };
}
export function parseUALink(v: unknown): UALink {
  const o = obj(v),
    availability = one(o.availability, ["available", "unavailable", "voided"]);
  return {
    link_id: uaID(o.link_id),
    availability,
    result:
      availability === "unavailable" ? null : nullable(o.result, parseUAResult),
  };
}
