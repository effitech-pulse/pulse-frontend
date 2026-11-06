import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Input, Result } from 'antd';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useOperatingReports } from '@/hooks/useOperatingReports';
import type { OperatingAction, OperatingInterval, OperatingQuery, OperatingReceipt, ReportRow, ReportSummary } from '@/api/operatingReports';
import type { TableQuery } from '@/lib/tableQuery';
import { createOperatingDraft, toOperatingCommand } from '@/lib/operatingStateDraft';
import { displayDecimal, operatingErrorText, operatingProblem, operatingStateLabels, operatingStates, operatingSummaryMetrics, readOperatingSelection, splitOperatingTableQuery, validateOperatingRange } from '@/lib/operatingReports';
import { OperatingReportTable } from '@/components/operating/OperatingReportTable';
import { OperatingTimeline } from '@/components/operating/OperatingTimeline';
import { OperatingStateEditor } from '@/components/operating/OperatingStateEditor';
import '@/components/operating/OperatingReports.css';
export function OperatingSummary({ summary }: {
    summary: ReportSummary;
}) { const metrics = operatingSummaryMetrics(summary); return <section className="operating-panel operating-summary"><div className="operating-four">{operatingStates.map(state => <div key={state} className={`operating-stat operating-${state}`}><span>{operatingStateLabels[state]}</span><strong>{summary.period ? `${displayDecimal(summary.period.hours[state])} ч` : `${summary.state_counts[state]} скважин`}</strong><span>{displayDecimal(metrics.percent[state])}{metrics.percent[state] === null ? '' : '%'}</span></div>)}</div><div className="operating-summary-foot"><span>{`Покрытие подтверждениями: ${displayDecimal(metrics.coverage)}${metrics.coverage === null ? '' : '%'}`}</span><span>{summary.well_count} скважин{metrics.hours ? ` · ${displayDecimal(metrics.hours)} скважино-часов` : null}</span></div>{summary.well_count === '0' ? <p>Нет скважин в выбранных условиях. Проценты и покрытие — неизвестны.</p> : null}{summary.period ? <small>Неизвестное время входит в общий итог. Часы и доли рассчитаны без округления промежуточных значений.</small> : null}</section>; }
/** The receipt describes stored validity/boundaries, not an inferred operating-state transition. */
export function OperatingReceiptContent({receipt}:{receipt:OperatingReceipt}){
    const closed=(change:OperatingReceipt['changes'][number])=>change.after.validity==='recorded'&&change.before?.effective_to===null&&change.after.effective_to!==null&&change.before.state===change.after.state&&change.before.effective_from===change.after.effective_from;
    const allVoided=receipt.changes.length>0&&receipt.changes.every(change=>change.after.validity==='voided');
    const allClosed=receipt.changes.length>0&&receipt.changes.every(closed);
    return <><h2>{allVoided?'Запись признана ошибочной':allClosed?'Интервал завершён':receipt.changes.some(change=>change.before)?'Изменения сохранены':'Подтверждение сохранено'}</h2>
        <p>Серверное время внесения: {receipt.recorded_at} · ревизия линии {receipt.timeline_revision}</p><p>Операция {receipt.request_id}</p>
        {receipt.changes.map(change=><div key={change.after.id} className="operating-interval-details">
            <p>Запись {change.after.id} · {change.after.validity==='voided'?'Признана ошибочной':closed(change)?'Завершено подтверждение':change.before&&change.before.state!==change.after.state?`${operatingStateLabels[change.before.state]} → ${operatingStateLabels[change.after.state]}`:`Состояние: ${operatingStateLabels[change.after.state]}`} · ревизия {change.after.revision}</p>
            {change.after.validity==='voided'?<p>Запись не участвует в отчёте, история сохранена.</p>:null}
            {closed(change)?<p>Конец подтверждения: {change.after.effective_to}. Закрытие интервала само по себе не задаёт новое состояние.</p>:null}
            <p>Границы записи: {change.after.effective_from} — {change.after.effective_to??'Продолжается'}</p>
        </div>)}
    </>;
}
export function OperatingReportsPage() {
    const auth = useAuth(), location = useLocation();
    const [initial] = useState(() => readOperatingSelection(location.search));
    const initialSplit = splitOperatingTableQuery(initial.table);
    const api = useOperatingReports({ mode: initial.mode, timezone: 'Europe/Moscow', ...(initial.mode === 'period' ? {...(initial.from?{from:initial.from}:{}),...(initial.to?{to:initial.to}:{})} : {}), selection: { ...initialSplit.selection, include_archived: initial.archive }, query: initialSplit.query }), { owner, state } = api;
    const [mode, setMode] = useState<'current' | 'period'>(initial.mode), [from, setFrom] = useState(initial.from), [to, setTo] = useState(initial.to), [archive, setArchive] = useState(initial.archive), [table, setTable] = useState<TableQuery>(initial.table);
    const [well, setWell] = useState<ReportRow | null>(null), [range, setRange] = useState({ from: '', to: '' }), [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
    const [validation, setValidation] = useState(''), [compared, setCompared] = useState(false), [orgIDControls,setOrgIDControls]=useState(()=>initial.table.filters.some(filter=>['ngdu_id','department_id'].includes(filter.field)&&filter.op==='contains'));
    useEffect(()=>{if(state.capabilities?.can_read&&!state.report&&state.error)setOrgIDControls(true);},[state.capabilities,state.report,state.error]);
    const heading = useRef<HTMLHeadingElement>(null), receipt = useRef<HTMLDivElement>(null), returnFocus = useRef<HTMLElement | null>(null);
    useEffect(() => { const { code } = operatingProblem(state.error); if (state.denied || code === 'report_changed' || code === 'source_changed') {
        setWell(null);
        setRange({ from: '', to: '' });
        setCursors([undefined]);
    } }, [state.error, state.denied]);
    const busy = !!state.pending, report = state.report, freshReport=state.reportFresh?report:null, cap = state.capabilities;
    const canUpdate = !!cap?.can_update && auth.can('operating_states.update'), canWork = auth.can('work_records.read'), canTelemetry = auth.can('telemetry.read');
    const selected = splitOperatingTableQuery(table);
    function buildQuery(): OperatingQuery { if (mode === 'period')
        validateOperatingRange(from, to); return { mode, timezone: 'Europe/Moscow', ...(mode === 'period' && from && to ? { from, to } : {}), selection: { ...selected.selection, include_archived: archive }, query: selected.query }; }
    async function refresh() { try {
        const query = buildQuery();
        setValidation('');
        setWell(null);
        setCursors([undefined]);
        await api.report(query);
    }
    catch (error) {
        setValidation((error as Error).message);
    } }
    async function changeTable(query:TableQuery){
        try {
            const split=splitOperatingTableQuery(query);
            const next={...buildQuery(),selection:{...split.selection,include_archived:archive},query:split.query};
            setTable({...query,sort:split.query.sort});setCursors([undefined]);setWell(null);setValidation('');
            await api.report(next);
        }catch(error){setValidation((error as Error).message);}
    }
    function editTimelineRange(next:{from:string;to:string}){setRange(next);owner.invalidateTimeline();}
    function timelineInput(cursor?: string) { return { from: range.from, to: range.to, ...(cursor ? { cursor } : {}), ...(report ? { report_context: { query: report.normalized_query, expected_view_id: report.view_id } } : {}) }; }
    async function open(row: ReportRow) {
        returnFocus.current = document.activeElement as HTMLElement;
        setWell(row);
        requestAnimationFrame(() => heading.current?.focus());
        setValidation('');
        owner.set({ timeline: null, selected: null, history: null });
        if (!report)
            return;
        const query = report.normalized_query;
        if (query.mode === 'period' && query.from && query.to) {
            const next = { from: query.from, to: query.to };
            setRange(next);
            await api.timeline(row.well_id, { ...next, report_context: { query, expected_view_id: report.view_id } });
        }
        else
            setRange({ from: '', to: '' });
    }
    async function loadTimeline() { if (!well)
        return; try {
        validateOperatingRange(range.from, range.to);
        if (!range.from || !range.to)
            throw new Error('Укажите обе границы истории');
        setValidation('');
        await api.timeline(well.well_id, timelineInput());
    }
    catch (error) {
        setValidation((error as Error).message);
    } }
    function begin(action: OperatingAction, target?: OperatingInterval) { if (!state.timeline)
        return; returnFocus.current = document.activeElement as HTMLElement; setValidation(''); setCompared(false); owner.set({ draft: createOperatingDraft(action, state.timeline, target), command: null, conflict: false, receipt: null }); }
    function cancelDraft() { owner.set({ draft: null, command: null, conflict: false }); setValidation(''); returnFocus.current?.focus(); }
    async function save() {
        if (state.unknown) {
            await api.save();
            if (owner.state.receipt)
                requestAnimationFrame(() => receipt.current?.focus());
            return;
        }
        if (!state.draft)
            return;
        try {
            const command = toOperatingCommand(state.draft, crypto.randomUUID(), canWork);
            setValidation('');
            owner.beginCommand(command);
            await api.save();
            if (owner.state.receipt)
                requestAnimationFrame(() => receipt.current?.focus());
        }
        catch (error) {
            setValidation((error as Error).message);
        }
    }
    async function reread() { if (!well)
        return; owner.set({report:null});
        await api.timeline(well.well_id, { from: range.from, to: range.to }); setCompared(!!owner.state.timeline); }
    function acceptBasis() { const timeline = state.timeline, draft = state.draft; if (!timeline || !draft)
        return; const target = draft.target ? (timeline.current_interval?.id === draft.target.id ? timeline.current_interval : timeline.items.find(s => s.interval?.id === draft.target?.id)?.interval) : undefined; if (draft.target && !target) {
        setValidation('Целевая запись не найдена в перечитанном диапазоне. Расширьте историю и сравните запись.');
        return;
    } owner.set({ draft: { ...draft, timeline_revision: timeline.timeline_revision, current_interval:timeline.current_interval, target, confirm_continuing: false }, command: null, conflict: false, error: null }); setCompared(false); }
    const copyLink = () => { const url = new URL('/operating-reports', window.location.origin); url.searchParams.set('selection', JSON.stringify({ mode, from: mode === 'period' ? from : '', to: mode === 'period' ? to : '', archive, table })); return url.toString(); };
    if (!auth.can('operating_reports.read') || auth.privateBlocked)
        return <Result status="403" title="Эксплуатация недоступна"/>;
    if (state.denied)
        return <Result status="403" title="Эксплуатация недоступна" extra={<Button onClick={() => void auth.refreshSession()}>Проверить сеанс</Button>}/>;
    return <main className="operating-page">
  <div className="operating-heading"><h1 ref={heading} tabIndex={-1}>{well ? `Скважина ${well.well_number ?? ''} · ID Pulse ${well.well_id}` : 'Эксплуатация'}</h1>{!well ? <Button disabled={busy} onClick={() => void refresh()}>Обновить</Button> : <Button disabled={busy || state.unknown} onClick={() => { setWell(null); owner.set({ timeline: null, selected: null, history: null, draft: null, command: null }); requestAnimationFrame(() => heading.current?.focus()); }}>К отчёту</Button>}</div>
  {state.pending ? <p role="status" aria-live="polite">{state.pending}</p> : null}
  {state.error ? <Alert type="error" showIcon message={operatingErrorText(state.error)} action={!state.draft ? <Button disabled={busy} onClick={() => void (well ? loadTimeline() : cap ? refresh() : api.initialize())}>Повторить</Button> : undefined}/> : null}
  {validation && !state.draft ? <Alert type="error" message={validation}/> : null}
  {state.receipt ? <section ref={receipt} tabIndex={-1} className="operating-panel" role="status"><OperatingReceiptContent receipt={state.receipt}/><Button onClick={() => { owner.set({ receipt: null }); void refresh(); }}>Обновить отчёт</Button></section> : null}
  {cap && !cap.can_read ? <Alert type="warning" message="Нет права чтения эксплуатации"/> : null}
  {state.draft ? <>
   <OperatingStateEditor draft={state.draft} onChange={draft => { owner.set({ draft, command: null, receipt: null }); setValidation(''); }} onSubmit={() => void save()} onCancel={cancelDraft} onReread={() => void reread()} canReadWork={canWork} pending={busy} unknown={state.unknown} conflict={state.conflict} validation={validation} issues={operatingProblem(state.error).issues}/>
   {compared && state.timeline ? <section className="operating-panel"><h2>Перечитанные интервалы · ревизия {state.timeline.timeline_revision}</h2>{state.timeline.items.map(segment => <p key={segment.from}>{segment.from} — {segment.to}: {operatingStateLabels[segment.state]}{segment.interval ? ` · запись ${segment.interval.id}, ревизия ${segment.interval.revision}` : ' · пробел'}</p>)}<Button onClick={acceptBasis}>Сравнил: использовать новую ревизию</Button></section> : null}
  </> : well ? <>
   <div className="operating-controls"><label className="operating-field" htmlFor="operating-history-from">История с · RFC3339<Input id="operating-history-from" value={range.from} disabled={busy} onChange={e => editTimelineRange({ ...range, from: e.target.value })}/></label><label className="operating-field" htmlFor="operating-history-to">До · не включительно<Input id="operating-history-to" value={range.to} disabled={busy} onChange={e => editTimelineRange({ ...range, to: e.target.value })}/></label><Button disabled={busy} onClick={() => void loadTimeline()}>Показать интервалы</Button></div><small>Диапазон истории выбирается отдельно. Текущий момент отчёта не заменяет диапазон.</small>
   {state.timeline ? <OperatingTimeline timeline={state.timeline} selected={state.selected} history={state.history} canUpdate={canUpdate} canReadWork={canWork} canReadTelemetry={canTelemetry} pending={busy} range={range} onSelect={interval => void api.history(well.well_id, interval)} onCommand={begin} onMore={() => void api.timeline(well.well_id, timelineInput(state.timeline?.next_cursor ?? undefined), true)} onMoreHistory={() => state.selected && void api.history(well.well_id, state.selected, state.history?.next_cursor ?? undefined)}/> : null}
  </> : <>
   <div className="operating-controls" role="group" aria-label="Режим отчёта"><Button type={mode === 'current' ? 'primary' : 'default'} disabled={busy} onClick={() => { setMode('current'); owner.set({ report: null }); }}>На момент</Button><Button type={mode === 'period' ? 'primary' : 'default'} disabled={busy} onClick={() => { setMode('period'); owner.set({ report: null }); }}>За период</Button></div>
   {mode === 'current' ? <div className="operating-controls"><div><strong>Момент зафиксирован сервером · Europe/Moscow</strong><p>{freshReport?.normalized_query.as_of ?? 'Будет зафиксирован при формировании'}</p></div><Button type="primary" disabled={busy} onClick={() => void refresh()}>Сформировать заново</Button></div> : <div className="operating-controls"><label className="operating-field" htmlFor="operating-report-from">Период с · Europe/Moscow<Input id="operating-report-from" value={from} placeholder={report?.normalized_query.from ?? 'Начало месяца задаст сервер'} disabled={busy} onChange={e => { setFrom(e.target.value); owner.set({ report: null }); }}/></label><label className="operating-field" htmlFor="operating-report-to">До · не включительно<Input id="operating-report-to" value={to} placeholder={report?.normalized_query.to ?? 'Сейчас задаст сервер'} disabled={busy} onChange={e => { setTo(e.target.value); owner.set({ report: null }); }}/></label><Button type="primary" disabled={busy} onClick={() => void refresh()}>Сформировать</Button></div>}
   <p>Текущая доступная выборка и текущая оргструктура для всего периода</p>
   <div className="operating-controls"><Checkbox checked={archive} disabled={busy} onChange={e => { setArchive(e.target.checked); owner.set({ report: null }); }}>Включая архивные</Checkbox>{freshReport ? <small>Срез зафиксирован: {freshReport.captured_at} · {freshReport.normalized_query.from ?? freshReport.normalized_query.as_of} {freshReport.normalized_query.to ? `— ${freshReport.normalized_query.to}` : ''}</small> : null}</div>
   {report || cap?.enabled&&cap.can_read ? <>{freshReport?<OperatingSummary summary={freshReport.totals}/>:null}<OperatingReportTable report={report} mode={mode} orgIDControls={orgIDControls||!report&&!!state.error} fresh={state.reportFresh} query={table} onQueryChange={query => void changeTable(query)} onOpen={row => void open(row)} onExport={() => void api.export()} canExport={!!cap?.can_export && auth.can('operating_reports.export')} pending={busy} canPrevious={cursors.length > 1} onPrevious={() => { const next = cursors.slice(0, -1); setCursors(next); void api.page(next.at(-1)); }} onNext={() => { if (report?.next_cursor) {
            setCursors([...cursors, report.next_cursor]);
            void api.page(report.next_cursor);
        } }} selectionLink={copyLink}/></> : !busy && !state.error ? <p>Сформируйте отчёт с выбранными условиями.</p> : null}
   <aside className="operating-notice"><strong>Только ручные подтверждения</strong><p>Журнал работ и телеметрия не задают состояние автоматически. Пробелы остаются «Неизвестно».</p></aside><small>Выгрузка включает весь отфильтрованный отчёт, а не только открытую страницу.</small>
   {freshReport && freshReport.groups.length ? <section className="operating-panel"><h2>По НГДУ и ЦДНГ</h2>{freshReport.groups.map((group, index) => <div key={group.ngdu?.id ?? `null-${index}`} className="operating-group"><h3>{group.ngdu?.name ?? 'Не указано'} · {group.summary.well_count} скважин · покрытие {displayDecimal(operatingSummaryMetrics(group.summary).coverage)}{operatingSummaryMetrics(group.summary).coverage === null ? '' : '%'}</h3><p>{operatingStates.map(s => `${operatingStateLabels[s]} ${group.summary.period ? `${displayDecimal(group.summary.period.hours[s])} ч / ${displayDecimal(group.summary.period.percent[s])}%` : group.summary.state_counts[s]}`).join(' · ')}</p>{group.departments.map((department, i) => <div key={department.department?.id ?? i}><strong>{department.department?.name ?? 'Не указано'} · {department.summary.well_count} скважин · покрытие {displayDecimal(operatingSummaryMetrics(department.summary).coverage)}{operatingSummaryMetrics(department.summary).coverage === null ? '' : '%'}</strong><p>{operatingStates.map(s => `${operatingStateLabels[s]} ${department.summary.period ? `${displayDecimal(department.summary.period.hours[s])} ч / ${displayDecimal(department.summary.period.percent[s])}%` : department.summary.state_counts[s]}`).join(' · ')}</p><Button type="link" disabled={busy || !group.ngdu && !department.department} onClick={() => { const query = { ...table, filters: [...table.filters.filter(f => !['ngdu_id', 'department_id'].includes(f.field)), ...(group.ngdu ? [{ field: 'ngdu_id', op: 'in' as const, values: [group.ngdu.id] }] : []), ...(department.department ? [{ field: 'department_id', op: 'in' as const, values: [department.department.id] }] : [])] }; void changeTable(query); }}>Уточнить выборку по группе</Button></div>)}</div>)}</section> : null}
  </>}
 </main>;
}
