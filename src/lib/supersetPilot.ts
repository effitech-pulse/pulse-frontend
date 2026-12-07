interface PilotSession {
  mode: string;
  principal: {account_id: number | null; authenticated: boolean; role: string; mechanism?: string; access_model?: string} | null;
  can: (...keys: 'analytics.read'[]) => boolean;
  privateBlocked: boolean;
}

export function canUseSupersetPilot(session: PilotSession): boolean {
  const principal = session.principal;
  if (session.mode !== 'local' || session.privateBlocked || !session.can('analytics.read') ||
      principal?.authenticated !== true || principal.mechanism !== 'session' || principal.account_id == null ||
      !Number.isSafeInteger(principal.account_id) || principal.account_id <= 0) return false;
  if (principal.access_model === 'rbac_v1') return typeof principal.role === 'string' && principal.role.length > 0;
  if (principal.access_model === undefined || principal.access_model === 'legacy') {
    return ['admin', 'technologist'].includes(principal.role);
  }
  return false;
}

// Native system mode reacts to the iframe element’s live color-scheme.
export function prepareSupersetTheme(storage: Pick<Storage, 'setItem'>): boolean {
  try {
    storage.setItem('superset-theme-mode', 'system');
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
export type SupersetContext = {kind: 'legacy'} | {kind: 'invalid'} | {kind: 'prep' | 'dev'; metadata: SupersetPrepMetadata};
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
  const dev = data.data_mode === 'dev_test' && data.origin === 'dev_seed_v2';
  const prep = data.data_mode === 'prep_test' && data.origin === 'prep_telemetry_emulator';
  if (!metadataKeys.every(key => Object.hasOwn(data, key)) ||
      (!prep && !dev) || data.aggregation !== 'sampled_hourly' ||
      typeof data.snapshot_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.snapshot_id) ||
      (data.start !== null && !isUtcDay(data.start)) || (data.end !== null && !isUtcDay(data.end)) ||
      (data.as_of_date !== null && !isCalendarDate(data.as_of_date)) ||
      !isScopedCount(data.catalog_wells) || !isScopedCount(data.telemetry_wells)) return {kind: 'invalid'};
  if (typeof data.start === 'string' && typeof data.end === 'string' && Date.parse(data.end) - Date.parse(data.start) !== 7 * 86400000) return {kind: 'invalid'};
  if (typeof data.catalog_wells === 'number' && typeof data.telemetry_wells === 'number' && data.telemetry_wells > data.catalog_wells) return {kind: 'invalid'};
  if (dev && (!isUtcDay(data.start) || !isUtcDay(data.end) || !isCalendarDate(data.as_of_date) ||
      data.as_of_date !== data.end.slice(0, 10) || data.catalog_wells === null || data.telemetry_wells === null)) return {kind: 'invalid'};
  return {kind: dev ? 'dev' : 'prep', metadata: {
    snapshot_id: data.snapshot_id, start: data.start as string | null, end: data.end as string | null,
    as_of_date: data.as_of_date as string | null, catalog_wells: data.catalog_wells, telemetry_wells: data.telemetry_wells,
  }};
}
