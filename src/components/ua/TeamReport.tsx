import { useEffect, useRef, useState } from 'react';
import type { InputRef } from 'antd';
import { Alert, Button, Input, Spin } from 'antd';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { useUA } from '../../hooks/useUA';
import { uaError, type UAError } from '../../lib/uaController';
import { teamReportApi } from '../../api/teamReport';
import { PulseTable, type PulseColumn } from '../common/PulseTable';
import { UATaskEmployeeFilter } from './UATaskFilters';
import { UAReadRetry } from './UAReadRetry';
import { taskSubmissionLink, REVIEW_LABELS } from '../../lib/taskReviews';
import { uaTaskLink } from '../../lib/uaLinks';
import { TEAM_METRIC_LABELS, teamEmployeeMetric, teamCountLabel, reportPeriodError, teamMetricUnavailableReason, type TeamPeriodError, reportSelection, reportWindow, shiftReportDate, type TeamSelection, type TeamReport as Report, type TeamEmployee, type TeamMetric, type TeamDetails, type TeamDetail } from '../../lib/teamReport';
import './teamReport.css';
const actions: Record<string, string> = { create: 'Создано', start: 'Начато', complete: 'Завершено', cancel: 'Отменено', reopen: 'Переоткрыто', reassign: 'Переназначено', edit: 'Изменено', link: 'Результат связан', unlink: 'Связь удалена', source_update: 'Основание обновлено' };
const conclusions: Record<string, string> = { confirmed: 'Отклонение подтверждено', not_confirmed: 'Отклонение не подтверждено', inconclusive: 'Недостаточно данных' };
const dateLabel = (date: string) => date.slice(8, 10) + '.' + date.slice(5, 7) + '.' + date.slice(0, 4);
const timeLabel = (at: string) => new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(at));
const requestError = (error: unknown): UAError => { const problem = uaError(error); return problem.status === 409 ? { ...problem, message: 'Данные отчёта изменились. Обновите сводку и откройте показатель снова.' } : problem; };
function ReportEvent({ event, sources, stateAt }: {
    event: TeamDetail;
    sources: Report['sources'];
    stateAt?: string;
}) {
    const source = sources.find(s => s.id === event.source_id);
    return <article className="team-report-event">
  <p className="ua-meta">{stateAt ? `Состояние на ${dateLabel(stateAt)}, 00:00 МСК` : <time dateTime={event.occurred_at}>{timeLabel(event.occurred_at)} МСК</time>} · {event.review ? 'Приёмка результата' : source?.label ?? 'Источник недоступен'}{source?.synthetic ? ' · тестовые данные' : ''}</p>
  <h4>{event.review ? REVIEW_LABELS[event.review.state] : actions[event.action] ?? event.action}</h4>
  {event.task_id ? <Link to={event.review ? taskSubmissionLink(event.task_id, event.review.submission_id) : uaTaskLink(event.task_id)}>{event.title || `Поручение № ${event.task_id}`}</Link> : <p>{event.title || event.object_id}</p>}
  {event.review && <>
   <p>{event.review.attempt_number === null ? 'Номер попытки не известен' : `Попытка ${event.review.attempt_number}`}</p>
   <p className="ua-meta">Сдано {timeLabel(event.review.submitted_at)} МСК · {event.review.submitted_by?.display_name ?? 'Сведения недоступны'}</p>
   {event.review.resolution && <p className="ua-meta">Решение {timeLabel(event.review.resolution.recorded_at)} МСК · {event.review.resolution.actor?.display_name ?? 'Сведения недоступны'}</p>}
   {event.review.links.map(link => <p key={link.link_id}>{link.availability === 'available' ? link.result?.label ?? 'Связанный результат' : 'Связанный результат недоступен'}</p>)}
  </>}
  <p className="ua-meta">Автор — {event.actor?.display_name ?? 'Сведения недоступны'}{event.assignee ? ` · Исполнитель — ${event.assignee.display_name}` : ''}</p>
  {event.due_date && <p>Срок — {dateLabel(event.due_date)}</p>}
  {event.completion && <p className="ua-meta">{event.completion.kind === 'result' ? 'Завершено со связанным результатом' : 'Заключение исполнителя'}</p>}
  {event.completion?.conclusion && <p>{conclusions[event.completion.conclusion]}</p>}
  {event.completion?.note && <p className="ua-plain">{event.completion.note}</p>}
  {event.reason && <p className="ua-plain">Причина — {event.reason}</p>}
 </article>;
}
export function TeamReport() {
    const ua = useUA(), auth = useAuth(), location = useLocation(), navigate = useNavigate();
    const selection = reportSelection(new URLSearchParams(location.search));
    const [draft, setDraft] = useState<TeamSelection>(selection);
    const [report, setReport] = useState<Report>(), [error, setError] = useState<UAError>(), [loading, setLoading] = useState(false), [revision, setRevision] = useState(0), [reportKey, setReportKey] = useState('');
    const [selected, setSelected] = useState<{
        employee: string;
        metric: TeamMetric;
    }>();
    const [detail, setDetail] = useState<TeamDetails>(), [detailError, setDetailError] = useState<UAError>(), [detailLoading, setDetailLoading] = useState(false), [cursor, setCursor] = useState<string>(), [detailRevision, setDetailRevision] = useState(0);
    const [validation, setValidation] = useState<TeamPeriodError>();
    const fromInput=useRef<InputRef>(null),throughInput=useRef<InputRef>(null);
    const sequence = useRef(0), detailSequence = useRef(0), heading = useRef<HTMLHeadingElement>(null), metricTrigger = useRef<HTMLButtonElement | null>(null);
    const authRef = useRef(auth);
    authRef.current = auth;
    const summaryKey = [selection.from, selection.through, selection.employee_id ?? '', auth.privateEpoch, ua.capabilities?.generation ?? ''].join(':');
    const currentKey = useRef(summaryKey);
    currentKey.current = summaryKey;
    const shown = report && reportKey === summaryKey && report.window.from === selection.from && report.window.to === shiftReportDate(selection.through, 1) ? report : undefined;
    const enabled = ua.capabilities?.manager_work.enabled && !auth.privateBlocked;
    const resetDetail = () => { detailSequence.current++; setSelected(undefined); setDetail(undefined); setDetailError(undefined); setCursor(undefined); setDetailLoading(false); };
    const refresh = () => { resetDetail(); setReport(undefined); setError(undefined); setRevision(n => n + 1); };
    useEffect(() => { const changed = () => setRevision(n => n + 1); window.addEventListener('pulse-task-review-changed', changed); return () => window.removeEventListener('pulse-task-review-changed', changed); }, []);
    useEffect(() => { setDraft(selection); setValidation(undefined); }, [selection.from, selection.through, selection.employee_id]);
    useEffect(() => {
        const request = ++sequence.current, abort = new AbortController(), ticket = authRef.current.capturePrivate();
        setReport(undefined);
        setError(undefined);
        resetDetail();
        const current = () => request === sequence.current && !abort.signal.aborted && ticket.current();
        if (!enabled) {
            setLoading(false);
            return;
        }
        setLoading(true);
        void (async () => {
            try {
                if (!ua.controller.canRead('tasks'))
                    throw { response: { status: 429 } };
                if (!await ua.controller.verifySession()) {
                    if (current())
                        throw { response: { status: 401 } };
                    return;
                }
                const query = { ...reportWindow(selection.from, selection.through), employee_id: selection.employee_id };
                const next = await teamReportApi.summary(query, abort.signal);
                if (current()) {
                    setReport(next);
                    setReportKey(summaryKey);
                }
            }
            catch (cause) {
                if (current()) {
                    const problem = requestError(cause);
                    ua.controller.recordReadError('tasks', problem, ticket);
                    setError(problem);
                }
            }
            finally {
                if (current())
                    setLoading(false);
            }
        })();
        return () => { abort.abort(); };
    }, [summaryKey, revision, enabled, ua.controller]);
    useEffect(() => { if (detail && !cursor)
        heading.current?.focus(); }, [detail, cursor]);
    const detailKey = [summaryKey, shown?.view_id ?? '', selected?.employee ?? '', selected?.metric ?? ''].join(':');
    useEffect(() => {
        const request = ++detailSequence.current, abort = new AbortController(), ticket = authRef.current.capturePrivate(), key = currentKey.current;
        if (!selected || !shown || !enabled) {
            setDetail(undefined);
            setDetailLoading(false);
            return;
        }
        const current = () => request === detailSequence.current && !abort.signal.aborted && ticket.current() && key === currentKey.current;
        setDetailError(undefined);
        setDetailLoading(true);
        if (!cursor)
            setDetail(undefined);
        void (async () => {
            try {
                if (!ua.controller.canRead('tasks'))
                    throw { response: { status: 429 } };
                if (!await ua.controller.verifySession()) {
                    if (current())
                        throw { response: { status: 401 } };
                    return;
                }
                const next = await teamReportApi.details({ ...reportWindow(selection.from, selection.through), employee_id: selected.employee, metric: selected.metric, expected_view_id: shown.view_id, cursor }, abort.signal);
                if (current())
                    setDetail(previous => cursor && previous ? { ...next, items: [...previous.items, ...next.items.filter(item => !previous.items.some(old => old.id === item.id))] } : next);
            }
            catch (cause) {
                if (current()) {
                    const problem = requestError(cause);
                    ua.controller.recordReadError('tasks', problem, ticket);
                    setDetailError(problem);
                    if ([401, 403, 404, 409].includes(problem.status)) {
                        setDetail(undefined);
                        setReport(undefined);
                        setError(problem);
                    }
                }
            }
            finally {
                if (current())
                    setDetailLoading(false);
            }
        })();
        return () => abort.abort();
    }, [detailKey, cursor, detailRevision, enabled, ua.controller]);
    function submit(event: React.FormEvent) {
        event.preventDefault();
        const issue=reportPeriodError(draft.from,draft.through,reportSelection(new URLSearchParams()).through);
        if(issue){
            setValidation(issue);
            (issue.field==='from'?fromInput:throughInput).current?.focus();
            return;
        }
        const query=reportWindow(draft.from,draft.through);
        const search=new URLSearchParams(location.search);
        search.set('view','report');
        search.set('report_from',query.from);
        search.set('report_to',draft.through);
        if(draft.employee_id)search.set('report_employee',draft.employee_id);else search.delete('report_employee');
        search.delete('task');
        setValidation(undefined);
        resetDetail();
        setReport(undefined);
        navigate({pathname:'/work/team',search:'?'+search});
        setRevision(value=>value+1);
    }
    function openMetric(employee: TeamEmployee, metric: TeamMetric, trigger: HTMLButtonElement) {
        metricTrigger.current = trigger;
        setDetail(undefined);
        setDetailError(undefined);
        setCursor(undefined);
        setSelected({ employee: employee.employee.account_id, metric });
        setDetailRevision(n => n + 1);
        requestAnimationFrame(() => heading.current?.focus());
    }
    function metricCell(row: TeamEmployee, metric: TeamMetric, suffix = '') {
        const value = teamEmployeeMetric(row, metric);
        return value.value === null ? <span role="img" aria-label={teamMetricUnavailableReason(value.reason)} title={teamMetricUnavailableReason(value.reason)}>—</span> : <button type="button" className="team-report-number" aria-label={`${TEAM_METRIC_LABELS[metric]} · ${row.employee.display_name} · ${value.value}${suffix}`} onClick={event => openMetric(row, metric, event.currentTarget)}>{value.value}{suffix}</button>;
    }
    const columns: PulseColumn<TeamEmployee>[] = [
        { key: 'employee', title: 'Сотрудник', width: 260, render: (_, row) => <>{row.employee.display_name}{!row.employee.active && <span className="ua-meta"> · неактивен</span>}</> },
        { key: 'opening_open', title: 'На начало', width: 140, render: (_, row) => metricCell(row, 'opening_open') },
        { key: 'assigned_tasks', title: 'Назначено', width: 140, render: (_, row) => metricCell(row, 'assigned_tasks') },
        { key: 'completed_tasks', title: 'Завершено', width: 168, render: (_, row) => <div className="team-report-completed">{metricCell(row, 'completed_tasks', ' ' + teamCountLabel(row.completed_tasks.value, ['поручение', 'поручения', 'поручений']))}{metricCell(row, 'completion_events', ' ' + teamCountLabel(row.completion_events.value, ['завершение', 'завершения', 'завершений']))}</div> },
        { key: 'closing_open', title: 'На конец', width: 140, render: (_, row) => metricCell(row, 'closing_open') },
        { key: 'closing_overdue', title: 'Просрочено', width: 164, render: (_, row) => metricCell(row, 'closing_overdue') },
        { key: 'actions', title: 'Действия', width: 172, render: (_, row) => metricCell(row, 'actions') },
    ];
    const qualityColumns: PulseColumn<TeamEmployee>[] = [
        { key: 'employee', title: 'Сотрудник', width: 220, render: (_, row) => <>{row.employee.display_name}{!row.employee.active && <span> · неактивен</span>}</> },
        { key: 'first_accepted', title: 'Принято с первого раза', width: 190, render: (_, row) => metricCell(row, 'first_accepted') },
        { key: 'first_returned', title: 'Возвращено впервые', width: 190, render: (_, row) => metricCell(row, 'first_returned') },
        { key: 'first_reviewed', title: 'Проверено впервые', width: 150, render: (_, row) => metricCell(row, 'first_reviewed') },
        { key: 'first_acceptance_percent', title: 'Доля первых принятий', width: 194, render: (_, row) => row.quality.first_acceptance_percent === null ? <span>{!row.quality.coverage.complete ? 'Доля недоступна' : row.quality.reason === 'no_reviewed_tasks' ? 'Нет проверенных поручений' : 'Доля недоступна'}</span> : <button type="button" className="team-report-number" aria-label={`Доля первых принятий · ${row.employee.display_name} · ${row.quality.first_acceptance_percent.replace('.', ',')}%`} onClick={event => openMetric(row, 'first_reviewed', event.currentTarget)}>{row.quality.first_acceptance_percent.replace('.', ',')}%</button> },
        { key: 'closing_pending_reviews', title: 'Ждали проверки на конец периода', width: 240, render: (_, row) => metricCell(row, 'closing_pending_reviews') },
    ];
    const selectedEmployee = shown?.employees.find(row => row.employee.account_id === selected?.employee);
    return <div className="team-report ua-stack" aria-busy={loading}>
  <form className="team-report-filters" onSubmit={submit}>
   <div><label htmlFor="team-report-from">С</label><Input type="date" id="team-report-from" ref={fromInput} aria-invalid={validation?.field==='from'} aria-describedby={validation?.field==='from'?'team-report-period-error':undefined} value={draft.from} onChange={event => setDraft(old => ({ ...old, from: event.target.value }))}/></div>
   <div><label htmlFor="team-report-through">По</label><Input type="date" id="team-report-through" ref={throughInput} aria-invalid={validation?.field==='through'} aria-describedby={validation?.field==='through'?'team-report-period-error':undefined} value={draft.through} onChange={event => setDraft(old => ({ ...old, through: event.target.value }))}/></div>
   <div><span className="team-report-label">Сотрудник</span><UATaskEmployeeFilter value={draft.employee_id} onChange={employee_id => setDraft(old => ({ ...old, employee_id }))}/></div>
   <Button type="primary" htmlType="submit" loading={loading}>Показать</Button>
  </form>
  {validation && <div id="team-report-period-error"><Alert type="warning" message={validation.message}/></div>}
  {loading && <div role="status"><Spin /> Загрузка отчёта</div>}
  {error && <Alert type="warning" message={error.message} action={<UAReadRetry scope="tasks" onRetry={refresh}>Обновить сводку</UAReadRetry>}/>}
  {shown && <>
   <p className="ua-meta">Период {dateLabel(shown.window.from)}–{dateLabel(shiftReportDate(shown.window.to, -1))} · Срез на {dateLabel(shown.window.to)}, 00:00 МСК</p>
   <p className="ua-meta">Источники — {shown.sources.map(s => s.label + (s.synthetic ? ' · тестовые данные' : '')).join(' · ')}</p>
   {(!shown.coverage.complete || shown.sources.some(s => !s.coverage.complete)) && <Alert type="info" message="История неполная" description="Недоступные показатели обозначены прочерком. В журнале показаны сохранённые события доступных источников."/>}
   <div className="ua-table" role="region" aria-label="Отчёт по сотрудникам · таблица с горизонтальной прокруткой"><PulseTable mode="static" rows={shown.employees} columns={columns} rowKey={row => row.employee.account_id} pagination={false} ariaLabel="Отчёт по сотрудникам" emptyText="Нет доступных сотрудников" scroll={{ x: 1184 }}/></div>
   {shown.employees.some(row=>row.actions.reason==='external_history_expired')&&<Alert type="info" message={teamMetricUnavailableReason('external_history_expired')}/>}
   <section className="team-report-quality ua-stack" aria-label="Приёмка результата">
    <h2>Приёмка результата</h2>
    <p>Первые решения за период · ожидавшие сдачи на конец периода</p>
    {shown.employees.filter(row => !row.quality.coverage.complete).map(row => <Alert key={row.employee.account_id} type="info" message="Неполное покрытие периода" description={<>{row.employee.display_name} · {row.quality.reason === 'review_verdict_unavailable' ? 'Приёмка результата недоступна на сервере.' : row.quality.coverage.reason === 'review_tracking_not_started' ? 'Период включает время до начала учёта приёмки.' : 'Сохранённая история приёмки неполная.'}{row.quality.tracking_started_at && ` Начало учёта — ${timeLabel(row.quality.tracking_started_at)} МСК.`} Известные счётчики отражают только сохранённые сдачи. Доля недоступна.</>}/>) }
    <div className="ua-table" role="region" aria-label="Приёмка результата · таблица с горизонтальной прокруткой"><PulseTable mode="static" rows={shown.employees} columns={qualityColumns} rowKey={row => row.employee.account_id} pagination={false} ariaLabel="Приёмка результата" emptyText="Нет доступных сотрудников" scroll={{ x: 1184 }}/></div>
    {shown.employees.map(row => <div key={row.employee.account_id} className="team-report-quality-other"><span>{row.employee.display_name} · Повторные и другие проверки</span>{metricCell(row, 'other_review_decisions')}</div>)}
    <p>Повторные проверки и проверки с неизвестной историей первой сдачи не входят в долю первых принятий. Снятая без решения первая сдача исключает поручение из этой доли. Ожидающие сдачи не входят в знаменатель.</p>
   </section>
   {selected && selectedEmployee && <section className="team-report-details ua-stack" aria-label="Расшифровка показателя">
    <div className="team-report-detail-heading"><h2 ref={heading} tabIndex={-1}>{TEAM_METRIC_LABELS[selected.metric]} · {selectedEmployee.employee.display_name}</h2><Button type="text" onClick={() => { resetDetail(); metricTrigger.current?.focus(); }}>Свернуть</Button></div>
    <p className="ua-meta">{dateLabel(shown.window.from)}–{dateLabel(shiftReportDate(shown.window.to, -1))} · {teamEmployeeMetric(selectedEmployee, selected.metric).value ?? 'Сведения неполные'}</p>
    {detailLoading && <div role="status"><Spin /> Загрузка хронологии</div>}
    {detailError && <Alert type="warning" message={detailError.message} action={<UAReadRetry scope="tasks" onRetry={() => setDetailRevision(n => n + 1)}>Повторить</UAReadRetry>}/>}
    {detail?.items.map(event => <ReportEvent key={event.id} event={event} sources={shown.sources} stateAt={selected.metric === 'opening_open' ? shown.window.from : ['closing_open', 'closing_overdue', 'closing_pending_reviews'].includes(selected.metric) ? shown.window.to : undefined}/>)}
    {detail && !detail.items.length && !detailLoading && <p>Нет событий по выбранному показателю.</p>}
    {detail?.next_cursor && <UAReadRetry scope="tasks" disabled={detailLoading} onRetry={() => setCursor(detail.next_cursor ?? undefined)}>Загрузить ещё</UAReadRetry>}
   </section>}
  </>}
 </div>;
}
