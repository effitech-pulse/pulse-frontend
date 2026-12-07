import {serverColumns,serverReport} from '@/lib/tableReport';
import {RunHistoryAccess} from '@/lib/runHistoryAccess';
import {focusRouteHeading} from '@/lib/accessDraft';
import {Alert,Button,Empty,Tag} from 'antd';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link,useSearchParams} from 'react-router-dom';
import {useAuth} from '@/auth/AuthProvider';
import {mlApi,type MlRun,type CohortOutcome} from '@/api/ml';
import {runState,runStateLabels,runStartedAt,runDuration,formatRunDuration,runResultLocation,runResultSummary} from '@/lib/calculationRuns';
import {formatSnapshotTime} from '@/lib/displayTime';
import {LocalEntityTable} from '@/components/common/LocalEntityTable';
import {toApiError} from '@/api/client';
const date=(value:string|null)=>value?formatSnapshotTime(value):'—';
const statusOptions=Object.entries(runStateLabels).filter(([value])=>value!=='unknown').map(([value,label])=>({value,label}));
export function CalculationRunsPage(){
 const auth=useAuth(),{can,canFull,privateEpoch,privateBlocked}=auth,[params]=useSearchParams();
 const client=useQueryClient(),latest=useRef(auth);latest.current=auth;
 const [denied,setDenied]=useState(false),focused=useRef<string>();
 const guard=useMemo(()=>new RunHistoryAccess(()=>latest.current.capturePrivate(),()=>{
  setDenied(true);
  const options={predicate:(query:{queryKey:readonly unknown[]})=>['calculation-runs','calculation-run-snapshot'].includes(String(query.queryKey[0]))&&query.queryKey[1]===privateEpoch};
  void client.cancelQueries(options);client.removeQueries(options);
  void latest.current.refreshSessionVerified();
 }),[client,privateEpoch]);
 const allowed=!denied&&!guard.blocked&&!privateBlocked&&(can('cohort.runs.read')||canFull('runs.read'));
 const runs=useQuery({queryKey:['calculation-runs',privateEpoch],queryFn:({signal})=>guard.read(()=>mlApi.runs(1000,signal),signal),enabled:allowed,retry:false,refetchInterval:q=>q.state.data?.running?2000:false});
 const [now,setNow]=useState(Date.now);
 const running=runs.data?.runs.some(run=>runState(run)==='running')??false;
 useEffect(()=>{if(!running)return;const id=window.setInterval(()=>{if(document.visibilityState!=='hidden')setNow(Date.now());},1000);return()=>window.clearInterval(id);},[running]);
 const raw=params.get('run_id'),selected=raw&&/^[1-9]\d*$/.test(raw)&&Number.isSafeInteger(Number(raw))?runs.data?.runs.find(r=>r.id===Number(raw)):undefined;
 const snapshot=useQuery({queryKey:['calculation-run-snapshot',privateEpoch,selected?.id,selected?.snapshot_id],queryFn:({signal})=>guard.read(()=>mlApi.snapshot(selected!.id,signal),signal),enabled:allowed&&!!selected&&!!runResultLocation(selected),retry:false});
 useEffect(()=>{if(allowed)focused.current=focusRouteHeading('calculation-runs',document.getElementById('calculation-runs-heading'),focused.current);else focused.current=undefined;},[allowed]);
 if(!allowed)return <Alert type="warning" message="Доступ к истории расчётов ограничен" action={denied?<Button onClick={()=>{void latest.current.refreshSessionVerified().then(verified=>{if(verified){guard.reset();setDenied(false);}});}}>Проверить доступ</Button>:undefined}/>;
 return <div className="pulse-stack calculation-runs-page"><div className="pulse-page-heading"><h1 id="calculation-runs-heading" tabIndex={-1}>История расчётов</h1><p>Сохранённые запуски в доступной вам выборке</p></div>
 {runs.isError?<Alert type="error" message={toApiError(runs.error).message} action={<Button onClick={()=>void runs.refetch()}>Повторить</Button>}/>:null}
 <LocalEntityTable<MlRun> shareSelection={allowed} tableKey="calculation-runs" exportSpec={serverReport('calculation-runs',{},can('runs.export'))} rowActionLabel={r=>`Действия с расчётом ${r.id}`} rowActions={r=>{const to=runResultLocation(r);return to?[{key:'open',label:'Открыть результат',href:to}]:[];}} onRefresh={()=>void runs.refetch()} refreshing={runs.isFetching} rowKey="id" loading={runs.isLoading} dataSource={runs.data?.runs??[]} scroll={{x:940}} defaultSort={[{field:'started_at',direction:'desc'}]} fields={[
 {key:'id',label:'Запуск',kind:'number',read:r=>r.id},{key:'state',label:'Статус',kind:'enum',options:statusOptions,read:runState},
 {key:'started_at',label:'Начало',kind:'datetime',read:runStartedAt},{key:'duration',label:'Длительность',kind:'number',unit:'с',read:r=>{const ms=runDuration(r,now);return ms===null?null:Math.floor(ms/1000);}},
 {key:'result',label:'Результат',kind:'text',read:runResultSummary} ]} columns={serverColumns<MlRun>([
 {title:'Запуск',key:'id',render:(_,r)=>`Расчёт ${r.id}`},{title:'Статус',key:'state',render:(_,r)=><Tag color={{queued:'default',running:'blue',success:'green',failed:'red',unknown:'default'}[runState(r)]}>{runStateLabels[runState(r)]}</Tag>},
 {title:'Начало',key:'started_at',render:(_,r)=>date(runStartedAt(r))},{title:'Длительность',key:'duration',render:(_,r)=>formatRunDuration(runDuration(r,now))},
 {title:'Результат',key:'result',render:(_,r)=><>{runResultSummary(r)}{runState(r)==='queued'&&r.enqueued_at?<small className="pulse-cell-meta">В очереди с {date(r.enqueued_at)}</small>:null}</>},
],['id','state','started_at','duration','result'])} locale={{emptyText:<Empty description="Сохранённых запусков пока нет"/>}}/>
 {raw?<section className="pulse-stack" aria-label="Результат выбранного расчёта"><Link to="/calculation-runs">Закрыть результат</Link>{!selected&&!runs.isLoading?<Alert type="warning" message="Запуск недоступен в загруженной истории"/>:selected&&!runResultLocation(selected)?<Alert type="info" message="Полный снимок результата не сохранялся"/>:<>{snapshot.isError?<Alert type="error" message={toApiError(snapshot.error).message} action={<Button onClick={()=>void snapshot.refetch()}>Повторить</Button>}/>:null}<LocalEntityTable<CohortOutcome> reportError={snapshot.isError?'Не удалось загрузить снимок':undefined} shareSelection={allowed&&!!selected} tableKey={`run-snapshot-${selected?.id}`} exportSpec={serverReport('run-snapshot',{run_id:String(selected?.id)},!!selected&&can('runs.export'))} rowKey="app_well_id" loading={snapshot.isLoading} dataSource={snapshot.data?.outcomes??[]} scroll={{x:700}} fields={[{key:'app_well_id',label:'ID Pulse',kind:'pulseId',read:r=>r.app_well_id},{key:'status',label:'Результат',kind:'text',read:r=>r.status},{key:'reason_code',label:'Основание',kind:'text',read:r=>r.reason_code}]} columns={serverColumns<CohortOutcome>([{title:'ID Pulse',key:'app_well_id',render:(_,r)=><Link to={`/wells/${r.app_well_id}?run_id=${selected?.id}`}>{r.app_well_id}</Link>},{title:'Результат',key:'status',render:(_,r)=>({scored:'Рассчитано',insufficient:'Недостаточно данных',error:'Ошибка обработки',inactive:'Неактивна',archived:'В архиве'})[r.status]},{title:'Основание',dataIndex:'reason_code'}],['app_well_id','status','reason_code'])}/></>}</section>:null}
 </div>;
}
