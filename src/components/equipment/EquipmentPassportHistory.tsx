import {HistoryActorName} from '@/components/common/HistoryActorName';
import {NavigationAction} from '../common/NavigationAction';
import {formatRecordTime} from '@/lib/displayTime';
import {serverColumns,serverReport} from '@/lib/tableReport';
import {useCallback,useEffect,useState} from 'react';
import {Button,Card,Space} from 'antd';
import {useAuth} from '../../auth/AuthProvider';
import {readEquipmentPassportHistory} from '../../api/equipmentPassports';
import type {PassportAction,PassportEvent,PassportInstallation} from '../../api/equipmentPassports';
import type {TablePageRequest} from '../../lib/tableTransport';
import type {TableQuery} from '../../lib/tableQuery';
import type {EntityField} from '../common/LocalEntityTable';
import {entityColumns} from '../common/LocalEntityTable';
import {useServerTable} from '../../hooks/useServerTable';
import {PulseTable} from '../common/PulseTable';
import {actionLabel,slotLabel} from '../../lib/equipmentPassportDraft';
import {PassportFullDiff} from './EquipmentPassportPreview';
const fields:EntityField<PassportEvent>[]=[
 {key:'recorded_at',label:'Дата',column:'Дата',kind:'datetime',read:event=>event.recorded_at,primary:true},
 {key:'actor_name',label:'Автор',column:'Автор',kind:'text',read:event=>event.actor.name},
 {key:'source',label:'Источник',column:'Источник',kind:'enum',read:event=>event.source,options:[{value:'manual',label:'Вручную'},{value:'excel',label:'Excel'}]},
 {key:'slot',label:'Слот',column:'Слот',kind:'enum',read:event=>event.slot,options:Object.entries(slotLabel).map(([value,label])=>({value,label}))},
 {key:'action',label:'Действие',column:'Действие',kind:'enum',read:event=>event.action,options:Object.entries(actionLabel).map(([value,label])=>({value,label}))},
 {key:'changes',label:'Изменения',column:'Изменения',kind:'text',read:event=>JSON.stringify(event.diff)},
 {key:'reason',label:'Причина',column:'Причина',kind:'text',read:event=>event.reason},
];
const initialQuery:TableQuery={version:1,filters:[],sort:[]};
export function EquipmentPassportHistory({wellId,canUpdate,canExport,onBack,onEdit,onFailure,onReadyChange}:{wellId:string;canUpdate:boolean;canExport:boolean;onBack:()=>void;onEdit:(action:PassportAction,target:PassportInstallation,linked?:string)=>void;onFailure:(error:unknown)=>void;onReadyChange?:(ready:boolean)=>void}){
 const auth=useAuth();const [selected,setSelected]=useState<PassportEvent>();
 const read=useCallback(async(request:TablePageRequest,signal:AbortSignal)=>{try{return await readEquipmentPassportHistory(wellId,request,signal);}catch(error){if(!signal.aborted)onFailure(error);throw error;}},[wellId,onFailure]);
 const table=useServerTable(`equipmenthistory-${wellId}`,fields,read,auth.can('equipment_passports.history.read'),initialQuery);
 const ready=auth.can('equipment_passports.history.read')&&!auth.privateBlocked&&!table.refreshDisabled&&table.data!==undefined&&!table.isLoading&&!table.isError;
 useEffect(()=>()=>onReadyChange?.(false),[onReadyChange]);
 useEffect(()=>{onReadyChange?.(ready);},[ready,onReadyChange]);
 return <><NavigationAction direction="back" onClick={onBack}>Актуальное</NavigationAction>
 <Card className="passport-surface" title="История оборудования">
  <p>Время записи — МСК (UTC+03:00). Фильтры выполняются сервером по всей доступной истории. Фильтр по автору использует имя в записи. Редакция — справочное значение. Экспорт: не более 1000 событий.</p>
  {table.notice?<p role="status">{table.notice}</p>:null}
  <PulseTable<PassportEvent> scroll={{x:'max-content'}} exportSpec={serverReport('equipmenthistory',{well_id:wellId},canExport)} rowActions={r=>[{key:'open',label:'Открыть',onClick:()=>setSelected(r)}]} selectionLink={auth.can('equipment_passports.history.read')?table.state.selectionLink:undefined} mode="server" showCursorPage schema={{fields,defaultSort:initialQuery.sort,rowId:event=>event.id}} query={table.state.query} onQueryChange={table.state.setQuery} page={table.data??{items:[],next_cursor:null}} pagination={table.pagination} onRefresh={table.refresh} refreshing={table.isFetching} refreshDisabled={table.refreshDisabled} loading={table.isFetching} error={table.isError?'Не удалось загрузить историю':undefined}
   columns={entityColumns<PassportEvent>(serverColumns<PassportEvent>([
    {key:'recorded_at',title:'Дата',render:(_,event)=>formatRecordTime(event.recorded_at)},
    {key:'actor_name',title:'Автор',render:(_,event)=><HistoryActorName accountId={event.actor.account_id} name={event.actor.name}/>},
    {key:'source',title:'Источник',render:(_,event)=>event.source},
    {key:'slot',title:'Слот',render:(_,event)=>slotLabel[event.slot]},
    {key:'action',title:'Действие',render:(_,event)=>actionLabel[event.action]},
    {key:'changes',title:'Изменения',render:(_,event)=><span>{event.diff.before.length} → {event.diff.after.length} эпизодов</span>},
    {key:'reason',title:'Причина',render:(_,event)=>event.reason||'Причина не указана'},
    {key:'revision',title:'Редакция',render:(_,event)=>event.revision},
   ],['time',false,false,'slot-action',false,'changes-reason',false,'revision']),fields)}/>
 </Card>{selected?<Card className="passport-surface" title={`Событие ${selected.id} · исходная запись сохранена`}>
  <dl className="passport-metadata"><dt>Способ ввода</dt><dd>{selected.source}</dd><dt>Автор</dt><dd><HistoryActorName accountId={selected.actor.account_id} name={selected.actor.name}/> · {selected.actor.account_id}</dd><dt>Время</dt><dd>{selected.recorded_at}</dd><dt>Причина</dt><dd>{selected.reason||'Не указана'}</dd><dt>Документ</dt><dd>{selected.source_reference??'Не указан'}</dd><dt>Квитанция</dt><dd>{selected.receipt_id??'Неизвестно'}</dd><dt>SHA-256</dt><dd>{selected.source_file_sha256??'Не указан'}</dd><dt>Шаблон</dt><dd>{selected.template_version??'Неизвестно'}</dd><dt>Строка источника</dt><dd>{selected.source_row?`${selected.source_row.sheet}, строка ${selected.source_row.index} · ${selected.source_row.row_key}`:'Не указана'}</dd></dl>
  <PassportFullDiff diff={selected.diff}/>
  {canUpdate?selected.diff.after.filter(target=>target.id&&target.component_id&&target.status!=='voided').map(target=>{
   const successor=selected.diff.after.find(installation=>installation.predecessor_id===target.id);
   return <Space wrap key={target.id}><span>Установка {target.id}</span><Button type="link" onClick={()=>onEdit('correct',target,successor?.id??undefined)}>Исправить запись</Button><Button danger type="link" onClick={()=>onEdit('void',target)}>Аннулировать запись</Button></Space>;
  }):null}
 </Card>:null}</>;
}
