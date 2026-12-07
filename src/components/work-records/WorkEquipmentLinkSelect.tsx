import {useCallback,useState} from 'react';
import {Alert,Button,Select} from 'antd';
import {useAuth} from '../../auth/AuthProvider';
import {readEquipmentPassportHistory} from '../../api/equipmentPassports';
import type {PassportEvent,PassportSlot,PassportView} from '../../api/equipmentPassports';
import type {WorkEquipmentPatch} from '../../api/workRecords';
import type {TablePageRequest} from '../../lib/tableTransport';
import {guardTablePage} from '../../lib/tableTransport';
import {useServerTable} from '../../hooks/useServerTable';
/** Options come from typed authorized diffs; serial/model/date never create a link. */
interface WorkLinkOption {value:string;label:string;link:Pick<WorkEquipmentPatch,'target_installation_id'|'old_installation_id'|'new_installation_id'|'passport_event_id'>}
export function historicalLinkOptions(events:PassportEvent[],slot:PassportSlot):WorkLinkOption[]{
 const installations=new Map<string,WorkLinkOption>();const pairs:WorkLinkOption[]=[];
 for(const event of events){
  if(event.slot!==slot)continue;
  for(const installation of event.diff.after){
   if(installation.slot===slot&&installation.id&&installation.status!=='voided'&&!installations.has(installation.id))installations.set(installation.id,{value:`installation:${installation.id}`,label:`Существующая установка · ${installation.attributes.model??'Модель неизвестна'} · ${installation.id} (снимок истории)`,link:{target_installation_id:installation.id}});
  }
  if(event.action!=='replace')continue;
  for(const after of event.diff.after){
   if(after.slot!==slot||!after.id||!after.predecessor_id)continue;
   const before=event.diff.after.find(item=>item.id===after.predecessor_id)??event.diff.before.find(item=>item.id===after.predecessor_id);
   if(!before?.id||before.slot!==slot)continue;
   pairs.push({value:`replacement:${event.id}:${before.id}:${after.id}`,label:`Существующая замена · ${before.attributes.model??'Модель неизвестна'} → ${after.attributes.model??'Модель неизвестна'} · ${event.recorded_at}`,link:{old_installation_id:before.id,new_installation_id:after.id,passport_event_id:event.id}});
  }
 }
 return [...installations.values(),...pairs];
}
interface LinkProps {wellId:string;slot:PassportSlot;passport?:PassportView;equipment:WorkEquipmentPatch;busy:boolean;invalid:boolean;describedBy?:string;onChange:(equipment:WorkEquipmentPatch)=>void;onFailure:(error:unknown)=>void}
export function WorkEquipmentLinkSelect(props:LinkProps){
 const auth=useAuth();const allowed=auth.can('equipment_passports.read')&&auth.can('equipment_passports.history.read')&&!auth.privateBlocked;
 return allowed?<HistoryLinks {...props}/>:<WorkLinkControl {...props} history={[]} historyAllowed={false}/>;
}
function WorkLinkControl({slot,passport,equipment,busy,invalid,describedBy,onChange,history,historyAllowed,onOpen,loading=false,more}:{history:ReturnType<typeof historicalLinkOptions>;historyAllowed:boolean;onOpen?:(open:boolean)=>void;loading?:boolean;more?:import('react').ReactNode}&LinkProps){
 const candidates:WorkLinkOption[]=[...(passport?.slots??[]).filter(item=>item.slot===slot&&item.id).map(item=>({value:`installation:${item.id}`,label:`Существующая установка · ${item.attributes.model??'Модель неизвестна'} · ${item.id}`,link:{target_installation_id:item.id!}})),...history];
 const options=candidates.filter((option,index)=>candidates.findIndex(candidate=>candidate.value===option.value)===index);
 const selected=equipment.old_installation_id&&equipment.new_installation_id?`replacement:${equipment.passport_event_id}:${equipment.old_installation_id}:${equipment.new_installation_id}`:equipment.target_installation_id?`installation:${equipment.target_installation_id}`:undefined;
 return <><Select id="work-equipment-link" aria-label="Связь с паспортом" aria-invalid={invalid} aria-describedby={describedBy} value={selected} allowClear disabled={busy} options={options} placeholder="Без проверенной связи" onOpenChange={onOpen} loading={loading} onChange={value=>{
  const next={...equipment};delete next.target_installation_id;delete next.old_installation_id;delete next.new_installation_id;delete next.passport_event_id;
  const option=options.find(option=>option.value===value);onChange({...next,...option?.link});
 }} popupRender={menu=><>{menu}{more}</>}/>
 {!historyAllowed?<p>Исторические связи доступны с правом просмотра истории оборудования. Можно выбрать текущую установку или оставить документальный факт без связи.</p>:null}</>;
}
const fields:import('../../lib/tableQuery').FieldSchema<PassportEvent>[]=[{key:'slot',label:'Слот',kind:'enum',read:r=>r.slot},{key:'action',label:'Действие',kind:'enum',read:r=>r.action}];
function HistoryLinks(props:LinkProps){
 const {wellId,slot,onFailure}=props;const auth=useAuth();const [open,setOpen]=useState(false),[previous,setPrevious]=useState<PassportEvent[]>([]);
 const read=useCallback(async(request:TablePageRequest,signal:AbortSignal)=>{
  const ticket=auth.capturePrivate();try{return await guardTablePage(ticket,()=>readEquipmentPassportHistory(wellId,request,signal),signal);}catch(error){if(ticket.current()&&!signal.aborted)onFailure(error);throw error;}
 },[wellId,auth.privateEpoch,onFailure]);
 const table=useServerTable(`work-record-links.${wellId}.${slot}`,fields,read,open,{version:1,filters:[{field:'slot',op:'in',values:[slot]}],sort:[]});
 const history=historicalLinkOptions([...previous,...(table.data?.items??[])],slot);
 return <><WorkLinkControl {...props} history={history} historyAllowed onOpen={setOpen} loading={table.isFetching} more={table.data?.next_cursor?<Button disabled={table.isFetching} onMouseDown={event=>event.preventDefault()} onClick={()=>{setPrevious(items=>[...items,...(table.data?.items??[])]);table.pagination.onNext();}}>Ещё разрешённые замены</Button>:null}/>
 {table.isError?<Alert type="error" message="Не удалось загрузить разрешённые замены" action={<Button onClick={table.refresh}>Повторить</Button>}/>:null}</>;
}
