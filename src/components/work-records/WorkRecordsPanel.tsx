import {serverColumns,serverReport} from '@/lib/tableReport';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import axios from 'axios';
import {Alert,Button,Card,Empty,Space} from 'antd';
import {useLocation,useNavigate} from 'react-router-dom';
import {useAuth} from '../../auth/AuthProvider';
import {apiClient,toApiError} from '../../api/client';
import type {Well} from '../../api/types';
import * as api from '../../api/workRecords';
import type {WorkMutation,WorkRecord} from '../../api/workRecords';
import type {PassportIssue} from '../../api/equipmentPassports';
import {readEquipmentPassport} from '../../api/equipmentPassports';
import {WorkDraftController,toWorkChangeSet,workKindLabels,workErrorIssues,focusWorkControl} from '../../lib/workRecordDraft';
import {guardTablePage} from '../../lib/tableTransport';
import type {TablePageRequest} from '../../lib/tableTransport';
import type {TableQuery} from '../../lib/tableQuery';
import {useServerTable} from '../../hooks/useServerTable';
import type {EntityField} from '../common/LocalEntityTable';
import {entityColumns} from '../common/LocalEntityTable';
import {PulseTable} from '../common/PulseTable';
import {WorkRecordEditor} from './WorkRecordEditor';
import {WorkRecordHistory} from './WorkRecordHistory';
import {WorkRecordImport} from './WorkRecordImport';
import {WorkRecordDetails,WorkRecordPreview,WorkRecordReceipt,workValue} from './WorkRecordPreview';
import '../equipment/EquipmentPassport.css';
import './WorkRecords.css';
const fields:EntityField<WorkRecord>[]=[
 {key:'completed_on',label:'Окончание',kind:'date',read:r=>r.completed_on},
 {key:'kind',label:'Вид работы',kind:'enum',read:r=>r.kind,options:Object.entries(workKindLabels).map(([value,label])=>({value,label}))},
 {key:'description',label:'Описание',kind:'text',read:r=>r.description},
 {key:'performer',label:'Исполнитель',kind:'text',read:r=>r.performer},
 {key:'state',label:'Состояние',kind:'enum',read:r=>r.state,options:[{value:'recorded',label:'Внесена'},{value:'voided',label:'Аннулирована'}]},
 {key:'source_namespace',label:'Источник',column:'Описание',kind:'text',read:r=>r.source_namespace},
];
type Mode='list'|'choose'|'editor'|'import'|'detail'|'history';
export function WorkRecordsPanel({wellId}:{wellId:string}){
 const auth=useAuth(),client=useQueryClient(),location=useLocation(),navigate=useNavigate();
 const ticket=useMemo(()=>auth.capturePrivate(),[auth.privateEpoch,wellId]);
 const revoked=useRef(false);const owner=useMemo(()=>new WorkDraftController(()=>ticket.current()&&!revoked.current),[ticket]);const [state,setState]=useState(owner.state);
 const route=new URLSearchParams(location.search),sharedWorkId=route.get('work_id');
 const [mode,setLocalMode]=useState<Mode>('list'),[original,setOriginal]=useState<WorkRecord>(),[selected,setSelected]=useState([wellId]),[importMode,setImportMode]=useState<'archive_facts'|'apply_replacements'>('archive_facts'),[denied,setDenied]=useState(false);
 function setMode(next:Mode,recordId=original?.id){
  setLocalMode(next);
  if(['list','detail','history'].includes(next)&&!auth.privateBlocked){const params=new URLSearchParams(location.search);params.set('work_view',next);if(next==='list')params.delete('work_id');else if(recordId)params.set('work_id',recordId);navigate({pathname:location.pathname,search:`?${params}`,hash:location.hash},{state:location.state});}
 }
 const heading=useRef<HTMLHeadingElement>(null),errorHeading=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),urls=useRef(new Set<string>());
 const allowed=auth.mode==='local'&&auth.principal?.mechanism==='session'&&auth.principal.access_model==='rbac_v1'&&auth.can('work_records.read')&&!auth.privateBlocked&&!denied;
 const clearCaches=useCallback(()=>{const owns=(key:readonly unknown[])=>String(key[0]).startsWith('work-record')||key[0]==='table'&&String(key[1]).startsWith('work-record')||key[0]==='equipment-passport'&&key[1]===auth.privateEpoch&&key[2]===wellId;void client.cancelQueries({predicate:q=>owns(q.queryKey)});client.removeQueries({predicate:q=>owns(q.queryKey)});},[client,auth.privateEpoch,wellId]);
 const fail=useCallback((error:unknown)=>{
  if(!ticket.current()||axios.isCancel(error))return;
  const status=axios.isAxiosError(error)?error.response?.status:undefined;
  if([401,403,404].includes(status??0)){revoked.current=true;owner.reset();setOriginal(undefined);setSelected([]);setDenied(true);clearCaches();}
 },[ticket,owner,clearCaches]);
 useEffect(()=>{setState(owner.state);return owner.subscribe(()=>setState(owner.state));},[owner]);
 useEffect(()=>()=>{owner.reset();urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();},[owner]);
 useEffect(()=>{if(state.error){fail(state.error);requestAnimationFrame(()=>errorHeading.current?.focus());}},[state.error,fail]);
 useEffect(()=>{if(!state.unknown)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[state.unknown]);
 const protectedRead=useCallback(async<T,>(signal:AbortSignal,work:()=>Promise<T>)=>guardTablePage({current:()=>ticket.current()&&!revoked.current},async()=>{try{return await work();}catch(error){if(!signal.aborted)fail(error);throw error;}},signal),[ticket,fail]);
 useEffect(()=>{
  if(!allowed)return;
  if(!sharedWorkId||!['detail','history'].includes(route.get('work_view')??'')||route.get('work_view')==='history'&&!auth.can('work_records.history.read')){if(mode==='history'||mode==='detail'){setOriginal(undefined);setLocalMode('list');}return;}
  const controller=new AbortController();
  void owner.run('Читаем работу…',signal=>{const combined=AbortSignal.any([signal,controller.signal]);return protectedRead(combined,()=>api.readWorkRecord(sharedWorkId,combined));},record=>{
   if(controller.signal.aborted)return;
   if(String(record.well_id)!==wellId){owner.reset();setOriginal(undefined);setLocalMode('list');setDenied(true);return;}
   setOriginal(record);setLocalMode(route.get('work_view')==='history'?'history':'detail');
  });
  return ()=>{controller.abort();if(owner.state.pending==='Читаем работу…')owner.reset();};
 },[sharedWorkId,route.get('work_view'),wellId,allowed,owner,protectedRead]);
 const caps=useQuery({queryKey:['work-record-capabilities',auth.privateEpoch],enabled:allowed,retry:false,queryFn:({signal})=>protectedRead(signal,()=>api.readWorkCapabilities(signal))});
 const metadata=useQuery({queryKey:['work-record-well',auth.privateEpoch,wellId],enabled:allowed,retry:false,queryFn:({signal})=>protectedRead(signal,()=>apiClient.get<Well>(`/api/v1/wells/${encodeURIComponent(wellId)}`,{signal,params:{include_archived:true}}).then(r=>r.data))});
 const equipment=useQuery({queryKey:['equipment-passport',auth.privateEpoch,wellId],enabled:allowed&&auth.can('equipment_passports.read')&&(mode==='editor'||mode==='choose'),retry:false,queryFn:({signal})=>protectedRead(signal,()=>readEquipmentPassport(wellId,signal))});
 const read=useCallback((request:TablePageRequest,signal:AbortSignal)=>protectedRead(signal,()=>api.readWorkRecords(wellId,request,signal)),[wellId,protectedRead]);
 const table=useServerTable(`work-records.${wellId}`,fields,read,allowed);
 const canWrite=allowed&&auth.can('work_records.update')&&caps.data?.mode==='active'&&!!metadata.data;
 const canApply=canWrite&&auth.can('equipment_passports.read')&&auth.can('equipment_passports.update')&&!metadata.data?.archived_at;
 const canImport=canWrite&&auth.can('work_records.import'),canExport=allowed&&auth.can('work_records.export');
 const busy=!!state.pending||state.unknown||state.consumed;
 function back(){if(busy)return;const preview=state.preview;owner.reset();setMode('list');setOriginal(undefined);requestAnimationFrame(()=>{if(ticket.current())(trigger.current??heading.current)?.focus();});if(preview)void owner.run('Отменяем предпросмотр…',signal=>api.cancelWorkPreview(preview.id,signal),()=>{});}
 function start(intent:WorkMutation['intent']){
  if(!canWrite||busy||intent==='apply_replacement'&&(!canApply||!equipment.data))return;
  const id=crypto.randomUUID();owner.begin([{row_key:'manual-1',action:'create',intent,well_id:wellId,expected_revision:'0',expected_well_revision:String(metadata.data!.revision),source_namespace:`manual:${auth.principal?.account_id}`,source_record_key:id,reason:'',kind:intent==='apply_replacement'?'replacement':'maintenance',description:'',started_on:null,completed_on:null,duration_hours:null,result:null,performer:null,source_reference:null}]);setOriginal(undefined);setMode('editor');
 }
 function edit(record:WorkRecord,action:'correct'|'void'){
  if(!canWrite||busy||!record.id||record.state==='voided')return;
  owner.begin([{row_key:'manual-1',action,intent:'historical_fact',work_id:record.id,well_id:wellId,expected_revision:record.revision,expected_well_revision:String(metadata.data!.revision),source_namespace:record.source_namespace,source_record_key:record.source_record_key,reason:'',...(auth.can('equipment_passports.read')&&record.equipment&&record.effect!=='applied_replacement'?{equipment:{slot:record.equipment.slot,target_installation_id:record.equipment.target_installation_id,old_installation_id:record.equipment.old_installation_id,new_installation_id:record.equipment.new_installation_id,passport_event_id:record.equipment.passport_event_id}}:{})}]);setOriginal(record);setMode('editor');
 }
 function check(){if(!canWrite||busy||mode==='import'&&!canImport||state.conflict)return;void owner.prepare(signal=>mode==='import'?api.importWorkRecords(state.file!,signal):api.prepareWorkRecords(toWorkChangeSet(state.rows),signal));}
 function invalidateReceipt(receipt:api.WorkReceipt){if(ticket.current()){for(const row of receipt.rows){void client.invalidateQueries({queryKey:['table',`work-records.${row.work.well_id}`,auth.privateEpoch]});void client.invalidateQueries({queryKey:['work-record-detail',auth.privateEpoch,row.work.id]});void client.invalidateQueries({queryKey:['table',`work-record-history.${row.work.well_id}.${row.work.id}`,auth.privateEpoch]});}for(const well of receipt.passport?.wells??[]){void client.invalidateQueries({queryKey:['equipment-passport',auth.privateEpoch,well.well_id]});void client.invalidateQueries({queryKey:['table',`equipmenthistory-${well.well_id}`,auth.privateEpoch]});}void client.invalidateQueries({queryKey:['work-record-well',auth.privateEpoch,wellId]});}}
 function commit(ack:boolean){if(!(state.unknown?allowed&&auth.can('work_records.update'):canWrite)||mode==='import'&&!auth.can('work_records.import'))return;void owner.commit(async(input,signal)=>{const receipt=await api.commitWorkRecords(input,signal);if(!signal.aborted)invalidateReceipt(receipt);return receipt;},ack);}
 async function reread(){
  let rows:WorkMutation[]|undefined;
  await owner.run('Перечитываем сведения…',async signal=>{const [well,record,passport]=await Promise.all([apiClient.get<Well>(`/api/v1/wells/${encodeURIComponent(wellId)}`,{signal,params:{include_archived:true}}).then(r=>r.data),original?.id?api.readWorkRecord(original.id,signal):Promise.resolve(undefined),state.rows.some(row=>row.intent==='apply_replacement')?readEquipmentPassport(wellId,signal):Promise.resolve(undefined)]);return {well,record,passport};},value=>{
   client.setQueryData(['work-record-well',auth.privateEpoch,wellId],value.well);if(value.record)setOriginal(value.record);if(value.passport)client.setQueryData(['equipment-passport',auth.privateEpoch,wellId],value.passport);
   rows=state.rows.map(row=>{const replacement=row.replacement;const current=value.passport?.slots.find(item=>item.slot===replacement?.slot&&item.status==='current');return {...row,expected_well_revision:String(value.well.revision),expected_revision:value.record?.revision??row.expected_revision,replacement:replacement&&value.passport?{...replacement,expected_well_revision:value.passport.well_revision,expected_passport_revision:value.passport.revision,component_id:current?.component_id,installation_id:current?.id}:replacement};});
  });if(rows)owner.reread(rows);
 }
 async function download(template=false,query:TableQuery=table.state.query,history=false){
  if(template?!canImport:!canExport||history&&!auth.can('work_records.history.read'))return;
  await owner.run('Готовим книгу…',async signal=>{try{return await (template?api.downloadWorkTemplate({well_ids:selected,mode:importMode},signal):api.exportWorkRecords({well_ids:[wellId],mode:history?'history':'archive_facts',query},signal));}catch(error){if(axios.isAxiosError(error)&&error.response?.data instanceof Blob){try{error.response.data=JSON.parse(await error.response.data.text());}catch{/* generic error */}}throw error;}},blob=>{const url=URL.createObjectURL(blob);urls.current.add(url);try{const anchor=document.createElement('a');anchor.href=url;anchor.download='work-history.xlsx';anchor.click();}finally{URL.revokeObjectURL(url);urls.current.delete(url);}});
 }
 async function navigateIssue(issue:PassportIssue,index:number){
  if(state.preview&&!busy){const previous=state.preview;owner.returnToDraft(state.error??Object.assign(new Error('Проверьте замечания по строкам'),{issues:previous.issues}));await owner.run('Отменяем предпросмотр…',signal=>api.cancelWorkPreview(previous.id,signal),()=>{},false,true);}
  requestAnimationFrame(()=>{if(!ticket.current()||revoked.current)return;if(mode==='import')document.getElementById(`work-import-issue-${index}`)?.focus();else focusWorkControl(issue.field);});
 }
 function open(record:WorkRecord){if(!record.id||busy)return;void owner.run('Читаем работу…',signal=>api.readWorkRecord(record.id!,signal),value=>{setOriginal(value);setMode('detail',value.id);});}
 const problem=state.error?toApiError(state.error):null;const status=axios.isAxiosError(state.error)?state.error.response?.status:undefined;const issues=workErrorIssues(state.error);
 if(!allowed)return <Alert type="warning" message={denied||auth.privateBlocked?'Скважина недоступна':'Нет доступа к работам'}/>;
 return <div className="equipment-passport work-records"><h3 ref={heading} tabIndex={-1}>{mode==='list'?'':mode==='choose'?'Добавить выполненную работу':mode==='import'?'Импорт Excel':''}</h3>
 <div role="status" aria-live="polite" aria-atomic="true">{state.pending||(state.receipt?'Операция завершена':state.unknown?'Не удалось подтвердить результат операции':'')}</div>
 {state.unknown?<Alert type="warning" message="Не удалось подтвердить результат операции" description="Повторите тот же commit. Новая операция заблокирована. Обновление страницы потеряет локальный черновик; серверная квитанция сохранится."/>:null}
 {problem?<div tabIndex={-1} ref={errorHeading} role="alert"><Alert type="error" message={state.unknown?'Результат пока не подтверждён':status===409?'Данные изменились. Черновик и намерения очистки сохранены.':status===410?'Предпросмотр истёк или уже использован':problem.message} description={<>{problem.http_request_id?<p>Код обращения: {problem.http_request_id}</p>:null}{issues.map((issue,index)=><p key={index}><Button type="link" onClick={()=>navigateIssue(issue,index)}>{issue.row_key} · {issue.field} · {issue.message}</Button></p>)}</>}/></div>:null}
 {state.consumed?<Alert type="info" message="Пакет уже сохранён. Новая проверка недоступна до получения квитанции." action={state.recoveryReceiptId?<Button disabled={!!state.pending} onClick={()=>void owner.recoverReceipt(async signal=>{const receipt=await api.readWorkReceipt(state.recoveryReceiptId!,signal);if(!signal.aborted)invalidateReceipt(receipt);return receipt;})}>Открыть квитанцию</Button>:undefined}/>:null}
 {state.conflict?<Alert type="warning" message="Перед новой проверкой перечитайте сведения" action={<Button disabled={busy} onClick={()=>void reread()}>Перечитать сведения</Button>}/>:null}
 {caps.isError?<Alert type="error" message="Не удалось получить состояние функции" action={<Button onClick={()=>void caps.refetch()}>Повторить</Button>}/>:caps.data?.mode!=='active'?<Alert type="info" message={caps.data?.mode==='writes_paused'?'Запись работ и паспортные замены приостановлены':caps.data?.mode==='off'?'Журнал ещё не включён':'Проверяем доступность записи…'}/>:null}
 {metadata.data?.archived_at?<Alert type="info" message="Скважина в архиве. Документальные работы разрешены; физическая замена недоступна."/>:null}
 {state.receipt?<WorkRecordReceipt receipt={state.receipt} onBack={back}/>:state.preview?<WorkRecordPreview key={state.preview.id} preview={state.preview} busy={!!state.pending} unknown={state.unknown} onEditIssue={mode==='editor'?issue=>navigateIssue(issue,0):undefined} onRecover={()=>void owner.recoverPreview(signal=>api.readWorkPreview(state.preview!.id,signal))} onCommit={commit} onBack={()=>{if(!busy){const preview=state.preview;owner.edit(state.rows);if(preview)void owner.run('Отменяем предпросмотр…',signal=>api.cancelWorkPreview(preview.id,signal),()=>{});}}}/>:mode==='editor'&&state.rows[0]?<WorkRecordEditor row={state.rows[0]} original={original} passport={equipment.data} canEquipment={auth.can('equipment_passports.read')} busy={busy||!canWrite} blocked={state.conflict} issues={issues} onChange={row=>owner.edit([row])} onFailure={fail} onCheck={check} onBack={back}/>:mode==='choose'?<>
 <Card className="passport-surface" title="Внести выполненную работу / архивный факт"><p>Обслуживание, ремонт, осмотр, замена или другая выполненная работа. Можно внести сведения из старого документа.</p><Alert type="info" message="Текущий состав оборудования не изменится" description="Архивная замена фиксирует документальный факт и не восстанавливает цепочку установок."/><Button type="primary" disabled={!canWrite||busy} onClick={()=>start('historical_fact')}>Внести архивный факт</Button></Card>
 {canApply?<Card className="passport-surface" title="Внести замену и обновить паспорт"><p>Работа и физическая замена текущей установки сохранятся одной операцией. Перед сохранением вы увидите обе стороны замены.</p>{equipment.isError?<Alert type="error" message="Не удалось прочитать паспорт" action={<Button onClick={()=>void equipment.refetch()}>Повторить</Button>}/>:null}<Button disabled={busy||!equipment.data} onClick={()=>start('apply_replacement')}>Внести замену</Button></Card>:null}<Button disabled={busy} onClick={back}>Отмена</Button>
 </>:mode==='import'?<WorkRecordImport selected={selected} onSelection={setSelected} mode={importMode} onMode={setImportMode} file={state.file} onFile={file=>owner.edit(state.rows,file)} onCheck={check} onTemplate={()=>void download(true)} onBack={back} onFailure={fail} canApply={canApply} busy={busy||!canImport} blocked={state.conflict} issues={issues}/>:mode==='history'&&original?.id?<WorkRecordHistory workId={original.id} wellId={wellId} canExport={canExport} busy={busy} onExport={query=>void download(false,query,true)} onBack={()=>setMode('detail')} onFailure={fail}/>:mode==='detail'&&original?<Card className="passport-surface" title={`Работа ${original.id}`}><WorkRecordDetails record={original}/><dl className="passport-metadata"><dt>Автор внесения</dt><dd>{original.actor?.name??'Не указан'} · {original.actor?.account_id??'Не указан'}</dd><dt>Время записи</dt><dd>{original.recorded_at}</dd></dl><Space wrap><Button disabled={busy} onClick={back}>К списку работ</Button>{canWrite&&original.state==='recorded'?<><Button disabled={busy} onClick={()=>edit(original,'correct')}>Исправить запись</Button><Button danger disabled={busy} onClick={()=>edit(original,'void')}>Аннулировать запись</Button></>:null}{auth.can('work_records.history.read')?<Button disabled={busy} onClick={()=>setMode('history')}>История изменений</Button>:null}{auth.can('equipment_passports.read')?<Button onClick={()=>{const query=new URLSearchParams(location.search);query.set('tab','equipment');navigate({pathname:location.pathname,search:`?${query}`,hash:location.hash},{state:location.state});}}>Текущий паспорт</Button>:null}</Space></Card>:<>
 <p>Выполненные работы и документальные сведения. Текущий состав — во вкладке «Оборудование».</p><Space wrap>{canWrite?<Button ref={trigger} type="primary" disabled={busy} onClick={()=>setMode('choose')}>Добавить работу</Button>:null}{canImport?<Button disabled={busy} onClick={()=>setMode('import')}>Импорт Excel</Button>:null}{canExport?<Button disabled={busy} onClick={()=>void download()}>Экспорт Excel</Button>:null}</Space>
 <Card className="passport-surface work-list"><PulseTable exportSpec={serverReport<WorkRecord>('workrecords',{well_id:wellId},canExport)} rowActions={r=>[{key:'open',label:'Открыть',disabled:busy,disabledReason:'Завершите текущую операцию',onClick:()=>open(r)}]} selectionLink={auth.can('work_records.read')?table.state.selectionLink:undefined} mode="server" showCursorPage schema={{fields,defaultSort:[],rowId:row=>row.id!}} query={table.state.query} onQueryChange={table.state.setQuery} page={table.data??{items:[],next_cursor:null}} pagination={table.pagination} loading={table.isFetching} error={table.isError?'Не удалось загрузить работы':undefined} onRefresh={table.refresh} refreshing={table.isFetching} refreshDisabled={table.refreshDisabled} emptyText={<Empty description={table.state.query.filters.length?'По фильтрам ничего не найдено':'Работы ещё не внесены'}/>} columns={entityColumns<WorkRecord>(serverColumns<WorkRecord>([{key:'completed_on',title:'Окончание',render:(_,row)=>workValue('completed_on',row.completed_on)},{key:'kind',title:'Вид работы',render:(_,row)=>workKindLabels[row.kind]},{key:'description',title:'Описание',filterKey:'description',sortKey:'description',dataIndex:'description'},{key:'source_namespace',title:'Источник',filterKey:'source_namespace',sortKey:false,render:(_,row)=>row.source_namespace??'—'},{key:'performer',title:'Исполнитель',render:(_,row)=>row.performer??'Не указан'},{key:'state',title:'Состояние',render:(_,row)=>workValue('state',row.state)}],['completed_on', 'kind', 'description', false, 'performer', 'state']),fields)}/></Card>
 <p>Сортировка и фильтры находятся в заголовках колонок. Экспорт включает всю доступную выборку, до 1000 записей.</p><Alert type="info" message="Архив до включения журнала может быть неполным" description={<>Производные записи новых паспортных замен появляются после включения функции. Старые события автоматически не перенесены.{caps.data?.activated_at?<p>Включено: {caps.data.activated_at}</p>:null}</>}/>
 </>}
 </div>;
}
