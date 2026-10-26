import {apiClient} from './client';
import {getTablePage} from './table';
import type {TablePageRequest} from '../lib/tableTransport';
import type {TableQuery} from '../lib/tableQuery';
import type {PassportActor,PassportCommitInput,PassportDiff,PassportIssue,PassportMutation,PassportReceipt,PassportSlot} from './equipmentPassports';
export type WorkKind='maintenance'|'repair'|'inspection'|'replacement'|'other';
export interface WorkContent {kind:WorkKind;description:string;started_on:string|null;completed_on:string|null;duration_hours:string|null;result:string|null;performer:string|null;source_reference:string|null}
export interface WorkEquipment {slot:PassportSlot;target_installation_id?:string;old_installation_id?:string;new_installation_id?:string;passport_event_id?:string;old_model:string|null;old_serial:string|null;new_model:string|null;new_serial:string|null;applied_snapshot?:PassportDiff}
export type WorkEquipmentPatch=Pick<WorkEquipment,'slot'|'target_installation_id'|'old_installation_id'|'new_installation_id'|'passport_event_id'>&Partial<Pick<WorkEquipment,'old_model'|'old_serial'|'new_model'|'new_serial'>>;
export interface WorkRecord extends WorkContent {id?:string;well_id:string;revision:string;state:'recorded'|'voided';source_namespace:string;source_record_key:string;origin:string;effect:'none'|'existing_installation'|'existing_replacement'|'applied_replacement';equipment?:WorkEquipment;equipment_redacted:boolean;recorded_at:string;actor:PassportActor|null;input_channel:'manual'|'excel'}
export interface WorkMutation extends Partial<WorkContent> {row_key:string;action:'create'|'correct'|'void';intent:'historical_fact'|'apply_replacement';work_id?:string;expected_revision:string;well_id:string;expected_well_revision:string;source_namespace:string;source_record_key:string;equipment?:WorkEquipmentPatch;replacement?:PassportMutation;reason:string}
export interface WorkChangeSet {schema_version:'work-history-v1';rows:WorkMutation[]}
export interface WorkDiff {row_key:string;before:WorkRecord|null;after:WorkRecord}
export interface WorkPreview {id:string;digest:string;expires_at:string;generation:string;commands:WorkChangeSet;work_diff:WorkDiff[];passport_diff:PassportDiff[];issues:PassportIssue[];changed_count:number;unchanged_count:number}
export interface WorkReceiptRow {row_key:string;work:WorkRecord;passport_preserved:boolean}
export interface WorkReceipt {id:string;request_id:string;recorded_at:string;actor:PassportActor;input_channel:'manual'|'excel';changed_count:number;unchanged_count:number;rows:WorkReceiptRow[];passport?:PassportReceipt}
export interface WorkEvent {id:string;work_id:string;revision:string;recorded_at:string;actor:PassportActor;reason:string;action:string;before:WorkRecord|null;after:WorkRecord;receipt_id?:string;provenance:{source:string;source_file_sha256:string|null;template_version:string|null;source_row:{row_key:string;sheet:string;index:number}|null}}
export interface WorkCapabilities {mode:'off'|'active'|'writes_paused';generation:string;activation_id:string|null;activated_at:string|null}
export interface WorkExportRequest {well_ids:string[];mode:'archive_facts'|'apply_replacements'|'history';query?:TableQuery}
const ROOT='/api/v1/work-records';
export const readWorkCapabilities=(signal?:AbortSignal)=>apiClient.get<WorkCapabilities>(`${ROOT}/capabilities`,{signal}).then(r=>r.data);
export const readWorkRecords=(wellId:string,request:TablePageRequest,signal?:AbortSignal)=>getTablePage<WorkRecord>(`/api/v1/wells/${encodeURIComponent(wellId)}/work-records`,request,signal);
export const readWorkRecord=(id:string,signal?:AbortSignal)=>apiClient.get<WorkRecord>(`${ROOT}/${encodeURIComponent(id)}`,{signal}).then(r=>r.data);
export const readWorkHistory=(id:string,request:TablePageRequest,signal?:AbortSignal)=>getTablePage<WorkEvent>(`${ROOT}/${encodeURIComponent(id)}/history`,request,signal);
export const prepareWorkRecords=(input:WorkChangeSet,signal?:AbortSignal)=>apiClient.post<WorkPreview>(`${ROOT}/previews`,input,{signal}).then(r=>r.data);
export function importWorkRecords(file:File,signal?:AbortSignal){const body=new FormData();body.append('file',file);return apiClient.post<WorkPreview>(`${ROOT}/import/previews`,body,{signal,headers:{'Content-Type':undefined}}).then(r=>r.data);}
export const cancelWorkPreview=(id:string,signal?:AbortSignal)=>apiClient.delete(`${ROOT}/previews/${encodeURIComponent(id)}`,{signal}).then(()=>undefined);
export const readWorkPreview=(id:string,signal?:AbortSignal)=>apiClient.get<WorkPreview>(`${ROOT}/previews/${encodeURIComponent(id)}`,{signal}).then(r=>r.data);
export const commitWorkRecords=(input:PassportCommitInput,signal?:AbortSignal)=>apiClient.post<WorkReceipt>(`${ROOT}/previews/${encodeURIComponent(input.preview_id)}/commit`,{digest:input.digest,acknowledge_warnings:input.acknowledge_warnings},{signal,headers:{'Idempotency-Key':input.idempotency_key}}).then(r=>r.data);
export const readWorkReceipt=(id:string,signal?:AbortSignal)=>apiClient.get<WorkReceipt>(`${ROOT}/receipts/${encodeURIComponent(id)}`,{signal}).then(r=>r.data);
const blobOptions=(signal?:AbortSignal)=>({signal,responseType:'blob' as const,transformResponse:[(value:Blob)=>value]});
export const downloadWorkTemplate=(input:WorkExportRequest,signal?:AbortSignal)=>apiClient.post<Blob>(`${ROOT}/template`,input,blobOptions(signal)).then(r=>r.data);
export const exportWorkRecords=(input:WorkExportRequest,signal?:AbortSignal)=>apiClient.post<Blob>(`${ROOT}/export`,input,blobOptions(signal)).then(r=>r.data);
