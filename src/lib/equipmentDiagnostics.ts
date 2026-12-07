import type {DiagnosticResult, EquipmentDiagnostics, EquipmentView} from '../api/equipmentDiagnostics.ts';
export const EQUIPMENT_POLICY_SHA='76f5ff6ba1c75b4d78b27f89a0d7597c3cdb9eef5bed86e402111e441b97f152';
export const EQUIPMENT_PREPROCESS_SHA='624bbb879adb6f4b79935588a9c286feae5a7d80de6798e69c574ad596dfc7d8';
const digest=(s:unknown):string|null=>typeof s==='string'&&/^(sha256:)?[0-9a-f]{64}$/.test(s)?s.replace(/^sha256:/,''):null;
const sameDigest=(a:unknown,b:unknown)=>digest(a)!==null&&digest(a)===digest(b);
const finite=(v:unknown)=>v==null||typeof v==='number'&&Number.isFinite(v);
const count=(n:unknown,total:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=total;
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
/** UTC RFC3339Nano. Date handles whole seconds only; the fraction is retained as bigint. */
export function diagnosticInstant(value:unknown,legacyTimeline=false):bigint|null {
 if(typeof value!=='string'||value.length>64)return null;
 const text=legacyTimeline&&/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d{1,9})?$/.test(value)?value.replace(' ','T')+'Z':value;
 const m=/^(\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)(?:\.(\d{1,9}))?(Z|\+00:00)$/.exec(text);
 if(!m||m[1].startsWith('0000'))return null;
 const seconds=Date.parse(m[1]+'Z');
 if(!Number.isFinite(seconds)||new Date(seconds).toISOString().slice(0,19)!==m[1])return null;
 return BigInt(seconds)*1000000n+BigInt((m[2]??'').padEnd(9,'0'));
}
const sameInstant=(a:unknown,b:unknown)=>diagnosticInstant(a)!==null&&diagnosticInstant(a)===diagnosticInstant(b);
function validShape(d:EquipmentDiagnostics,r:DiagnosticResult,commitment?:string|null):boolean {
 const p=r.provenance,i=d.identity,s=d.sampling;
 if(d.schema_version!=='equipment_diagnostics_v1'||d.source_kind!=='deterministic_rule'||typeof d.policy_id!=='string'||! /^[A-Za-z0-9_/-]{1,128}$/.test(d.policy_id)||!digest(d.policy_sha256)||!digest(d.preprocessing_recipe_sha256)||!object(i)||!object(s)||!p)return false;
 if(!sameDigest(i.input_sha256,p.input_sha256)||!sameDigest(i.source_manifest_sha256,p.source_manifest_sha256)||(commitment!=null&&!sameDigest(i.input_sha256,commitment)))return false;
 if((i.input_snapshot_id??null)!==(p.input_snapshot_id??null)||(i.input_snapshot_id!=null&&(typeof i.input_snapshot_id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(i.input_snapshot_id))))return false;
 if(!['uploaded_file','cohort_snapshot'].includes(p.input_kind)||!['raw_csv','canonical_csv'].includes(i.input_kind))return false;
 if(i.input_kind==='raw_csv'&&(p.input_kind!=='uploaded_file'||i.input_snapshot_id!=null)||i.input_kind==='canonical_csv'&&i.input_snapshot_id==null)return false;
 const end=diagnosticInstant(i.window_end),start=diagnosticInstant(i.window_start),computed=diagnosticInstant(i.computed_at),latest=r.timeline?.at(-1)?.window_end;
 if(end===null||start===null||computed===null||end-start!==172800000000000n||computed<end||!sameInstant(i.as_of,i.window_end)||!sameInstant(i.computed_at,p.computed_at)||diagnosticInstant(latest,true)!==end||p.as_of!=null&&!sameInstant(p.as_of,i.window_end))return false;
 const first=diagnosticInstant(s.observed_start),last=diagnosticInstant(s.observed_end),total=s.total_rows;
 if(!Number.isSafeInteger(total)||total<=0||s.denominator!=='processed_rows'||first===null||last===null||first<start||last<first||last>end)return false;
 if(!finite(s.min_interval_seconds)||!finite(s.max_interval_seconds)||(s.min_interval_seconds??0)<0||(s.max_interval_seconds??0)<0||s.min_interval_seconds!=null&&(s.max_interval_seconds==null||s.min_interval_seconds>s.max_interval_seconds))return false;
 if(!Array.isArray(d.equipment)||d.equipment.length!==2||!Array.isArray(d.quality)||d.quality.length!==1)return false;
 for(const [index,f] of d.equipment.entries()) {
  if(!object(f)||!['valid','unavailable'].includes(f.assessment_validity)||!['OK','WARN','ALARM','SKIP'].includes(f.severity))return false;
  if(index===0){
   const v=f.insulation;
   if(f.detector_id!=='insulation_rule/v1'||f.stable_code!=='insulation_resistance'||!object(v)||f.vfd!=null||v.total_rows!==total||!count(v.valid_r_rows,total)||!count(v.valid_i_rows,total)||!finite(v.min_r_kohm)||!finite(v.max_i_disbalance_percent))return false;
   if(f.assessment_validity==='valid'&&(v.valid_r_rows===0||v.min_r_kohm==null))return false;
  }else{
   const v=f.vfd;
   if(f.detector_id!=='vfd_network_rule/v1'||f.stable_code!=='vfd_network_imbalance'||!object(v)||f.insulation!=null||v.total_rows!==total||typeof v.voltage_available!=='boolean'||typeof v.phase_available!=='boolean'||!count(v.valid_u_rows,total)||!count(v.valid_phase_rows,total))return false;
   if(![v.max_u_percent,v.max_phase_ratio,v.frac_u_above_10,v.frac_u_above_5,v.frac_phase_above_0_10].every(finite))return false;
   if(v.voltage_available&&(v.valid_u_rows===0||v.max_u_percent==null)||v.phase_available&&(v.valid_phase_rows===0||v.max_phase_ratio==null))return false;
   for(const [n,valid,fraction] of [[v.u_above_10_rows,v.valid_u_rows,v.frac_u_above_10],[v.u_above_5_rows,v.valid_u_rows,v.frac_u_above_5],[v.phase_above_0_10_rows,v.valid_phase_rows,v.frac_phase_above_0_10]]){
    if(!count(n,valid as number)||valid===0&&fraction!=null||Number(valid)>0&&(fraction==null||Math.abs(Number(fraction)-Number(n)/total)>1e-12))return false;
   }
   if(v.u_above_10_rows>v.u_above_5_rows||f.assessment_validity==='valid'&&!v.voltage_available&&!v.phase_available)return false;
  }
 }
 const q=d.quality[0];
 if(!object(q)||q.code!=='connection_loss/v1'||q.total_rows!==total||!['VALID','INVALID','UNKNOWN'].includes(q.validity))return false;
 if(q.record_rows!=null&&!count(q.record_rows,total)||q.validity==='VALID'&&(q.record_rows==null||q.record_rows===0||r.last_window_data_ok!==true)||q.validity==='INVALID'&&r.last_window_data_ok!==false)return false;
 if(![q.silence_fraction,q.max_gap_minutes,q.silence_threshold_minutes,q.running_span_minutes,q.span_minutes].every(n=>finite(n)&&(n==null||n>=0))||(q.silence_fraction??0)>1)return false;
 if(!['valid','unreliable','unavailable'].includes(d.assessment_validity))return false;
 const anyValid=d.equipment.some(f=>f.assessment_validity==='valid');
 const attentionValid=d.equipment.every(f=>!['WARN','ALARM'].includes(f.severity)||f.assessment_validity==='valid');
 const expected=q.validity==='INVALID'?'unreliable':q.validity==='VALID'&&anyValid&&attentionValid?'valid':'unavailable';
 if(d.assessment_validity!==expected)return false;
 if(q.validity==='INVALID'&&d.assessment_validity!=='unreliable'||q.validity==='UNKNOWN'&&d.assessment_validity!=='unavailable'||q.validity==='VALID'&&d.assessment_validity==='unreliable')return false;
 // No threshold/severity recalculation: these are the authoritative saved assessments.
 return true;
}
export function equipmentView(result:DiagnosticResult|null|undefined,inputCommitment?:string|null):EquipmentView {
 const unavailable:EquipmentView={state:'unavailable',diagnostics:null,policyKnown:false};
 const d=result?.equipment_diagnostics;
 if(!d||!result)return unavailable;
 try {
  if(new TextEncoder().encode(JSON.stringify(d)).length>16384||!validShape(d,result,inputCommitment))return unavailable;
 }catch{return unavailable;}
 const policyKnown=d.policy_id==='fast_condition_rules_v1'&&digest(d.policy_sha256)===EQUIPMENT_POLICY_SHA&&digest(d.preprocessing_recipe_sha256)===EQUIPMENT_PREPROCESS_SHA;
 let state:EquipmentView['state']='unavailable';
 if(d.quality[0].validity==='INVALID')state='unreliable';
 else if(d.assessment_validity==='valid'&&d.quality[0].validity==='VALID'){
  if(d.equipment.some(f=>f.assessment_validity==='valid'&&(f.severity==='WARN'||f.severity==='ALARM')))state='attention';
  else if(d.equipment.every(f=>f.assessment_validity==='valid'&&f.severity==='OK'))state='ok';
 }
 return {state,diagnostics:d,policyKnown};
}
export const diagnosticsLabels={attention:'Срабатывания правил',ok:'Без срабатываний',unreliable:'Недостоверные данные',unavailable:'Диагностика недоступна'} as const;
