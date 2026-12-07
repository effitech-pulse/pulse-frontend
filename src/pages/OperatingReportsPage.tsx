import {ShortfallReport} from '@/components/operating/ShortfallReport';
import {deviationTabSearch} from "@/lib/deviationSelection";
import {operatingSelectionJSON} from '@/lib/operatingSelectionLimits';
import {useSourceFields} from '@/hooks/useSourceFields';
import {SourceFieldsControls} from '@/components/operating/SourceFieldsControls';
import {emptySourceSelection,extendOperatingSourceQuery,hasSourceSelection,sourceLinkSelection} from '@/lib/sourceFields';
import type {SourceFieldSelection} from '@/api/sourceFields';
import {DeviationsReport} from '@/components/operating/DeviationsReport';
import {Link} from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, DatePicker, Input, Result } from 'antd';
import type { Dayjs } from 'dayjs';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useOperatingReports } from '@/hooks/useOperatingReports';
import type { OperatingAction, OperatingInterval, OperatingQuery, OperatingReceipt, ReportRow, ReportSummary } from '@/api/operatingReports';
import type { TableQuery } from '@/lib/tableQuery';
import { createOperatingDraft, toOperatingCommand } from '@/lib/operatingStateDraft';
import { displayDecimal, operatingErrorText, operatingProblem, operatingStateLabels, operatingStates, operatingSummaryMetrics, readOperatingSelection, operatingFilterQuery, splitOperatingTableQuery, validateOperatingRange } from '@/lib/operatingReports';
import { OperatingReportTable } from '@/components/operating/OperatingReportTable';
import { OperatingTimeline } from '@/components/operating/OperatingTimeline';
import { OperatingStateEditor } from '@/components/operating/OperatingStateEditor';
import { operatingCalendarBoundary, operatingCalendarText, operatingCalendarValue } from '@/lib/operatingPeriod';
import '@/components/operating/OperatingReports.css';
export function OperatingSummary({ summary }: {
    summary: ReportSummary;
}) { const metrics = operatingSummaryMetrics(summary); return <section className="operating-panel operating-summary"><div className="operating-four">{operatingStates.map(state => <div key={state} className={`operating-stat operating-${state}`}><span>{operatingStateLabels[state]}</span><strong>{summary.period ? `${displayDecimal(summary.period.hours[state])} ч` : `${summary.state_counts[state]} скважин`}</strong><span>{displayDecimal(metrics.percent[state])}{metrics.percent[state] === null ? '' : '%'}</span></div>)}</div><div className="operating-summary-foot"><span>{`Покрытие подтверждениями: ${displayDecimal(metrics.coverage)}${metrics.coverage === null ? '' : '%'}`}</span></div>{summary.well_count === '0' ? <p>Нет скважин в выбранных условиях. Проценты и покрытие — неизвестны.</p> : null}</section>; }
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
export function OperatingReportsRoute() {
 const location=useLocation(),auth=useAuth();
 const view=new URLSearchParams(location.search).get('view');
 const shortfall=view==='shortfall',deviations=view==='deviations';
 const canShortfall=auth.can('wells.read','telemetry.read'),canOperating=auth.can('operating_reports.read');
 // Выбор фонда живёт только пока открыты «Состояния эксплуатации».
 const [fundSearch,setFundSearch]=useState('?view=deviations');
 const deviationSearch=shortfall||deviations?'?view=deviations':fundSearch;
 if(auth.privateBlocked||!(shortfall?canShortfall:canOperating))return <Result status="403" title="Эксплуатация недоступна"/>;
 return <><nav className="operating-report-nav" aria-label="Вид отчёта">{canOperating?<><Link to="/operating-reports" aria-current={!shortfall&&!deviations?"page":undefined}>Состояния эксплуатации</Link><Link to={{pathname:"/operating-reports",search:deviationSearch}} aria-current={deviations?"page":undefined}>Отклонения от уставок</Link></>:null}{canShortfall?<Link to="/operating-reports?view=shortfall" aria-current={shortfall?'page':undefined}>Суточный недобор</Link>:null}</nav>{shortfall?<ShortfallReport/>:deviations?<main className="operating-page"><h1>Эксплуатация</h1><DeviationsReport/></main>:<OperatingReportsPage onDeviationSearch={setFundSearch}/>}</>;

}
export function OperatingReportsPage({onDeviationSearch}:{onDeviationSearch?:(search:string)=>void}={}) {
    const auth = useAuth(), location = useLocation();
    const [initial] = useState(() => readOperatingSelection(location.search));
    const [sourceInitial]=useState(()=>sourceLinkSelection(location.search));
    const [sourceSelection,setSourceSelection]=useState<SourceFieldSelection>(()=>sourceInitial.source_fields??emptySourceSelection());
    const [sourceAsOf,setSourceAsOf]=useState(sourceInitial.as_of??'');
    const sources=useSourceFields();
    const [from, setFrom] = useState(initial.from), [to, setTo] = useState(initial.to), [pageSize,setPageSize] = useState(initial.pageSize), [table, setTable] = useState<TableQuery>(initial.table);
    const [calendarText,setCalendarText] = useState<{from:string|null;to:string|null}>({from:null,to:null}), [periodBlurred,setPeriodBlurred] = useState(false);
    let query:OperatingQuery|null=null, periodError='', sourceError='', queryFrom=from, queryTo=to;
    try {
        queryFrom=calendarText.from===null?from:operatingCalendarText(calendarText.from);
        queryTo=calendarText.to===null?to:operatingCalendarText(calendarText.to);
        query=operatingFilterQuery(queryFrom,queryTo,table);
    } catch(error) { periodError=(error as Error).message; }
    try{query=extendOperatingSourceQuery(query,sourceSelection,sourceAsOf,sources.fields,!sources.loading&&!sources.error);}catch(error){sourceError=(error as Error).message;query=null;}
    const mode=query?.mode??(queryFrom||queryTo?'period':'current');
    const api = useOperatingReports(query,pageSize), {owner,state} = api;
    const [well, setWell] = useState<ReportRow | null>(null), [range, setRange] = useState({ from: '', to: '' });
    const [validation, setValidation] = useState(''), [compared, setCompared] = useState(false), [orgIDControls,setOrgIDControls]=useState(()=>initial.table.filters.some(filter=>['ngdu_id','department_id'].includes(filter.field)&&filter.op==='contains'));
    useEffect(()=>{if(state.capabilities?.can_read&&!state.report&&state.error)setOrgIDControls(true);},[state.capabilities,state.report,state.error]);
    const heading = useRef<HTMLHeadingElement>(null), receipt = useRef<HTMLDivElement>(null), returnFocus = useRef<HTMLElement | null>(null);
    useEffect(() => { const { code } = operatingProblem(state.error); if (state.denied || code === 'report_changed' || code === 'source_changed') {
        setWell(null);
        setRange({ from: '', to: '' });
    } }, [state.error, state.denied]);
    const busy = !!state.pending, report = state.report, freshReport=state.reportFresh?report:null, cap = state.capabilities;
    const deviationSearch=deviationTabSearch(table,sourceAsOf);
    useEffect(()=>{onDeviationSearch?.(deviationSearch);},[deviationSearch,onDeviationSearch]);
    const canUpdate = !!cap?.can_update && auth.can('operating_states.update'), canWork = auth.can('work_records.read'), canTelemetry = auth.can('telemetry.read');
    useEffect(()=>{if(!sourceAsOf&&hasSourceSelection(sourceSelection)&&state.reportFresh&&state.report?.normalized_query.as_of)setSourceAsOf(state.report.normalized_query.as_of);},[state.report,sourceSelection,sourceAsOf,state.reportFresh]);
    const filterIdentity=JSON.stringify(query);
    useEffect(()=>{setWell(null);setRange({from:'',to:''});},[filterIdentity]);
    async function refresh() {
        if(!query) {setPeriodBlurred(true);return;}
        setValidation('');setWell(null);
        await api.report(query);
    }
    function changeTable(next:TableQuery){
        try {const split=splitOperatingTableQuery(next);setTable({...next,sort:split.query.sort});setValidation('');}
        catch(error){setValidation((error as Error).message);}
    }
    function selectBoundary(field:'from'|'to',value:Dayjs|Dayjs[]|null){
        if(Array.isArray(value))return;
        const raw=operatingCalendarBoundary(value);
        if(field==='from')setFrom(raw);else setTo(raw);
        setCalendarText(previous=>({...previous,[field]:null}));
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
    const copyLink = () => { const url = new URL('/operating-reports', window.location.origin); url.searchParams.set('selection', operatingSelectionJSON({ mode, from: queryFrom, to: queryTo, archive:true, pageSize, table,...(mode==='current'&&sourceAsOf?{as_of:sourceAsOf}:{}),...(mode==='current'&&hasSourceSelection(sourceSelection)?{source_fields:sourceSelection}:{}) })); return url.toString(); };
    if (!auth.can('operating_reports.read') || auth.privateBlocked)
        return <Result status="403" title="Эксплуатация недоступна"/>;
    if (state.denied)
        return <Result status="403" title="Эксплуатация недоступна" extra={<Button onClick={() => void auth.refreshSession()}>Проверить сеанс</Button>}/>;
    return <main className="operating-page">
  <div className="operating-heading"><h1 ref={heading} tabIndex={-1}>{well ? `Скважина ${well.well_number ?? ''} · ID Pulse ${well.well_id}` : 'Эксплуатация'}</h1>{well ? <Button disabled={busy || state.unknown} onClick={() => { setWell(null); owner.set({ timeline: null, selected: null, history: null, draft: null, command: null }); requestAnimationFrame(() => heading.current?.focus()); }}>К отчёту</Button> : null}</div>
  {state.pending ? <p role="status" aria-live="polite">{state.pending}</p> : null}
  {state.error ? <Alert type="error" showIcon message={operatingErrorText(state.error)} action={!state.draft ? <Button disabled={busy} onClick={() => void (well ? loadTimeline() : cap ? refresh() : api.initialize())}>Повторить</Button> : undefined}/> : null}
  {validation && !state.draft ? <Alert type="error" message={validation}/> : null}
  {state.receipt ? <section ref={receipt} tabIndex={-1} className="operating-panel" role="status"><OperatingReceiptContent receipt={state.receipt}/><Button onClick={() => owner.set({receipt:null})}>Закрыть</Button></section> : null}
  {cap && !cap.can_read ? <Alert type="warning" message="Нет права чтения эксплуатации"/> : null}
  {state.draft ? <>
   <OperatingStateEditor draft={state.draft} onChange={draft => { owner.set({ draft, command: null, receipt: null }); setValidation(''); }} onSubmit={() => void save()} onCancel={cancelDraft} onReread={() => void reread()} canReadWork={canWork} pending={busy} unknown={state.unknown} conflict={state.conflict} validation={validation} issues={operatingProblem(state.error).issues}/>
   {compared && state.timeline ? <section className="operating-panel"><h2>Перечитанные интервалы · ревизия {state.timeline.timeline_revision}</h2>{state.timeline.items.map(segment => <p key={segment.from}>{segment.from} — {segment.to}: {operatingStateLabels[segment.state]}{segment.interval ? ` · запись ${segment.interval.id}, ревизия ${segment.interval.revision}` : ' · пробел'}</p>)}<Button onClick={acceptBasis}>Сравнил: использовать новую ревизию</Button></section> : null}
  </> : well ? <>
   <div className="operating-controls"><label className="operating-field" htmlFor="operating-history-from">История с · RFC3339<Input id="operating-history-from" value={range.from} disabled={busy} onChange={e => editTimelineRange({ ...range, from: e.target.value })}/></label><label className="operating-field" htmlFor="operating-history-to">До · не включительно<Input id="operating-history-to" value={range.to} disabled={busy} onChange={e => editTimelineRange({ ...range, to: e.target.value })}/></label><Button disabled={busy} onClick={() => void loadTimeline()}>Показать интервалы</Button></div><small>Диапазон истории выбирается отдельно. Текущий момент отчёта не заменяет диапазон.</small>
   {state.timeline ? <OperatingTimeline timeline={state.timeline} selected={state.selected} history={state.history} canUpdate={canUpdate} canReadWork={canWork} canReadTelemetry={canTelemetry} pending={busy} range={range} onSelect={interval => void api.history(well.well_id, interval)} onCommand={begin} onMore={() => void api.timeline(well.well_id, timelineInput(state.timeline?.next_cursor ?? undefined), true)} onMoreHistory={() => state.selected && void api.history(well.well_id, state.selected, state.history?.next_cursor ?? undefined)}/> : null}
  </> : <>
   <div className="operating-controls operating-report-filters">
    <div className="operating-period" role="group" aria-labelledby="operating-period-label" onInputCapture={event=>{
        const input=event.target as HTMLInputElement;
        if(input.id==='operating-report-from'||input.id==='operating-report-to'){
            const field=input.id==='operating-report-from'?'from':'to';
            setCalendarText(previous=>({...previous,[field]:input.value}));setPeriodBlurred(false);
        }
    }}><span id="operating-period-label">Период · МСК</span><div className="operating-period-fields">
     <DatePicker classNames={{popup:{root:'operating-date-popup'}}} id="operating-report-from" aria-label="Начало периода" aria-describedby={periodBlurred&&periodError?'operating-period-error':undefined} aria-invalid={periodBlurred&&!!periodError} value={operatingCalendarValue(from)} onChange={value=>selectBoundary('from',value)} onCalendarChange={value=>selectBoundary('from',value)} onBlur={()=>setPeriodBlurred(true)} placeholder="С" format="DD.MM.YYYY HH:mm" showTime={{format:'HH:mm'}} needConfirm={false} preserveInvalidOnBlur status={periodBlurred&&periodError?'error':undefined}/>
     <DatePicker classNames={{popup:{root:'operating-date-popup'}}} id="operating-report-to" aria-label="Конец периода, не включительно" aria-describedby={periodBlurred&&periodError?'operating-period-error':undefined} aria-invalid={periodBlurred&&!!periodError} value={operatingCalendarValue(to)} onChange={value=>selectBoundary('to',value)} onCalendarChange={value=>selectBoundary('to',value)} onBlur={()=>setPeriodBlurred(true)} placeholder="До" format="DD.MM.YYYY HH:mm" showTime={{format:'HH:mm'}} needConfirm={false} preserveInvalidOnBlur status={periodBlurred&&periodError?'error':undefined}/>
    </div>{periodBlurred&&periodError?<span id="operating-period-error" role="alert">{periodError}</span>:null}</div>
   </div>
   <SourceFieldsControls fields={sources.fields} value={sourceSelection} onChange={next=>{setSourceSelection(next);if(!sourceAsOf&&report?.normalized_query.as_of)setSourceAsOf(report.normalized_query.as_of);}} asOf={sourceAsOf} onAsOf={setSourceAsOf} loading={sources.loading} error={sources.error} onRefresh={()=>void sources.refresh()} disabled={mode==='period'}/>
   {sourceError?<Alert type="warning" message={sourceError}/>:null}
   {report || cap?.enabled&&cap.can_read ? <>{freshReport?<OperatingSummary summary={freshReport.totals}/>:null}<OperatingReportTable report={report} mode={mode} orgIDControls={orgIDControls||!report&&!!state.error} fresh={state.reportFresh} query={table} onQueryChange={query => void changeTable(query)} onOpen={row => void open(row)} onExport={() => void api.export()} canExport={!!cap?.can_export && auth.can('operating_reports.export')} pending={busy} page={state.reportPage} pageSize={state.reportPageSize??pageSize} onPageChange={(number,size)=>{if(size!==pageSize)setPageSize(size);else void api.page(number);}} onRefresh={()=>void refresh()} refreshDisabled={!query||busy||state.unknown} selectionLink={copyLink}/></> : null}

  </>}
 </main>;
}
