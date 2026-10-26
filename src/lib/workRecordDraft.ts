import type {WorkMutation,WorkPreview,WorkReceipt} from '../api/workRecords.ts';
import {createPassportDraft,toPassportChangeSet} from './equipmentPassportDraft.ts';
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
 async run<T>(label:string,work:(signal:AbortSignal)=>Promise<T>,accept:(value:T)=>void,commit=false){
  if(this.state.pending||!this.current())return;
  const generation=++this.generation;const controller=new AbortController();this.controller=controller;this.update({pending:label,error:null});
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
  const row={...original};
  for(const field of ['well_id','work_id','expected_revision','expected_well_revision'] as const){const value=row[field];if(value!==undefined&&(typeof value!=='string'||!/^(0|[1-9]\d*)$/.test(value)||BigInt(value)>9223372036854775807n||(!field.startsWith('expected_')&&value==='0')))throw new Error('Некорректный точный ID / revision');}
  if(row.duration_hours!==undefined&&row.duration_hours!==null){const value=row.duration_hours.trim().replace(',','.');if(!/^\d+(?:\.\d+)?$/.test(value))throw new Error('Укажите длительность числом или отметьте неизвестное значение');row.duration_hours=value;}
  for(const field of ['started_on','completed_on'] as const)if(row[field]!==undefined&&row[field]!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(row[field]))throw new Error('Укажите дату или отметьте неизвестную дату');
  if(row.action==='create'&&row.source_namespace.startsWith('passport:'))throw new Error('Источник passport: зарезервирован сервером');
  if(row.replacement){
   const replacement=toPassportChangeSet(createPassportDraft([{...row.replacement,replacement_on:row.completed_on,source_reference:row.source_reference??''}])).rows[0];
   delete replacement.replacement_on;row.replacement=replacement;
  }
  return row;
 })};
}
export function workPreviewRows(preview:WorkPreview){return preview.commands.rows.map(command=>({ ...command,diff:preview.work_diff.find(diff=>diff.row_key===command.row_key),issues:preview.issues.filter(issue=>issue.row_key===command.row_key)}));}
export const workContentLabels:Record<string,string>={kind:'Вид',description:'Описание',started_on:'Начало',completed_on:'Окончание',duration_hours:'Длительность, ч',performer:'Исполнитель работы',result:'Результат',source_reference:'Документ',state:'Состояние записи',effect:'Связь с паспортом',source_namespace:'Источник',source_record_key:'Ключ источника',revision:'Редакция',origin:'Происхождение',input_channel:'Способ внесения'};
