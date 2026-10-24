import { Alert, Button, Modal, Result, Spin } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { canUseSupersetPilot, isSupersetBootDocument, matchesSupersetSession, navigateSupersetFrame, prepareSupersetTheme } from '@/lib/supersetPilot';

const DASHBOARDS = '/bi/dashboard/list/';

export function SupersetPilotPage() {
  const auth = useAuth();
  if (!canUseSupersetPilot(auth)) {
    return <Result status="403" title="Аналитика недоступна для текущего сеанса" subTitle="Войдите в Pulse с учётной записью технолога или администратора." />;
  }
  return <SupersetWorkspace key={auth.privateEpoch} />;
}

function SupersetWorkspace() {
  const { principal, capturePrivate, denyPrivate, refreshSession } = useAuth();
  const { dark } = useTheme();
  const frame = useRef<HTMLIFrameElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'checking' | 'loading' | 'ready' | 'error'>('checking');
  const [mounted, setMounted] = useState(false);
  const [appliedDark, setAppliedDark] = useState(dark);
  const bootTheme = useRef(dark);
  const theme = useRef(dark);
  theme.current = dark;
  const blocker = useBlocker(mounted);

  useEffect(() => {
    const ticket = capturePrivate();
    const controller = new AbortController();
    let alive = true;
    let checking = false;
    let initialized = false;
    setStatus('checking');
    setMounted(false);
    async function check() {
      if (checking || !alive) return;
      checking = true;
      try {
        const response = await fetch('/bi/pulse-session', {
          credentials: 'same-origin', cache: 'no-store', redirect: 'error',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        });
        if (!alive || !ticket.current()) return;
        if (response.status === 401 || response.status === 403) {
          // Vendor requests bypass the Pulse axios interceptor. Remove private
          // content immediately, then revalidate the actual Pulse session.
          setMounted(false);
          denyPrivate();
          void refreshSession();
          return;
        }
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Unavailable');
        const session = await response.json();
        if (!alive || !ticket.current()) return;
        if (!matchesSupersetSession(session, principal)) {
          setMounted(false);
          denyPrivate();
          void refreshSession();
          return;
        }
        void refreshSession();
        if (!initialized) {
          if (!prepareSupersetTheme(localStorage, theme.current)) throw new Error('Storage unavailable');
          bootTheme.current = theme.current;
          setAppliedDark(theme.current);
          initialized = true;
          setStatus('loading');
          setMounted(true);
        }
      } catch {
        if (alive && ticket.current() && !controller.signal.aborted) {
          setStatus('error');
          // A failed permission probe cannot leave stale private data visible.
          setMounted(false);
        }
      } finally { checking = false; }
    }
    void check();
    const interval = window.setInterval(() => { void check(); }, 15000);
    const focus = () => { void check(); };
    window.addEventListener('focus', focus);
    return () => {
      alive = false;
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', focus);
    };
  }, [attempt]);

  useEffect(() => {
    if (status !== 'loading') return;
    const timeout = window.setTimeout(() => { setMounted(false); setStatus('error'); }, 30000);
    return () => window.clearTimeout(timeout);
  }, [status]);

  function loaded() {
    try {
      const path = frame.current?.contentWindow?.location.pathname;
      if (!path?.startsWith('/bi/') || path.startsWith('/bi/login')) {
        setMounted(false);
        denyPrivate();
        void refreshSession();
        return;
      }
      const document = frame.current?.contentDocument;
      const bootstrap = document?.querySelector('#app[data-bootstrap]')?.getAttribute('data-bootstrap') ?? null;
      if (!document || !isSupersetBootDocument(document.contentType, bootstrap)) {
        setMounted(false);
        setStatus('error');
        return;
      }
      setAppliedDark(bootTheme.current);
      setStatus('ready');
    } catch { setMounted(false); setStatus('error'); }
  }

  function applyTheme() {
    if (!prepareSupersetTheme(localStorage, dark)) return;
    const path = frame.current?.contentWindow?.location;
    if (!path) return;
    bootTheme.current = dark;
    // Explicit document navigation: Superset may cancel through beforeunload.
    navigateSupersetFrame(frame.current, path.pathname + path.search + path.hash);
  }

  return <section className="superset-pilot" aria-label="Аналитика">
    <div className="superset-pilot-toolbar">
      <h1>Аналитика</h1>
      <div className="superset-pilot-actions" aria-label="Действия аналитики">
        <Button disabled={status !== 'ready'} onClick={() => navigateSupersetFrame(frame.current, DASHBOARDS)}>Дашборды</Button>
        <Button disabled={status !== 'ready'} onClick={() => navigateSupersetFrame(frame.current, '/bi/chart/add')}>Создать график</Button>
        <Button type="primary" disabled={status !== 'ready'} onClick={() => navigateSupersetFrame(frame.current, '/bi/dashboard/new/')}>Создать дашборд</Button>
      </div>
    </div>
    {mounted && dark !== appliedDark ? <Alert className="superset-pilot-notice" type="info" showIcon
      message="Тема применится после сохранения или отмены правок"
      action={<Button onClick={applyTheme}>Обновить после сохранения</Button>} /> : null}
    <div className="superset-pilot-mobile-hint">Для редактирования графиков удобнее широкий экран.</div>
    <div className="superset-pilot-body">
      {status === 'checking' || status === 'loading' ? <div className="superset-pilot-loading" role="status" aria-live="polite"><Spin /><span>Открываем аналитику…</span></div> : null}
      {status === 'error' ? <Alert className="superset-pilot-notice" type="error" showIcon message="Не удалось открыть аналитику"
        description="Проверьте подключение и повторите попытку."
        action={<Button onClick={() => setAttempt(value => value + 1)}>Повторить</Button>} /> : null}
      {mounted ? <iframe ref={frame} title="Аналитика — Superset" src={DASHBOARDS} onLoad={loaded}
        onError={() => { setMounted(false); setStatus('error'); }}
        sandbox="allow-same-origin allow-scripts allow-forms allow-modals allow-downloads"
        className="superset-pilot-frame" style={{visibility: status === 'ready' ? 'visible' : 'hidden'}} /> : null}
    </div>
    <Modal open={blocker.state === 'blocked'} title="Покинуть аналитику?" okText="Покинуть" cancelText="Остаться"
      onOk={() => { if (blocker.state === 'blocked') blocker.proceed(); }}
      onCancel={() => { if (blocker.state === 'blocked') blocker.reset(); }}>
      Сохраните или отмените правки в редакторе перед выходом. Несохранённые изменения могут быть потеряны.
    </Modal>
  </section>;
}
