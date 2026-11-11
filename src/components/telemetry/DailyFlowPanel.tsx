import {Fragment,useEffect,useRef,useState} from 'react';
import {Alert,Button,Radio,Tag} from 'antd';
import {useAuth} from '@/auth/AuthProvider';
import {readDailyFlow} from '@/api/dailyFlow';
import {toApiError} from '@/api/client';
import {DailyRequestScope,dailyRange,dailyDate,dailyNumber,lastDailyRow,type DailyFlowResult,type DailyFlowView,type DailyPeriod,type DailyQuery} from '@/lib/dailyFlow';
import {DailyFlowChart} from './DailyFlowChart';
import {DailyFlowTable,DailyFlowPendingTable,DailyValue} from './DailyFlowTable';
import './dailyFlow.css';

export function DailyChoice<T extends string|number>({label,value,options,onChange,disabled=false}:{label:string;value:T;options:{value:T;label:string}[];onChange:(value:T)=>void;disabled?:boolean}) {
 return <div className="daily-choice-container" role="radiogroup" aria-label={label} onKeyDown={e=>{if(disabled||!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const i=options.findIndex(o=>o.value===value);const index=e.key==='Home'?0:e.key==='End'?options.length-1:(i+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1)+options.length)%options.length;onChange(options[index].value);e.currentTarget.querySelectorAll<HTMLInputElement>('input')[index]?.focus();}}><Radio.Group className="daily-choice" disabled={disabled} value={value} optionType="button" buttonStyle="solid" options={options} onChange={e=>onChange(e.target.value)}/></div>;
}
const statusOf=(error:unknown)=>(error as {response?:{status?:number}})?.response?.status;
interface Problem {kind:'read'|'denied'|'conflict'|'period';message:string}
export function DailyFlowPanel({wellId,period,active,onPeriod,onParameters,pinned}:{wellId:string;period:DailyPeriod;active:boolean;pinned?:DailyQuery;onPeriod:(period:DailyPeriod)=>void;onParameters:()=>void}) {
 const {privateEpoch,privateBlocked,can,capturePrivate}=useAuth();
 const pinnedStart=pinned?.start_date,pinnedEnd=pinned?.end_date,pinnedDataset=pinned?.dataset_version;
 const [result,setResult]=useState<DailyFlowResult>();const [loadedIdentity,setLoadedIdentity]=useState('');const [loading,setLoading]=useState(true);const [problem,setProblem]=useState<Problem>();const [reload,setReload]=useState(0);
 const [refreshFocused,setRefreshFocused]=useState(false);
 const [announcement,setAnnouncement]=useState('');
 const available=useRef<DailyFlowView['available']>();const requiresRefresh=useRef(false);const readScope=useRef(new DailyRequestScope());const notice=useRef<HTMLDivElement>(null);
 const identity=`${wellId}:${privateEpoch}:${period}:${pinnedStart}:${pinnedEnd}:${pinnedDataset}:${reload}`;const latest=useRef(identity);latest.current=identity;
 useEffect(()=>{
  const privateTicket=capturePrivate();const ticket=readScope.current.start(()=>privateTicket.current()&&latest.current===identity&&!privateBlocked);setAnnouncement('');setProblem(undefined);setResult(undefined);setLoading(true);
  if(privateBlocked||!can('telemetry.read')){setLoading(false);setProblem({kind:'denied',message:'Суточный дебит недоступен'});return()=>readScope.current.dispose();}
  if(requiresRefresh.current){setLoading(false);setProblem({kind:'conflict',message:'Данные изменились. Обновите экран'});return()=>{readScope.current.dispose();};}
  async function read(){try {
   const query=pinned??(available.current?dailyRange(available.current.end_date,period):{});
   let next=await readDailyFlow(wellId,query,ticket.signal);if(!ticket.current())return;
   if(next.enabled&&!pinned){available.current=next.available;const target=dailyRange(next.available.end_date,period);if(next.start_date!==target.start_date||next.end_date!==target.end_date){next=await readDailyFlow(wellId,target,ticket.signal);if(!ticket.current())return;}}
   setResult(next);setLoadedIdentity(identity);setAnnouncement(next.enabled?`Период ${dailyDate(next.start_date)} — ${dailyDate(next.end_date)} загружен`:'Суточный режим выключен');
  } catch(error){if(!ticket.current())return;const status=statusOf(error);setResult(undefined);if(status===401)return;if(status===403||status===404){available.current=undefined;setProblem({kind:'denied',message:'Суточный дебит недоступен'});}else if(status===409){requiresRefresh.current=true;setProblem({kind:'conflict',message:'Данные изменились. Обновите экран'});}else if(status===422)setProblem({kind:'period',message:'Недоступный период суточного дебита'});else setProblem({kind:'read',message:`Не удалось загрузить суточный дебит. ${toApiError(error).message}`});
  } finally{if(ticket.current())setLoading(false);}}
  void read();return()=>{readScope.current.dispose();};
 },[wellId,privateEpoch,privateBlocked,period,reload,pinnedStart,pinnedEnd,pinnedDataset]);

 useEffect(()=>{if(active&&problem?.kind==='denied')notice.current?.focus();},[active,problem?.kind]);
 function exportFailed(error:unknown){
  if(latest.current!==identity)return;
  const status=statusOf(error);
  if(status===403||status===404){
   available.current=undefined;
   setResult(undefined);
   setProblem({kind:'denied',message:'Суточный дебит недоступен'});
  }else if(status===409){
   requiresRefresh.current=true;
   setProblem({kind:'conflict',message:'Данные изменились. Обновите экран'});
  }
 }
 function refresh(){requiresRefresh.current=false;available.current=undefined;setReload(n=>n+1);}

 if(!active)return null;
 const currentResult=loadedIdentity===identity&&!privateBlocked&&can('telemetry.read')?result:undefined;
 const view=currentResult?.enabled?currentResult:undefined;const last=view?lastDailyRow(view):undefined;
 return <div className="daily-flow" aria-busy={loading}>
  <div className="daily-heading"><h2>Суточный дебит жидкости</h2>{view&&<Tag color="blue" className="daily-test-tag">{view.source.label}</Tag>}</div>
  {view&&<><p>{view.source.expected_definition==='unavailable'?'Ожидаемый дебит отсутствует в источнике.':view.source.expected_definition==='stand_nominal_without_degradation_v1'?'Ожидание — расчётный дебит стенда для нормального режима.':'Ожидание — тестовый ориентир.'}</p><p className="daily-small">Доступно: {dailyDate(view.available.start_date)}–{dailyDate(view.available.end_date)} · Жидкость, м³/сут · Москва</p></>}
  <div className="daily-controls"><DailyChoice label="Период суточного дебита" value={period} disabled={problem?.kind==='conflict'} onChange={next=>{if(problem?.kind!=='conflict')onPeriod(next);}} options={[{value:7,label:'7 дней'},{value:30,label:'30 дней'},{value:90,label:'90 дней'}]}/><span className="daily-dates">{view?`${dailyDate(view.start_date)}–${dailyDate(view.end_date)}`:'—'}</span></div>
  <div aria-live="polite" aria-atomic="true" className="daily-small">{loading?'Загрузка суточного дебита':announcement}</div>
  {(problem?.kind==='conflict'||refreshFocused)&&<Alert role={problem?.kind==='conflict'?'alert':'status'} type={problem?.kind==='conflict'?'warning':'success'} message={problem?.kind==='conflict'?problem.message:loading?'Обновление суточного дебита':'Данные обновлены'} description={problem?.kind==='conflict'&&view?'Показанный вид относится к прежней версии. Экспорт заблокирован до явного обновления.':undefined} action={<Button data-action="refresh" onFocus={()=>setRefreshFocused(true)} onBlur={()=>setRefreshFocused(false)} loading={loading} onClick={refresh}>Обновить данные</Button>}/>}
  {problem&&problem.kind!=='conflict'&&<div ref={notice} tabIndex={-1}><Alert role="alert" type="error" message={problem.message} description={problem.kind==='period'&&available.current?`Доступно: ${dailyDate(available.current.start_date)} — ${dailyDate(available.current.end_date)}`:undefined} action={problem.kind==='denied'?<Button onClick={onParameters}>К параметрам</Button>:problem.kind==='period'?<Button onClick={()=>{onPeriod(30);refresh();}}>Последние 30 дней</Button>:<Button onClick={refresh}>Повторить</Button>}/></div>}
  {currentResult?.enabled===false&&<Alert type="info" message="Суточный режим выключен" action={<Button onClick={onParameters}>К параметрам</Button>}/>}

  {!view&&problem?.kind!=='denied'&&<DailyFlowPendingTable wellId={wellId} period={period} pinned={pinned} loading={loading} error={problem?.message}/>}
  {view&&last&&<Fragment key={view.view_id}>
   <section className="daily-panel daily-summary"><h3>Последний день · {dailyDate(view.end_date)} · м³/сут</h3><div className="daily-summary-values"><div><span>Факт</span><strong><DailyValue row={last} field="actual"/></strong></div><div><span>Ожидание</span><strong><DailyValue row={last} field="expected"/></strong></div><div><span>Отклонение</span><strong><DailyValue row={last} field="delta" signed/></strong><span aria-label={last.delta_percent===null?'Процент не определён':undefined}>{dailyNumber(last.delta_percent,true)}{last.delta_percent===null?'':'%'}</span></div></div>
    {last.actual===null&&<p className="daily-small">За {dailyDate(view.end_date).slice(0,5)} нет факта. Предыдущий день не подставляется.</p>}
    {last.comparison_status==='zero_expected'&&<p className="daily-small">Ожидание 0 · % не определён</p>}
   </section>
   {view.coverage.actual_days===0&&view.coverage.expected_days===0&&<Alert type="info" message="Нет суточных значений за выбранный период" description="Все даты показаны в таблице. Это не нулевой дебит. Экспорт доступен."/>}
   <DailyFlowChart view={view}/>
   <p className="daily-small">Сопоставимые факт/ожидание: {view.coverage.paired_days} из {view.coverage.calendar_days} дней · Процент: {view.coverage.comparable_percent_days} из {view.coverage.calendar_days}</p>
   <DailyFlowTable view={view} onExportError={exportFailed} exportDisabled={loading||problem?.kind==='conflict'}/><p className="daily-small">Экспорт повторяет показанный период и данные.</p>
  </Fragment>}
 </div>;
}
