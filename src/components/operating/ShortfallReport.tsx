import {useEffect,useRef,useState} from 'react';
import {Alert,Button,DatePicker,Modal,Select} from 'antd';
import dayjs from 'dayjs';
import {Link,useNavigate} from 'react-router-dom';
import {useAuth} from '@/auth/AuthProvider';
import {useUA} from '@/hooks/useUA';
import {readShortfall} from '@/api/shortfall';
import type {UACreate} from '@/api/ua';
import {shortfallDraft,shortfallYesterday,type ShortfallQuery,type ShortfallReport as Report,type ShortfallResult,type ShortfallRow} from '@/lib/shortfall';
import {dailyDate,dailyNumber,DailyRequestScope} from '@/lib/dailyFlow';
import {operatingProblem} from '@/lib/operatingReports';
import {PulseTable,type PulseColumn} from '@/components/common/PulseTable';
import {UATaskForm} from '@/components/ua/UATaskForm';
import './ShortfallReport.css';
const reasons={missing_actual:'Нет факта',missing_expected:'Нет ожидания',missing_both:'Нет факта и ожидания',missing_day:'Нет записи за выбранный день',outside_available:'Вне доступного периода источника'};
function WellSource({row,report}:{row:ShortfallRow;report:Report}){const s=report.sources.find(s=>s.source_id===row.source_id)!;return <div className="shortfall-well"><Link to={`/wells/${row.well_id}`}>{row.well_number?`№ ${row.well_number} · `:''}ID Pulse {row.well_id}</Link><details><summary>Источник</summary><p>{s.label} · dataset {s.dataset_version}</p><p>recipe {s.recipe_version} · expected_definition {s.expected_definition}</p><p>manifest {s.manifest_sha256} · dataset_sha256 {row.dataset_sha256||'не предоставлен'} · well_view_id {row.well_view_id??'не доступен за дату'}</p><p>report view_id {report.view_id}</p></details></div>;}

