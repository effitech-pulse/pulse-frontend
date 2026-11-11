import {serverColumns,serverReport} from '@/lib/tableReport';
import {connectionWindowLabel, CONNECTION_WINDOW_HELP, connectionWindowSummary} from '@/lib/connectionWindow';
import {overviewResultLabel,overviewResultColor,overviewReason,ruleFindingsCaption} from '@/lib/overviewPresentation';
import { Alert, Button, Card, Empty, Modal, Space, Tag, Typography } from 'antd';
import type { PulseColumn } from '@/components/common/PulseTable';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { mlApi, type MlDisplayWell } from '@/api/ml';
import { mlRows, mlScopedRows, mlSnapshotNotice } from '@/lib/mlSnapshot';
import { formatSnapshotTime } from '@/lib/displayTime';
import { useMlRun } from '@/hooks/useMlRun';
import { useDepartments, useWells } from '@/hooks/useWells';
import { NavigationAction } from '@/components/common/NavigationAction';
import { PageSpin } from '@/components/common/PageSpin';
import { ExplainBars } from '@/components/ml/ExplainBars';
import {LocalEntityTable} from '@/components/common/LocalEntityTable';
import './Dashboard.css';

export function Dashboard() {
  const { can, canFull, privateBlocked } = useAuth();
  const canReadRisks = can('risks.read');
  const wells = useWells(), departments = useDepartments();
  const ml = useQuery({ enabled:canReadRisks, queryKey: ['ml-wells'], queryFn: () => mlApi.wells(false) });
  const initialLoading = wells.isLoading || ml.isLoading;
  const reportPending = initialLoading || (canReadRisks && ml.isPending) ||
    (can('wells.read') && !privateBlocked && wells.isPending);
  const reportError = wells.error || ml.error;
  // Keep the report controls available with a single spinner in the table.
  const tableLoading = initialLoading && !reportError && canReadRisks && !privateBlocked;
  const refreshing = !initialLoading && (ml.isFetching || wells.isFetching);
  const { running, lastRun, start } = useMlRun(ml.data ? (ml.data.profile === 'cohort' ? 'cohort' : 'research') : undefined);
  const [explainWell, setExplainWell] = useState<MlDisplayWell>();
  const [confirmRun, setConfirmRun] = useState(false);
  const rows = mlScopedRows(mlRows(ml.data), wells.data ?? [], {search:'',sort:'id_asc'}, ml.data?.profile === 'cohort');
  const wellMap = useMemo(() => new Map([...mlRows(ml.data).flatMap(w => w.metadata ? [w.metadata] : []), ...(wells.data ?? [])].map(w => [String(w.id), w])), [wells.data, ml.data]);
  const scored = rows.filter(w => w.risk !== null);
  const notice = mlSnapshotNotice(ml.data, lastRun);
  const readableNotice = ml.data?.profile === 'cohort' && ml.data.as_of ? notice?.replace(ml.data.as_of, formatSnapshotTime(ml.data.as_of)) : notice;
  // Ярус берётся из модели независимо от риска последнего окна и качества данных.
  const attention = rows;
  const resultLabel=overviewResultLabel,reasonLabel=overviewReason;
  const unscored = ml.data?.profile === 'cohort' ? rows.length - scored.length : Math.max(0, (wells.data?.length ?? 0) - scored.length);
  const insufficient = rows.filter(w=>w.status==='insufficient').length, errors=rows.filter(w=>w.status==='error').length;
  const selectedIDs=new Set(rows.map(w=>String(w.app_well_id)));
  const outcomes=ml.data?.profile==='cohort'?ml.data.outcomes.filter(o=>selectedIDs.has(String(o.app_well_id))):[];
  const starts=outcomes.flatMap(o=>o.bounds?[o.bounds.start]:[]).sort(),ends=outcomes.flatMap(o=>o.bounds?[o.bounds.end]:[]).sort();
  const technical=outcomes.flatMap(o=>o.status==='scored'?[o.result]:[]);
  const columns: PulseColumn<MlDisplayWell>[] = [
    { title: 'Скважина', key: 'well', width: 160, render: (_,w) => <Link to={`/wells/${w.app_well_id}${w.run_id != null ? `?run_id=${w.run_id}` : ''}`}>№ {wellMap.get(String(w.app_well_id))?.well_number || w.app_well_id}<small className="pulse-cell-meta">ID Pulse {w.app_well_id}</small></Link> },
    { title: 'Цех', key: 'department', width: 140, ellipsis: true, render: (_,w) => {const code=wellMap.get(String(w.app_well_id))?.department;return <span className="sensitive">{departments.data?.find(d=>d.id===code)?.name ?? code ?? '—'}</span>;} },
    { title: 'Результат', key: 'status', width: 180, render: (_,w) => <span>{resultLabel(w)}</span> },
    { title: 'Основание оценки', key: 'reason', render: (_,w) => <>{ruleFindingsCaption(w) && <small className="pulse-cell-meta">{ruleFindingsCaption(w)}</small>}{reasonLabel(w)}<small className="pulse-cell-meta">Последний риск {w.risk === null ? '—' : (w.risk*100).toFixed(1)}% · {connectionWindowLabel(w.data_ok)}</small></> },
    { title: 'Период данных', key: 'window_end', dataIndex: 'window_end', width: 176, resizable: false, render: value => value ? dayjs(value).format('DD.MM.YYYY') : '—' },

  ];
  return <div className="pulse-stack pulse-overview">
    <div className="pulse-page-heading pulse-toolbar"><div className="dashboard-heading-content"><h1>Обзор фонда</h1><p title={notice ?? undefined}>{readableNotice ?? (lastRun ? `Последний расчёт ${formatSnapshotTime(lastRun.started_at)}` : 'Сохранённые оценки по доступным скважинам')}</p>{ml.data?.profile==='cohort'?<details className="dashboard-report-details"><summary>Сведения о расчёте</summary><div className="dashboard-report-details-body"><p>Данные по {ml.data.as_of?formatSnapshotTime(ml.data.as_of):'—'}. {ml.data.snapshot_id?'Показан сохранённый результат.':'Результат ещё не сформирован.'}</p><p>Окно входных данных: {starts[0]?formatSnapshotTime(starts[0]):'—'} — {ends.at(-1)?formatSnapshotTime(ends.at(-1)!):'—'}. Обработано {technical.length?technical.reduce((sum,r)=>sum+r.n_windows,0):'—'} окон; работающих {technical.length?technical.reduce((sum,r)=>sum+r.windows_running,0):'—'}.</p><p>Проверка связи в последнем окне: {connectionWindowSummary(rows)}. {unscored} скважин без оценки. {CONNECTION_WINDOW_HELP}.</p><p>Дрейф: {lastRun?.drift_verdict==='stable'?'не обнаружен':lastRun?.drift_verdict==='moderate'?'умеренный':lastRun?.drift_verdict==='severe'?'существенный':'оценка недоступна'}.</p><p>Происхождение: {ml.data.provenance_status==='partial'?'подтверждено частично':'историческое, не подтверждено'}. <NavigationAction to="/calculation-runs">История расчётов</NavigationAction></p></div></details>:null}</div>{canFull('runs.start') && <Button type="primary" loading={running || ml.data?.running || start.isPending} onClick={()=>setConfirmRun(true)}>{running?'Расчёт выполняется':'Запустить расчёт'}</Button>}</div>
    <div className="pulse-metrics" aria-label="Показатели расчёта">
      <div><span>В выборке</span><strong>{ml.isSuccess?rows.length:'—'}</strong><small>видимых скважин</small></div>
      <div><span>С результатом</span><strong>{ml.isSuccess?scored.length:'—'}</strong><small>сохранённых оценок</small></div>
      <div><span>Недостаточно данных</span><strong>{ml.isSuccess?insufficient:'—'}</strong><small>без оценки риска</small></div>
      <div><span>Ошибки</span><strong>{ml.isSuccess?errors:'—'}</strong><small>ошибок обработки</small></div>
    </div>
    <section className="pulse-attention"><div className="pulse-section-heading"><h2>Скважины, требующие внимания</h2><NavigationAction to="/ml-risk">Все тревоги</NavigationAction></div><Card className="pulse-attention-card">
      <PageSpin keepReport={canReadRisks} loading={initialLoading && !tableLoading} error={reportError}>
        <LocalEntityTable<MlDisplayWell> loading={tableLoading} reportError={reportError ? 'Не удалось загрузить данные' : undefined} shareSelection={canReadRisks} tableKey="overview-attention" exportSpec={serverReport('overview-attention',{...(ml.data?.profile==='cohort'&&ml.data.run_id!=null?{run_id:String(ml.data.run_id)}:{})},can('risks.export'))} rowActionLabel={w=>`Действия ID Pulse ${w.app_well_id}`} rowActions={w=>[{key:'open',label:'Открыть',href:`/wells/${w.app_well_id}${w.run_id!=null?`?run_id=${w.run_id}`:''}`},...(w.risk!==null?[{key:'explain',label:'Объяснение оценки',onClick:()=>setExplainWell(w)}]:[])]} fields={[
 {key:'well',label:'Скважина',kind:'text',read:w=>`${wellMap.get(String(w.app_well_id))?.well_number??''} ${w.app_well_id}`},
 {key:'department',label:'Цех',kind:'enum',options:(departments.data??[]).map(d=>({value:String(d.id),label:d.name})),read:w=>{const id=wellMap.get(String(w.app_well_id))?.department;return id==null?null:String(id);}},
 {key:'status',label:'Результат',kind:'enum',options:[...new Set(rows.map(resultLabel))].map(value=>({value,label:value})),read:resultLabel},
 {key:'reason',label:'Основание оценки',kind:'text',read:reasonLabel},{key:'window_end',label:'Период данных',kind:'datetime',read:w=>w.window_end}]} defaultSort={[{field:'window_end',direction:'desc'}]} onRefresh={()=>{void ml.refetch();void wells.refetch();}} refreshing={refreshing} refreshDisabled={initialLoading} rowKey={w => w.app_well_id ?? w.well_id!} columns={serverColumns<MlDisplayWell>(columns,['well','department','status','reason','window_end'])} dataSource={attention} scroll={{x:950}} emptyText={reportPending || reportError ? <></> : undefined} locale={{emptyText:<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={scored.length ? 'В выбранной выборке нет результатов' : 'Оценок риска нет · нормальное состояние не подтверждено'} />}} />
      </PageSpin>
    </Card></section>
    {ml.data?.profile!=='cohort'?<div className="pulse-two-columns">
      <Card title="Проверка связи в последнем окне"><p>{connectionWindowSummary(rows)}</p><Typography.Text type="secondary">{CONNECTION_WINDOW_HELP}</Typography.Text><div className="pulse-spacing-top"><Link to="/structure">Проверить телеметрию скважин →</Link></div></Card>
      <Card title={lastRun ? `Последний расчёт · ${formatSnapshotTime(lastRun.started_at)}` : 'Последний расчёт'}><p>{lastRun ? lastRun.status==='done'?`${lastRun.wells_scored ?? '—'} скважин обработано · ${lastRun.alerts_count} тревог`:'Расчёт завершился ошибкой':'Расчёт ещё не запускался'}</p><Typography.Text type="secondary">{lastRun?.drift_verdict==='stable'?'По результатам расчёта дрейф не обнаружен':lastRun?.drift_verdict==='moderate'?'Умеренный дрейф данных':lastRun?.drift_verdict==='severe'?'Существенный дрейф данных':'Оценка дрейфа недоступна'}</Typography.Text><div className="pulse-spacing-top"><NavigationAction to="/calculation-runs">История расчётов</NavigationAction></div></Card>
    </div>:null}

    <Modal open={confirmRun} title="Запустить расчёт по фонду?" okText="Запустить расчёт" cancelText="Отмена" confirmLoading={start.isPending} onCancel={()=>setConfirmRun(false)} onOk={()=>{start.mutate(undefined,{onSuccess:()=>setConfirmRun(false)});}}><p>Модель пересчитает оценки по доступным скважинам. Фильтры обзора не ограничивают этот расчёт.</p><p>Сбор телеметрии работает независимо. Оценки обновятся после завершения расчёта.</p></Modal>
    <Modal open={!!explainWell} title={explainWell?`Скважина · ID Pulse ${explainWell.app_well_id}`:''} onCancel={()=>setExplainWell(undefined)} width={650} footer={explainWell&&<Link to={`/wells/${explainWell.app_well_id}${explainWell.run_id != null ? `?run_id=${explainWell.run_id}` : ''}`}><Button type="primary">Открыть карточку скважины</Button></Link>}>{explainWell&&<Space direction="vertical" style={{width:'100%'}}><Tag color={overviewResultColor(explainWell)}>{resultLabel(explainWell)}</Tag><Alert type={explainWell.data_ok === false ? "warning" : "info"} message={connectionWindowLabel(explainWell.data_ok)} description={<>{explainWell.window_end ? `Окно заканчивается ${formatSnapshotTime(explainWell.window_end)}` : "Граница окна не передана"}. {CONNECTION_WINDOW_HELP}</>} /><ExplainBars wellId={explainWell.well_id} contributions={explainWell.contributions} windowKind={explainWell.explanation_window_kind} windowEnd={explainWell.explanation_window_end} /></Space>}</Modal>
  </div>;
}
