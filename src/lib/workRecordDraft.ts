import type {WorkMutation,WorkPreview,WorkReceipt} from '../api/workRecords.ts';
import {createPassportDraft,toPassportChangeSet,PassportDraftValidationError} from './equipmentPassportDraft.ts';
export const workKindLabels={maintenance:'Обслуживание',repair:'Ремонт',inspection:'Осмотр',replacement:'Замена',other:'Другая работа'};
export const PASSPORT_PRESERVED='Запись работы аннулирована. Замена в паспорте сохранена';
export interface WorkDraftState {rows:WorkMutation[];file:File|null;preview:WorkPreview|null;receipt:WorkReceipt|null;key:string|null;pending:string;unknown:boolean;conflict:boolean;consumed:boolean;recoveryReceiptId:string|null;error:unknown}
const empty=():WorkDraftState=>({rows:[],file:null,preview:null,receipt:null,key:null,pending:'',unknown:false,conflict:false,consumed:false,recoveryReceiptId:null,error:null});
/** Единственный memory owner операции. Abort не означает rollback отправленного commit. */
export class WorkDraftController {
 state=empty();
 private listeners=new Set<()=>void>();
 private generation=0;
 private controller:AbortController|null=null;
 private current:()=>boolean;
 private commitInput:{preview_id:string;digest:string;idempotency_key:string;acknowledge_warnings:boolean}|null=null;
 constructor(current:()=>boolean=()=>true){this.current=current;}
 subscribe(listener:()=>void){this.listeners.add(listener);return()=>{this.listeners.delete(listener);};}
 private update(patch:Partial<WorkDraftState>){this.state={...this.state,...patch};this.listeners.forEach(listener=>listener());}
 reset(){this.commitInput=null;this.generation++;this.controller?.abort();this.controller=null;this.state=empty();this.listeners.forEach(listener=>listener());}
 begin(rows:WorkMutation[]){if(this.state.pending||this.state.unknown||this.state.consumed)return;this.commitInput=null;this.update({...empty(),rows});}
 edit(rows:WorkMutation[],file:File|null=this.state.file){if(this.state.pending||this.state.unknown||this.state.consumed)return;this.commitInput=null;this.update({rows,file,preview:null,receipt:null,key:null,error:null});}
 reread(rows:WorkMutation[]){if(this.state.pending||this.state.unknown||this.state.consumed)return;this.update({rows,conflict:false,preview:null,key:null,error:null});}
 async run<T>(label:string,work:(signal:AbortSignal)=>Promise<T>,accept:(value:T)=>void,commit=false,preserveError=false){
  if(this.state.pending||!this.current())return;
  const generation=++this.generation;const controller=new AbortController();this.controller=controller;this.update({pending:label,...(preserveError?{}:{error:null})});
  const live=()=>generation===this.generation&&!controller.signal.aborted&&this.current();
  try{const value=await work(controller.signal);if(live())accept(value);}
  catch(error){if(live()){
   const status=(error as {response?:{status?:number}})?.response?.status;
   if([401,403,404].includes(status??0)){this.reset();this.update({error});}
   else if(commit&&![400,409,410,422].includes(status??0))this.update({unknown:true,error});
   else if((error as {response?:{data?:{code?:string}}})?.response?.data?.code==='preview_consumed'){
    const receipt=(error as {response?:{data?:{detail?:{receipt_id?:unknown}}}}).response?.data?.detail?.receipt_id;
    this.commitInput=null;this.update({error,consumed:true,recoveryReceiptId:typeof receipt==='string'&&/^[1-9]\d*$/.test(receipt)&&BigInt(receipt)<=9223372036854775807n?receipt:null,preview:null,key:null,unknown:false});
   }
   else if(!commit&&this.state.unknown)this.update({error});
   else if(status===409){this.commitInput=null;this.update({error,conflict:true,preview:null,key:null,unknown:false});}
   else if(status===410){this.commitInput=null;this.update({error,preview:null,key:null,unknown:false});}
   else this.update({error});
  }}finally{if(live()){this.controller=null;this.update({pending:''});}}
 }
 async prepare(work:(signal:AbortSignal)=>Promise<WorkPreview>){if(this.state.conflict||this.state.unknown||this.state.consumed)return;await this.run('Проверяем изменения…',work,preview=>{this.commitInput=null;this.update({preview,key:crypto.randomUUID(),receipt:null});});}
 returnToDraft(error:unknown=this.state.error){if(this.state.pending||this.state.unknown||this.state.consumed)return;this.commitInput=null;this.update({preview:null,key:null,receipt:null,error});}
 async recoverPreview(work:(signal:AbortSignal)=>Promise<WorkPreview>){await this.run('Проверяем состояние пакета…',work,preview=>this.update({preview}));}
 async recoverReceipt(work:(signal:AbortSignal)=>Promise<WorkReceipt>){await this.run('Читаем квитанцию…',work,receipt=>this.update({receipt,preview:null,unknown:false,consumed:false,recoveryReceiptId:null}));}
 async commit(work:(input:{preview_id:string;digest:string;idempotency_key:string;acknowledge_warnings:boolean},signal:AbortSignal)=>Promise<WorkReceipt>,ack:boolean){
  const {preview,key}=this.state;if(!preview||!key)return;
  const input=this.commitInput??{preview_id:preview.id,digest:preview.digest,idempotency_key:key,acknowledge_warnings:ack};this.commitInput=input;
  await this.run('Сохраняем работу и замену…',signal=>work(input,signal),receipt=>this.update({receipt,preview:null,unknown:false}),true);
 }
}
export function toWorkChangeSet(rows:WorkMutation[]):import('../api/workRecords.ts').WorkChangeSet {
 return {schema_version:'work-history-v1',rows:rows.map(original=>{
  const row={...original};const invalid=(field:string,message:string):never=>{throw new PassportDraftValidationError(row.row_key,field,message);};
  for(const field of ['well_id','work_id','expected_revision','expected_well_revision'] as const){const value=row[field];if(value!==undefined&&(typeof value!=='string'||!/^(0|[1-9]\d*)$/.test(value)||BigInt(value)>9223372036854775807n||(!field.startsWith('expected_')&&value==='0')))invalid(field,'Некорректный точный ID / revision');}
  if(row.duration_hours!==undefined&&row.duration_hours!==null){const value=row.duration_hours.trim().replace(',','.');if(!/^\d+(?:\.\d+)?$/.test(value))invalid('duration_hours','Укажите длительность числом или отметьте неизвестное значение');row.duration_hours=value;}
  // Native date controls report '' during partial typing. It is not explicit unknown.
  for(const field of ['started_on','completed_on'] as const){
   if(row.action==='correct'&&row[field]==='')delete row[field];
   else if(row[field]!==undefined&&row[field]!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(row[field]))invalid(field,'Укажите дату или отметьте неизвестную дату');
  }
  if(row.action==='create'&&row.source_namespace.startsWith('passport:'))invalid('source_namespace','Источник passport: зарезервирован сервером');
  if(row.replacement){
   const replacement=toPassportChangeSet(createPassportDraft([{...row.replacement,replacement_on:row.completed_on,source_reference:row.source_reference??''}])).rows[0];
   delete replacement.replacement_on;row.replacement=replacement;
  }
  return row;
 })};
}
export function workPreviewRows(preview:WorkPreview){return preview.commands.rows.map(command=>({ ...command,diff:preview.work_diff.find(diff=>diff.row_key===command.row_key),issues:preview.issues.filter(issue=>issue.row_key===command.row_key)}));}
export const workContentLabels:Record<string,string>={kind:'Вид',description:'Описание',started_on:'Начало',completed_on:'Окончание',duration_hours:'Длительность, ч',performer:'Исполнитель работы',result:'Результат',source_reference:'Документ',state:'Состояние записи',effect:'Связь с паспортом',source_namespace:'Источник',source_record_key:'Ключ источника',revision:'Редакция',origin:'Происхождение',input_channel:'Способ внесения'};
/** Closed UI field map: private row keys/field values never become URL fragments. */
export function workFieldTarget(field:string|null|undefined):{controlId:string;disclosure?:string}{
 const raw=field??'';const name=raw.replace(/^replacement\./,'');
 if(['replacement_on','removed_on','installed_on'].includes(name))return {controlId:'work-completed_on'};
 if(Object.hasOwn(importAttributeNames,name))return {controlId:`work-new-${name}`};
 if(name==='slot'||raw==='equipment.slot')return {controlId:'work-slot',disclosure:'work-equipment-details'};
 if(raw==='equipment'||/^equipment\.(target_installation_id|old_installation_id|new_installation_id|passport_event_id)$/.test(raw))return {controlId:'work-equipment-link',disclosure:'work-equipment-details'};
 if(/^equipment\.(old_model|old_serial|new_model|new_serial)$/.test(raw))return {controlId:`work-equipment-${raw.slice(10)}`,disclosure:'work-equipment-details'};
 if(['source_namespace','source_record_key'].includes(raw))return {controlId:`work-${raw}`,disclosure:'work-source-details'};
 if(['kind','description','started_on','completed_on','duration_hours','performer','result','source_reference','reason'].includes(raw))return {controlId:`work-${raw}`};
 if(name==='change_reason')return {controlId:'work-reason'};
 return {controlId:'work-editor-heading'};
}
const importAttributeNames={model:true,manufacturer:true,serial_number:true,pump_nominal_flow_m3_day:true,pump_nominal_head_m:true,pump_stage_count:true,motor_rated_power_kw:true,motor_rated_voltage_v:true,motor_rated_current_a:true,motor_nominal_frequency_hz:true,control_rated_power_kw:true,control_rated_voltage_v:true,control_rated_current_a:true,control_output_frequency_min_hz:true,control_output_frequency_max_hz:true};
export function focusWorkControl(field:string|null|undefined,root:Pick<Document,'getElementById'>=document){
 const target=workFieldTarget(field);const disclosure=root.getElementById(target.disclosure??'');if(disclosure?.tagName==='DETAILS')(disclosure as HTMLDetailsElement).open=true;
 const control=root.getElementById(target.controlId)??root.getElementById('work-editor-heading');
 if(control){let ancestor=control.parentElement;while(ancestor){if(ancestor.tagName==='DETAILS')(ancestor as HTMLDetailsElement).open=true;ancestor=ancestor.parentElement;}control.focus();}
}
export function workErrorIssues(error:unknown):import('../api/equipmentPassports.ts').PassportIssue[]{
 const value=error as {issues?:unknown;response?:{data?:{detail?:{issues?:unknown}}}}|null;
 const issues=value?.issues??value?.response?.data?.detail?.issues;
 return Array.isArray(issues)?issues.filter((issue):issue is import('../api/equipmentPassports.ts').PassportIssue=>typeof issue?.row_key==='string'&&(issue.field==null||typeof issue.field==='string')&&typeof issue.message==='string'&&(issue.severity==='error'||issue.severity==='warning')):[];
}