const expectedLabels:Record<string,string>={synthetic_reference:'Тестовый ориентир синтетического профиля',stand_physical_nominal_without_degradation_v1:'Тестовый физический номинал без деградации',stand_nominal_without_degradation_v1:'Тестовый номинал стенда без деградации'};
export function ShortfallContent({report,canAssign,busy,onAssign,onSort}:{report:Report;canAssign:boolean;busy:boolean;onAssign:(r:ShortfallRow)=>void;onSort:(s:'asc'|'desc',control:'desktop'|'mobile')=>void}){
 const sort=report.sort,next=sort==='desc'?'asc':'desc';
 const values:PulseColumn<ShortfallRow>[]=[{key:'expected',title:'Ожидание, м³/сут',width:200,render:(_,r)=>dailyNumber(r.expected)},{key:'actual',title:'Факт, м³/сут',width:200,render:(_,r)=>dailyNumber(r.actual)}];
 return <>
 <Alert type="info" message="Тестовые данные" description={`Дебит жидкости · м³/сут. Ожидание — тестовый ориентир.${report.mixed_sources?' Разные тестовые ориентиры.':''}`}/>
 <div className="shortfall-sources">{report.sources.map(s=><details key={s.source_id}><summary>{s.label} · {s.dataset_version} · {dailyDate(s.available.start_date)}–{dailyDate(s.available.end_date)}</summary><p>{expectedLabels[s.expected_definition]}</p><p>dataset {s.dataset_version} · recipe {s.recipe_version} · expected_definition {s.expected_definition} · manifest {s.manifest_sha256}</p></details>)}</div>
 <section className="operating-panel shortfall-summary" aria-label="Сводка и покрытие"><div className="shortfall-metrics">{[
 ['Суммарный недобор',dailyNumber(report.summary.total_shortfall),`м³/сут · ${report.coverage.shortfall_wells} скважин`],['Сопоставимые',report.coverage.comparable_wells,'с известными факт/ожидание'],['С пропусками',report.coverage.missing_wells,'исключены из суммы'],['Доступный состав',report.coverage.total_wells,'текущая область и ЦДНГ']
 ].map(([label,value,hint])=><div key={label} className="shortfall-metric"><span>{label}</span><strong>{value}</strong><small>{hint}</small></div>)}</div><small>Суммарный недобор по сопоставимым скважинам. Превышения не компенсируют недобор.</small></section>
 {report.state==='empty'?<Alert type="info" message={`Нет сопоставимых данных за ${dailyDate(report.date)}`} description={`Europe/Moscow · Доступный диапазон: ${dailyDate(report.available.start_date)}–${dailyDate(report.available.end_date)}. ${report.empty_reason==='outside_available'?'Выбранная дата вне доступного периода.':'Нет известных пар факт/ожидание.'}`}/>:null}
 <section className="operating-panel"><h2>Положительный недобор · {report.coverage.shortfall_wells} скважин</h2><Button className="shortfall-mobile-sort" data-shortfall-sort="mobile" disabled={busy} onClick={()=>onSort(next,'mobile')}>Недобор: по {sort==='desc'?'убыванию':'возрастанию'} {sort==='desc'?'↓':'↑'}</Button><small className="shortfall-mobile-sort">Таблица прокручивается по горизонтали.</small>
 <PulseTable<ShortfallRow> mode="static" ariaLabel="Положительный недобор" rowKey="well_id" rows={report.shortfalls} pagination={false} scroll={{x:1136}} hideRefresh columns={[
 {key:'action',title:'Действия',width:156,render:(_,r)=><Button type="link" disabled={!canAssign||busy} onClick={()=>onAssign(r)} aria-label={`Назначить проверку · ID Pulse ${r.well_id}`}>Назначить проверку</Button>},
 {key:'well',title:'Скважина',width:240,render:(_,r)=><WellSource row={r} report={report}/>},
 {key:'gap',width:240,onHeaderCell:()=>({'aria-sort':sort==='desc'?'descending':'ascending'}),title:<button type="button" className="shortfall-sort" data-shortfall-sort="desktop" disabled={busy} onClick={()=>onSort(next,'desktop')} aria-label={`Недобор, м³/сут. Сортировать по ${next==='asc'?'возрастанию':'убыванию'}`}>Недобор, м³/сут · {sort==='desc'?'↓':'↑'}</button>,render:(_,r)=><strong>{dailyNumber(r.gap)}</strong>},...values]} emptyText="Положительного недобора нет"/>
 <small>При равенстве — ID Pulse по возрастанию. Заголовок меняет направление.</small></section>
 <section className="operating-panel"><h2>Пропуски · {report.coverage.missing_wells} скважин</h2><p>Недобор неизвестен. Эти скважины не входят в сумму.</p><PulseTable<ShortfallRow> mode="static" ariaLabel="Скважины с пропусками" hideRefresh rowKey="well_id" rows={report.missing} pagination={false} scroll={{x:1136}} columns={[{key:'well',title:'Скважина',width:320,render:(_,r)=><WellSource row={r} report={report}/>},{key:'reason',title:'Причина',width:416,render:(_,r)=>reasons[r.reason!]},...values]} emptyText="Пропусков нет"/></section>
 <small>Недобор = ожидание − факт. Значение 0 сохранено; причины отклонений расчёт не устанавливает.</small>
 </>;
}
export function ShortfallReport(){
 const auth=useAuth(),ua=useUA(),navigate=useNavigate();
 const [query,setQuery]=useState<ShortfallQuery>(()=>({date:shortfallYesterday(),sort:'desc'}));
 const [snapshot,setSnapshot]=useState<{key:string;data:ShortfallResult}|null>(null)
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 const [sortSpace,setSortSpace]=useState<{key:string;height:number}|null>(null);
 const reportHost=useRef<HTMLDivElement>(null);
 const queryKey=JSON.stringify([auth.privateEpoch,query,revision]);
 const result=snapshot?.key===queryKey?snapshot.data:null;
 const [origin,setOrigin]=useState<{row:ShortfallRow;report:Report}|null>(null);
 const heading=useRef<HTMLHeadingElement>(null),returnFocus=useRef<HTMLElement|null>(null);
 const sortFocus=useRef<{key:string;control:'desktop'|'mobile';original:Element;top:number;current:()=>boolean}|null>(null);
 const scope=useRef(new DailyRequestScope()),working=useRef(false),latest=useRef(auth);latest.current=auth;
 const allowed=auth.can('wells.read','telemetry.read')&&!auth.privateBlocked;
 const canAssign=!!ua.capabilities?.can_manage_tasks&&!ua.capabilities.notice.required;
 useEffect(()=>{
  if(!allowed)return;const ticket=scope.current.start(latest.current.capturePrivate().current);setSnapshot(null);setBusy(true);setError('');
  void readShortfall(query,ticket.signal).then(data=>{if(ticket.current())setSnapshot({key:queryKey,data});}).catch(e=>{if(!ticket.current())return;sortFocus.current=null;setSortSpace(null);const p=operatingProblem(e);if(p.status===401||p.status===403){setOrigin(null);ua.controller.clear();latest.current.denyPrivate();}else if(p.status===404){setOrigin(null);ua.controller.setDraft(null);}setError(p.status===404?'ЦДНГ или версия отчёта недоступны. Обновите список ЦДНГ.':p.status===422?'Проверьте выбранную закрытую дату и ЦДНГ.':p.code==='daily_flow_incomparable_sources'?'Источники несопоставимы. Сводка недоступна.':'Источник суточного дебита недоступен. Полный итог не получен.');}).finally(()=>{if(ticket.current())setBusy(false);});return()=>scope.current.dispose();
 },[query.date,query.department_id,query.sort,revision,auth.privateEpoch,allowed]);
 useEffect(()=>{
  if(typeof document==='undefined')return;
  const cancel=()=>{sortFocus.current=null;};
  const moved=(event:FocusEvent)=>{if(event.target!==document.body&&event.target!==sortFocus.current?.original)cancel();};
  const hidden=()=>{if(document.visibilityState!=='visible')cancel();};
  document.addEventListener('focusin',moved);document.addEventListener('pointerdown',cancel,true);document.addEventListener('keydown',cancel,true);document.addEventListener('visibilitychange',hidden);window.addEventListener('blur',cancel);window.addEventListener('scroll',cancel);document.addEventListener('wheel',cancel,{passive:true});document.addEventListener('touchmove',cancel,{passive:true});
  return()=>{cancel();scope.current.dispose();document.removeEventListener('focusin',moved);document.removeEventListener('pointerdown',cancel,true);document.removeEventListener('keydown',cancel,true);document.removeEventListener('visibilitychange',hidden);window.removeEventListener('blur',cancel);window.removeEventListener('scroll',cancel);document.removeEventListener('wheel',cancel);document.removeEventListener('touchmove',cancel);};
 },[]);
 useEffect(()=>{
  if(sortSpace&&(!allowed||sortSpace.key!==queryKey||!busy&&result)){setSortSpace(null);if(result&&!busy)return;}
  const intent=sortFocus.current;if(!intent)return;
  if(!allowed||intent.key!==queryKey||!intent.current()){sortFocus.current=null;return;}
  if(!result||busy)return;
  sortFocus.current=null;
  if(!result.enabled||!('summary'in result)||document.visibilityState!=='visible'||!document.hasFocus()||(document.activeElement!==document.body&&document.activeElement!==intent.original))return;
  const target=document.querySelector<HTMLElement>(`[data-shortfall-sort="${intent.control}"]`);
  if(target?.getClientRects().length){const rect=target.getBoundingClientRect();const top=Math.max(0,Math.min(intent.top,window.innerHeight-rect.height));const delta=rect.top-top;if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});target.focus({preventScroll:true});}
 },[result,busy,allowed,queryKey,sortSpace]);
 useEffect(()=>{if(ua.error?.status===401||ua.error?.status===403){setOrigin(null);setSnapshot(null);ua.controller.setDraft(null);}},[ua.error?.status]);
 function changeSort(sort:'asc'|'desc',control:'desktop'|'mobile'){
  const original=typeof document==='undefined'?null:document.activeElement;
  sortFocus.current=original?.getAttribute('data-shortfall-sort')===control?{key:JSON.stringify([auth.privateEpoch,{...query,sort},revision]),control,original,top:original.getBoundingClientRect().top,current:auth.capturePrivate().current}:null;
  setSortSpace({key:JSON.stringify([auth.privateEpoch,{...query,sort},revision]),height:reportHost.current?.getBoundingClientRect().height??0});
  setQuery(q=>({...q,sort}));
 }
 function begin(row:ShortfallRow,report:Report){if(!canAssign||ua.lastCommand||ua.pending)return;returnFocus.current=typeof document==='undefined'?null:document.activeElement as HTMLElement;ua.controller.abandonCommand();ua.controller.setDraft(shortfallDraft(report,row));setOrigin({row,report});}
 async function save(input?:UACreate){if(working.current||!origin||!canAssign)return;const ticket=auth.capturePrivate();working.current=true;try{const receipt=input?await ua.controller.submitTask({...input,well_ids:[origin.row.well_id]}):await ua.controller.retryCommand();if(receipt&&ticket.current()){setOrigin(null);navigate(`/work/tasks/${receipt.task_id}`);}}finally{working.current=false;}}
 function close(){if(ua.pending||ua.lastCommand)return;setOrigin(null);ua.controller.setDraft(null);}
 const report=result?.enabled&&'summary'in result?result:null;
 if(!allowed)return <Alert type="error" message="Суточный недобор недоступен"/>;
 return <main className="operating-page shortfall-page"><h1 ref={heading} tabIndex={-1}>Суточный недобор</h1><p className="shortfall-date">{query.date===shortfallYesterday()?'Вчера':'Исторический день'} · {dailyDate(query.date)} · Europe/Moscow</p>
 <div className="operating-controls shortfall-filters"><label className="operating-field">Дата · Europe/Moscow<DatePicker aria-label="Дата суточного недобора" value={dayjs(query.date)} allowClear={false} format="DD.MM.YYYY" minDate={dayjs('2000-01-01')} maxDate={dayjs(shortfallYesterday())} onChange={v=>{if(v)setQuery(q=>({...q,date:v.format('YYYY-MM-DD')}));}}/></label><label className="operating-field">ЦДНГ<Select aria-label="ЦДНГ" value={query.department_id} placeholder="Выберите ЦДНГ" options={snapshot?.data.departments.map(d=>({value:d.id,label:d.name??`ЦДНГ ID ${d.id}`}))??[]} onChange={id=>setQuery(q=>({...q,department_id:id}))} notFoundContent={busy?'Загрузка…':'Нет доступных ЦДНГ'}/></label><Button type="primary" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Показать</Button><Button disabled={busy} onClick={()=>setQuery(q=>({...q,department_id:undefined}))}>Список ЦДНГ</Button></div>
 {busy&&!sortSpace?<p role="status" aria-live="polite">Загрузка суточной сводки…</p>:null}
 {error?<Alert type="error" showIcon message={error} action={<Button onClick={()=>setRevision(n=>n+1)}>Повторить</Button>}/>:null}
 {result&&!result.enabled?<Alert type="warning" message="Суточный дебит выключен" description="Сводка и недобор недоступны в текущем режиме."/>:null}
 {result?.enabled&&'state'in result&&result.state==='selection_required'?<Alert type="info" message={result.departments.length?'Выберите ЦДНГ':'Нет доступных ЦДНГ'} description="Сводка рассчитывается только в текущей области доступа."/>:null}
 <div ref={reportHost} className="shortfall-content" hidden={!report&&sortSpace?.key!==queryKey} style={{minHeight:sortSpace?.key===queryKey?sortSpace.height:undefined}} aria-busy={busy}>{busy&&sortSpace?.key===queryKey?<p className="shortfall-sort-loading" role="status" aria-live="polite">Загрузка суточной сводки…</p>:null}{report?<ShortfallContent report={report} canAssign={canAssign&&!ua.lastCommand} busy={busy} onAssign={r=>begin(r,report)} onSort={changeSort}/>:null}</div>
 <Modal className="ua-modal shortfall-modal" title="Назначить проверку недобора" open={!!origin} footer={null} width={720} onCancel={close} afterClose={()=>{if(returnFocus.current?.isConnected)returnFocus.current.focus();else heading.current?.focus();}} closable={!ua.pending&&!ua.lastCommand} maskClosable={!ua.pending&&!ua.lastCommand} keyboard={!ua.pending&&!ua.lastCommand} destroyOnClose><div className="ua-view">{origin?<><p>Основание · {dailyDate(origin.report.date)} · Europe/Moscow · ID Pulse {origin.row.well_id}</p><p>Тестовые данные · ожидание {dailyNumber(origin.row.expected)}, факт {dailyNumber(origin.row.actual)}, недобор {dailyNumber(origin.row.gap)} м³/сут.</p>{ua.error?<Alert type="warning" message={ua.error.message}/>:null}<UATaskForm key={origin.row.well_id+origin.report.view_id} mode="create" managed fixedWell={{well_id:origin.row.well_id,number:origin.row.well_number}} draft={ua.draft} pending={ua.pending} locked={!!ua.lastCommand||!canAssign} onChange={ua.controller.setDraft} onCancel={close} onSubmit={input=>{if(!('action'in input))void save(input);}}/>{ua.lastCommand?<div className="shortfall-command-actions"><p role="status">{ua.pending?'Сохранение… Дождитесь ответа. Черновик сохранён.':ua.error?.status===409?'Конфликт. Черновик сохранён. Проверьте задание перед новой попыткой.':'Результат сохранения неизвестен. Черновик сохранён. Повторите ту же операцию, чтобы проверить результат.'}</p><Button disabled={ua.pending||!canAssign} onClick={()=>void save()}>Повторить ту же операцию</Button><Button disabled={ua.pending} onClick={()=>ua.controller.abandonCommand()}>Изменить черновик · новая операция</Button></div>:null}<small>Новое сохранение может создать ещё одно задание по этой скважине и дате.</small></>:null}</div></Modal>
 </main>;
}
