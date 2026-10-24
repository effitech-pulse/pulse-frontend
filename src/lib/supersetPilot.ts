interface PilotSession {
  mode: string;
  principal: {account_id: number | null; authenticated: boolean; role: string} | null;
  canOperate: boolean;
  privateBlocked: boolean;
}
type PilotFrame = {contentWindow: {location: {assign: (url: string) => void}} | null} | null;
export function canUseSupersetPilot(session: PilotSession): boolean {
  return session.mode === 'local' && !session.privateBlocked && session.canOperate &&
    session.principal?.authenticated === true && session.principal.account_id != null &&
    Number.isSafeInteger(session.principal.account_id) && session.principal.account_id > 0 &&
    ['admin', 'technologist'].includes(session.principal.role);
}

// Location.assign preserves the vendor document's normal beforeunload guard.
export function navigateSupersetFrame(frame: PilotFrame, url: string): boolean {
  if (!frame?.contentWindow || !url.startsWith('/bi/') || url.includes('..') || url.startsWith('/bi/login')) return false;
  frame.contentWindow.location.assign(url);
  return true;
}

export function prepareSupersetTheme(storage: Pick<Storage, 'setItem'>, dark: boolean): boolean {
  try {
    storage.setItem('superset-theme-mode', dark ? 'dark' : 'default');
    return true;
  } catch { return false; }
}
export function matchesSupersetSession(value: unknown, principal: {account_id: number | null; role: string} | null): boolean {
  if (!value || typeof value !== 'object' || !principal) return false;
  const session = value as Record<string, unknown>;
  return session.allowed === true && session.account_id === principal.account_id && session.role === principal.role;
}

// Superset 6.1 full-UI documents expose #app[data-bootstrap]. Plain gateway
// errors also trigger iframe onLoad, but cannot be treated as a mounted app.
export function isSupersetBootDocument(contentType: string, bootstrap: string | null): boolean {
  if (contentType !== 'text/html' || !bootstrap) return false;
  try {
    const value: unknown = JSON.parse(bootstrap);
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  } catch { return false; }
}

export interface SupersetPrepMetadata {
  snapshot_id: string;
  start: string | null;
  end: string | null;
  as_of_date: string | null;
  catalog_wells: number | null;
  telemetry_wells: number | null;
}
export type SupersetContext = {kind: 'legacy'} | {kind: 'invalid'} | {kind: 'prep'; metadata: SupersetPrepMetadata};
const metadataKeys = ['data_mode', 'snapshot_id', 'start', 'end', 'as_of_date', 'origin', 'aggregation', 'catalog_wells', 'telemetry_wells'];
function isCalendarDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
function isUtcDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?(?:Z|\+00:00)$/.test(value) && isCalendarDate(value.slice(0, 10));
}
function isScopedCount(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 100);
}
// Identity is checked separately before consuming any of this private metadata.
export function parseSupersetContext(value: unknown): SupersetContext {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {kind: 'invalid'};
  const data = value as Record<string, unknown>;
  if (!metadataKeys.some(key => Object.hasOwn(data, key))) return {kind: 'legacy'};
  if (!metadataKeys.every(key => Object.hasOwn(data, key)) ||
      data.data_mode !== 'prep_test' || data.origin !== 'prep_telemetry_emulator' || data.aggregation !== 'sampled_hourly' ||
      typeof data.snapshot_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.snapshot_id) ||
      (data.start !== null && !isUtcDay(data.start)) || (data.end !== null && !isUtcDay(data.end)) ||
      (data.as_of_date !== null && !isCalendarDate(data.as_of_date)) ||
      !isScopedCount(data.catalog_wells) || !isScopedCount(data.telemetry_wells)) return {kind: 'invalid'};
  if (typeof data.start === 'string' && typeof data.end === 'string' && Date.parse(data.end) - Date.parse(data.start) !== 7 * 86400000) return {kind: 'invalid'};
  if (typeof data.catalog_wells === 'number' && typeof data.telemetry_wells === 'number' && data.telemetry_wells > data.catalog_wells) return {kind: 'invalid'};
  return {kind: 'prep', metadata: {
    snapshot_id: data.snapshot_id, start: data.start as string | null, end: data.end as string | null,
    as_of_date: data.as_of_date as string | null, catalog_wells: data.catalog_wells, telemetry_wells: data.telemetry_wells,
  }};
}
function displayDate(value: string): string {
  return `${value.slice(8, 10)}.${value.slice(5, 7)}.${value.slice(0, 4)}`;
}
export function supersetContextLabels(metadata: SupersetPrepMetadata): string[] {
  return [
    metadata.start !== null && metadata.end !== null ? `Период: [${displayDate(metadata.start)}, ${displayDate(metadata.end)}) UTC` : 'Период недоступен',
    metadata.catalog_wells === 0 ? 'В наборе нет доступных вам скважин' :
      metadata.catalog_wells !== null && metadata.telemetry_wells !== null ? `Телеметрия: ${metadata.telemetry_wells} из ${metadata.catalog_wells} доступных скважин` : 'Покрытие недоступно',
    metadata.as_of_date !== null ? `Журнал по ${displayDate(metadata.as_of_date)}` : 'Дата журнала недоступна',
  ];
}
