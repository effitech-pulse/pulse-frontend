import {EquipmentDiagnostics} from '@/components/telemetry/EquipmentDiagnostics';
import {diagnosticsLabels, equipmentView} from '@/lib/equipmentDiagnostics';
import {recordUAUse} from '@/lib/uaIntents';
import {useUAView} from '@/hooks/useUA';
import {reportColumns,serverReport} from '@/lib/tableReport';
import {ruleFindingsCaption} from '@/lib/overviewPresentation';
import {connectionWindowLabel, CONNECTION_WINDOW_HELP} from '@/lib/connectionWindow';
import {LocalEntityTable} from '@/components/common/LocalEntityTable';
import type {EntityField,EntityColumn} from '@/components/common/LocalEntityTable';
import { Alert, Button, Card, Collapse, Descriptions,  Modal, Select, Space, Tag, Typography } from 'antd';
import { useEffect, useMemo,  useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { useWells } from '@/hooks/useWells';
import { mlRows, mlSnapshotNotice, cohortStatusLabel, mlAlertReviewPath } from '@/lib/mlSnapshot';
import { type AlertModelFilter, type AlertProcessingFilter } from '@/lib/monitoringAlerts';
import { formatSnapshotTime } from '@/lib/displayTime';
import { mlApi, type MlDisplayWell } from '@/api/ml';
import { PageSpin } from '@/components/common/PageSpin';
import { ExplainBars } from '@/components/ml/ExplainBars';
import { ReviewPanel } from '@/components/telemetry/ReviewPanel';
import { useMlRun } from '@/hooks/useMlRun';
import {availableAlertRuns, normalizeResponsible, selectAlertRun} from '@/lib/alertExport';
import {useTableState} from '@/hooks/useTableState';
import {guardTablePage} from '@/lib/tableTransport';
import { FAILURE_TYPE_RU } from '@/lib/labels';

const PROCESSING = {
  new: { label: 'Новая', color: 'blue' }, acknowledged: { label: 'В работе', color: 'gold' },
  confirmed: { label: 'Подтверждена', color: 'green' }, false_positive: { label: 'Ложная', color: 'default' },
  inconclusive: { label: 'Нужны данные', color: 'gold' },
} as const;
const MODELS = [
  {value:'attention',label:'Тревоги и наблюдения'}, {value:'all',label:'Все оценки'}, {value:'alert',label:'Тревога'},
  {value:'watch',label:'Наблюдение'}, {value:'normal',label:'Норма'}, {value:'unscored',label:'Без оценки'},
];

export function MlRiskPage() {
  const {can, canFull, privateBlocked, privateEpoch, capturePrivate} = useAuth();
  const [search] = useSearchParams();
  const rawRun = search.get('run_id');
  const selectedRun = rawRun !== null && /^[1-9]\d*$/.test(rawRun) && Number.isSafeInteger(Number(rawRun)) ? Number(rawRun) : undefined;
  const invalidRun = rawRun !== null && selectedRun === undefined;
  const canRead = !privateBlocked && can('risks.read') && (!rawRun || can('cohort.runs.read'));
  const canReadRuns = !privateBlocked && can('risks.read', 'cohort.runs.read');
  const contextKey = `${privateEpoch}:${rawRun ?? 'latest'}:${canRead}`;
  const [detail, setDetail] = useState<{row:MlDisplayWell; context:string} | null>(null);
  const explainWell = detail?.context === contextKey && canRead ? detail.row : null;
  const setExplainWell = (row: MlDisplayWell | null) => setDetail(row ? {row, context:contextKey} : null);
  useEffect(() => {setDetail(null);}, [contextKey]);
  const model = (MODELS.some(item => item.value === search.get('model')) ? search.get('model') : 'attention') as AlertModelFilter;
  const processing = (['new','acknowledged','confirmed','false_positive','inconclusive','unlinked'].includes(search.get('processing') ?? '') ? search.get('processing') : 'all') as AlertProcessingFilter;
  const runsQ = useQuery({enabled:canReadRuns, queryKey:['ml-alert-run-options',1000,privateEpoch],
    queryFn:({signal}) => guardTablePage(capturePrivate(), () => mlApi.runs(1000,signal), signal)});
  const wellsQ = useQuery({enabled:canRead && !invalidRun, queryKey:selectedRun ? ['ml-snapshot',selectedRun,privateEpoch] : ['ml-wells',privateEpoch],
    queryFn:({signal}) => guardTablePage(capturePrivate(), () => selectedRun ? mlApi.snapshot(selectedRun,signal) : mlApi.wells(false,signal), signal)});
  const data = canRead && !invalidRun && !wellsQ.isError ? wellsQ.data : undefined;
  useUAView('risks',canRead&&!!data&&!wellsQ.isLoading&&!wellsQ.isError);
  const cohort = data?.profile === 'cohort';
  const runOptions = availableAlertRuns(canReadRuns ? runsQ.data?.runs ?? [] : []);
  const dataError = invalidRun ? new Error('Некорректный номер расчёта') : !canRead ? new Error('Нет доступа к выбранному расчёту') : wellsQ.error;
  const metricsQ = useQuery({ queryKey: ['ml-metrics'], queryFn: mlApi.metrics, enabled: can('metrics.read') && !!data && !cohort && !privateBlocked });
  const { running, lastRun, start } = useMlRun(data ? (data.profile === 'cohort' ? 'cohort' : 'research') : undefined);
  const registry = useWells(false, false, 'all');
  const wells = mlRows(data);
  const registryById = useMemo(() => new Map((registry.data ?? []).map(well => [String(well.id), well])), [registry.data]);

  const notice = mlSnapshotNotice(data, lastRun);
  const readableNotice = data?.profile === 'cohort' && data.as_of ? notice?.replace(data.as_of, formatSnapshotTime(data.as_of)) : notice;
  const reviewPath = explainWell ? mlAlertReviewPath(explainWell) : null;
  const stage1 = cohort ? undefined : metricsQ.data?.models.find(item => item.name.startsWith('stage1'));
  const report = stage1?.metrics.report, perWell = stage1?.calibration?.per_well;
  const recall = perWell?.recall ?? report?.class_recall['1'];
  const precision = perWell?.precision ?? report?.class_precision['1'];
  const metadata = (row: MlDisplayWell) => row.metadata ?? (!cohort && row.app_well_id != null ? registryById.get(String(row.app_well_id)) : undefined);
  const wellNumber = (row: MlDisplayWell) => {
    const current = !selectedRun && row.app_well_id != null ? registryById.get(String(row.app_well_id)) : undefined;
    return current ? current.well_number : metadata(row)?.well_number;
  };
  const columns: EntityColumn<MlDisplayWell>[] = [
    { title: 'Скважина', key: 'well', filterKey:'number',sortKey:'number', width: 165, render: (_, row) => row.app_well_id != null ? <Link to={`/wells/${row.app_well_id}${row.run_id != null ? `?run_id=${row.run_id}` : ''}`}>№ {wellNumber(row) ?? '—'}<small className="pulse-cell-meta">ID Pulse {row.app_well_id}</small></Link> : 'Не сопоставлена' },
    {title:'ID Pulse',key:'id',filterKey:'id',sortKey:false,export:false,render:(_,row)=>row.app_well_id??'Не сопоставлена'},
    { title: 'Модель', key: 'model', width: 150, sorter: (a,b) => (a.risk ?? -1) - (b.risk ?? -1), render: (_,row) => <><span className={row.risk === null ? 'pulse-muted' : row.tier === 'alert' ? 'pulse-danger' : row.tier === 'watch' ? 'pulse-warning' : 'pulse-success'}>{cohortStatusLabel(row)}</span>{row.risk !== null && <small className="pulse-cell-meta">Риск {(row.risk * 100).toFixed(1)}%</small>}</> },
    {title:'Диагностика',key:'diagnostics',filterKey:'diagnostics',sortKey:false,width:190,render:(_,row)=><span className={row.diagnostics?.state==='attention'?'pulse-warning':undefined}>Правила: {diagnosticsLabels[row.diagnostics?.state??'unavailable']}</span>},
    { title: 'Обработка', key: 'processing', width: 145, render: (_,row) => row.alert_id != null && row.alert_status ? <Tag color={PROCESSING[row.alert_status]?.color ?? 'default'}>{PROCESSING[row.alert_status]?.label ?? 'Статус не передан'}</Tag> : <span className="pulse-muted">Нет записи обработки</span> },
    { title: 'Основание / окно', key: 'reason', filterKey:'window_end',sortKey:'window_end', render: (_,row) => <>{ruleFindingsCaption(row) && <small className="pulse-cell-meta">{ruleFindingsCaption(row)}</small>}{row.rule_findings.length ? row.rule_findings.join(' · ') : row.risk === null ? row.reason_code ?? 'Нет оценки' : `${row.windows_fired ?? '—'} из ${row.windows_total ?? '—'} окон сработало`}<small className="pulse-cell-meta">{row.window_end ? `Конец окна: ${formatSnapshotTime(row.window_end)}` : 'Граница окна не передана'} · {connectionWindowLabel(row.data_ok)}</small></> },
    {title:'Основание',key:'reason-text',filterKey:'reason',sortKey:false,export:false,render:(_,row)=>row.rule_findings.join(' · ')||row.reason_code||'—'},
    { title: 'Ответственный за скважину', key: 'owner', width: 170, render: (_,row) => normalizeResponsible(metadata(row)?.responsible) ?? 'Не назначен' },

  ];
  const fields:EntityField<MlDisplayWell>[]=[
 {key:'id',label:'ID Pulse',column:'Скважина',kind:'pulseId',read:r=>r.app_well_id},
 {key:'number',label:'№ скважины',column:'Скважина',primary:true,kind:'text',read:wellNumber},
 {key:'assessment',label:'Модель',kind:'enum',options:[{value:0,label:'Норма'},{value:1,label:'Наблюдение'},{value:2,label:'Тревога'},{value:null,label:'Без оценки'}],read:r=>r.risk===null?null:r.tier==='alert'?2:r.tier==='watch'?1:0},
 {key:'diagnostics',label:'Диагностика',kind:'enum',options:Object.entries(diagnosticsLabels).map(([value,label])=>({value,label})),read:r=>r.diagnostics?.state??'unavailable'},
 {key:'processing',label:'Обработка',kind:'enum',options:[...Object.entries(PROCESSING).map(([value,state])=>({value,label:state.label})),{value:null,label:'Без записи обработки'}],read:r=>r.alert_id==null?null:r.alert_status},
 {key:'reason',label:'Основание',column:'Основание / окно',kind:'text',read:r=>r.rule_findings.join(' · ')||r.reason_code||''},
 {key:'window_end',label:'Дата окна',column:'Основание / окно',primary:true,kind:'datetime',read:r=>r.window_end},
 {key:'owner',label:'Ответственный за скважину',kind:'enum',options:[...new Set(wells.map(row=>normalizeResponsible(metadata(row)?.responsible)))].map(value=>({value,label:value ?? 'Не назначен'})),read:r=>normalizeResponsible(metadata(r)?.responsible)},
 {key:'ngdu',label:'НГДУ',kind:'enum',read:r=>metadata(r)?.ngdu},{key:'department',label:'Цех',kind:'enum',read:r=>metadata(r)?.department},
 ];
 const diagnostics=Object.hasOwn(diagnosticsLabels,search.get('diagnostics')??'')?search.get('diagnostics'):null;
 const initialQuery={version:1 as const,sort:[],filters:[...(diagnostics?[{field:'diagnostics',op:'in' as const,values:[diagnostics]}]:[]),...(model==='all'?[]:[{field:'assessment',op:'in' as const,values:model==='attention'?[1,2]:[model==='alert'?2:model==='watch'?1:model==='normal'?0:null]}]),...(processing==='all'?[]:[{field:'processing',op:'in' as const,values:[processing==='unlinked'?null:processing]}])]};
  const tableState=useTableState('alerts',fields,initialQuery);
  const tableLoading = canRead && !invalidRun && (wellsQ.isLoading || (!!data && !cohort && registry.isLoading));
  const tableError = dataError || (!cohort ? registry.error : undefined);
  const runControl = <label className="pulse-alert-run-field"><span>Расчёт</span><Select aria-label="Расчёт" value={selectedRun ?? 'latest'}
        disabled={!canReadRuns} loading={runsQ.isFetching} showSearch optionFilterProp="label"
        options={[{value:'latest',label:'Последний доступный'},...runOptions.map(run=>({value:run.id,label:`№ ${run.id} · ${formatSnapshotTime(run.finished_at ?? run.started_at)}`})) ,...(selectedRun && !runOptions.some(run=>run.id === selectedRun) ? [{value:selectedRun,label:`№ ${selectedRun}`}]:[])]}
        onChange={value=>{recordUAUse('risks.select_run');setExplainWell(null);tableState.resetForSearch(selectAlertRun(search,value === 'latest' ? undefined : Number(value)));}} /></label>;
  const renderReportControls = () => <div className="pulse-alert-report-controls">
    {runControl}

  </div>;
  return <div className="pulse-stack pulse-monitoring-page pulse-monitoring-alerts">
    <div className="pulse-page-heading pulse-toolbar"><div><h1>Тревоги</h1><p>Оценка модели и статус обработки отображаются раздельно</p></div>{!privateBlocked && canFull('runs.start') && <Button type="primary" loading={running || wellsQ.data?.running || start.isPending} onClick={() => start.mutate()}>Запустить расчёт</Button>}</div>
    <Link to={{search:new URLSearchParams({...(selectedRun?{run_id:String(selectedRun)}:{}),model:'all',diagnostics:'attention','table.alerts':JSON.stringify({query:{version:1,sort:[],filters:[{field:'diagnostics',op:'in',values:['attention']}]},page:1,pageSize:15,cursors:[]})}).toString()}}>Срабатывания правил</Link>
    {readableNotice && <p className="pulse-monitoring-caption" title={notice ?? undefined}>{readableNotice}</p>}
    {canReadRuns && runsQ.isError ? <Alert type="warning" showIcon message="Не удалось загрузить список расчётов" action={<Button onClick={()=>void runsQ.refetch()}>Повторить</Button>} /> : null}
    {canReadRuns && (runsQ.data?.runs.length ?? 0) >= 1000 ? <p className="pulse-monitoring-caption">Список ограничен последними 1000 расчётами текущей версии фонда.</p> : null}
    {(tableLoading || tableError) ? renderReportControls() : null}
    <Card className="pulse-monitoring-table-card"><PageSpin loading={tableLoading} error={tableError}>
      <LocalEntityTable<MlDisplayWell> onExplicitQuery={()=>recordUAUse('risks.apply_query')} shareSelection={canRead} exportSpec={serverReport('alerts',{...(data?.profile==='cohort'&&data.run_id!=null?{run_id:String(data.run_id)}:selectedRun?{run_id:String(selectedRun)}:{})},can('risks.export')&&!privateBlocked&&!tableError&&!wellsQ.isFetching)} rowActionLabel={row=>`Действия скважины ${row.app_well_id??'не сопоставлена'}`} rowActions={row=>[{key:'review',label:row.alert_status==='new'?'Проверить':row.alert_status==='acknowledged'?'Продолжить':'Открыть',onClick:()=>{recordUAUse('risks.open_explanation');setExplainWell(row);}}]} renderControls={() => renderReportControls()} onRefresh={()=>{void wellsQ.refetch();if(canReadRuns)void runsQ.refetch();if(!cohort && can('wells.read'))void registry.refetch();}} refreshing={wellsQ.isFetching||registry.isFetching} refreshDisabled={!canRead} tableKey="alerts" fields={fields} initialQuery={initialQuery} defaultSort={[{field:'assessment',direction:'desc'},{field:'window_end',direction:'desc'}]} rowKey={row=>row.app_well_id ?? row.well_id!} columns={reportColumns<MlDisplayWell>([...columns.slice(0,1),{title:'НГДУ',render:(_,r)=>metadata(r)?.ngdu??'—'},{title:'Цех',render:(_,r)=>metadata(r)?.department??'—'},...columns.slice(1)],[{key:'well',read:r=>r.app_well_id!=null?`№ ${metadata(r)?.well_number??'—'}\nID Pulse ${r.app_well_id}`:'Не сопоставлена'},{key:'ngdu',read:r=>String(metadata(r)?.ngdu??'—')},{key:'department',read:r=>String(metadata(r)?.department??'—')},false,{key:'model',read:r=>`${cohortStatusLabel(r)}${r.risk!==null?`\nРиск ${(r.risk*100).toFixed(1)}%`:''}`},{key:'diagnostics',read:r=>r.diagnostics?.state??'unavailable'},{key:'processing',read:r=>r.alert_id!=null&&r.alert_status?PROCESSING[r.alert_status]?.label??'Статус не передан':'Нет записи обработки'},{key:'reason',read:r=>[ruleFindingsCaption(r),r.rule_findings.length?r.rule_findings.join(' · '):r.risk===null?r.reason_code??'Нет оценки':`${r.windows_fired??'—'} из ${r.windows_total??'—'} окон сработало`,`${r.window_end?`Конец окна: ${formatSnapshotTime(r.window_end)}`:'Граница окна не передана'} · ${connectionWindowLabel(r.data_ok)}`].filter(Boolean).join('\n')},false,{key:'owner',read:r=>normalizeResponsible(metadata(r)?.responsible)??'Не назначен'}])} dataSource={wells} scroll={{x:1080}} pagination={{pageSize:15,showSizeChanger:false,showTotal:total=>`Количество: ${total}`}} locale={{emptyText: <span className="pulse-muted">{model === 'attention' ? 'Тревог и наблюдений в выбранной выборке нет' : 'Нет доступных оценок по выбранным фильтрам'}</span>}} />
    </PageSpin>{wellsQ.isError && <Button onClick={()=>void wellsQ.refetch()}>Повторить</Button>}</Card>
    {canRead && !!data && can('metrics.read') && !cohort && <Collapse items={[{key:'metrics',label:'Метрики модели · историческая CV',children:<PageSpin loading={metricsQ.isLoading} error={metricsQ.error}><Descriptions column={{xs:1,md:2}} items={[{key:'model',label:'Модель',children:stage1?.name ?? '—'},{key:'recall',label:'Recall',children:recall == null ? '—' : `${(recall*100).toFixed(1)}%`},{key:'precision',label:'Precision',children:precision == null ? '—' : `${(precision*100).toFixed(1)}%`}]} /><p className="pulse-monitoring-caption">Историческая CV не является временной приёмкой и не подтверждает качество на текущем фонде.</p></PageSpin>}]} />}
    <Modal open={explainWell !== null} onCancel={()=>setExplainWell(null)} width={720} title={explainWell ? `Скважина · ID Pulse ${explainWell.app_well_id ?? 'не сопоставлена'}` : ''} footer={explainWell?.app_well_id != null ? <Link to={`/wells/${explainWell.app_well_id}${explainWell.run_id != null ? `?run_id=${explainWell.run_id}` : ''}`}><Button type="primary">Открыть карточку скважины</Button></Link> : null}>
      {explainWell && <div className="pulse-stack pulse-monitoring-review">
        {reviewPath !== null && <ReviewPanel key={reviewPath} path={reviewPath} />}
        <div><Typography.Text strong>Результат ML · {cohortStatusLabel(explainWell)}{explainWell.risk !== null ? ` · риск ${(explainWell.risk*100).toFixed(1)}%` : ''}</Typography.Text><p className="pulse-monitoring-caption">Сохранённый ярус и заключение технолога независимы.</p></div>
        {explainWell.rule_findings.length > 0 && <div><Typography.Text type="secondary">{ruleFindingsCaption(explainWell)}</Typography.Text><Space wrap>{explainWell.rule_findings.map(finding=><Tag key={finding}>{finding}</Tag>)}</Space></div>}
        <Alert type={explainWell.data_ok === false ? "warning" : "info"} showIcon message={connectionWindowLabel(explainWell.data_ok)} description={<>{explainWell.window_end ? `Окно заканчивается ${formatSnapshotTime(explainWell.window_end)}` : "Граница окна не передана"}. {CONNECTION_WINDOW_HELP}</>} />
        <EquipmentDiagnostics view={explainWell.diagnostics??equipmentView(null)}/>
        {explainWell.risk === null ? <Alert type="info" message={cohortStatusLabel(explainWell)} description={explainWell.reason_code} /> : <ExplainBars wellId={explainWell.well_id} contributions={explainWell.contributions} windowKind={explainWell.explanation_window_kind} windowEnd={explainWell.explanation_window_end} />}
        <Typography.Text type="secondary">Зарегистрированный исход по КРС: {explainWell.true_failure_type_name ? FAILURE_TYPE_RU[explainWell.true_failure_type_name] ?? explainWell.true_failure_type_name : 'Не передан'}{explainWell.true_failure_at ? ` · ${formatSnapshotTime(explainWell.true_failure_at)}` : ''}</Typography.Text>
      </div>}
    </Modal>
  </div>;
}
