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
