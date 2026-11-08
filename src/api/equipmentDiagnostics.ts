/** Аддитивный read-only envelope; неизвестные/исторические версии проверяются отдельно. */
export interface DiagnosticProvenance {
 input_sha256?:string|null; input_kind:string; input_snapshot_id?:string|null;
 source_manifest_sha256?:string|null; computed_at:string; as_of?:string|null;
}
export interface DiagnosticIdentity {
 input_sha256:string; input_kind:'raw_csv'|'canonical_csv'; input_snapshot_id?:string|null;
 source_manifest_sha256:string; computed_at:string; as_of:string; window_start:string; window_end:string;
}
export interface InsulationEvidence {
 total_rows:number; valid_r_rows:number; valid_i_rows:number;
 min_r_kohm?:number|null; max_i_disbalance_percent?:number|null;
}
export interface VfdEvidence {
 total_rows:number; voltage_available:boolean; phase_available:boolean; valid_u_rows:number; valid_phase_rows:number;
 u_above_10_rows:number; u_above_5_rows:number; phase_above_0_10_rows:number;
 max_u_percent?:number|null; max_phase_ratio?:number|null; frac_u_above_10?:number|null;
 frac_u_above_5?:number|null; frac_phase_above_0_10?:number|null;
}
export interface EquipmentFinding {
 detector_id:string; stable_code:string; assessment_validity:'valid'|'unavailable'; severity:'OK'|'WARN'|'ALARM'|'SKIP';
 insulation?:InsulationEvidence|null; vfd?:VfdEvidence|null;
}
export interface DiagnosticQuality {
 code:string; validity:'VALID'|'INVALID'|'UNKNOWN'; total_rows:number; record_rows?:number|null;
 silence_fraction?:number|null; max_gap_minutes?:number|null; silence_threshold_minutes?:number|null;
 running_span_minutes?:number|null; span_minutes?:number|null;
}
export interface DiagnosticSampling {
 total_rows:number; denominator:string; observed_start?:string|null; observed_end?:string|null;
 min_interval_seconds?:number|null; max_interval_seconds?:number|null;
}
export interface EquipmentDiagnostics {
 schema_version:string; source_kind:string; policy_id:string; policy_sha256:string; preprocessing_recipe_sha256:string;
 assessment_validity:'valid'|'unreliable'|'unavailable'; identity:DiagnosticIdentity;
 sampling:DiagnosticSampling; equipment:EquipmentFinding[]; quality:DiagnosticQuality[];
}
export interface DiagnosticResult {
 equipment_diagnostics?:EquipmentDiagnostics|null; provenance?:DiagnosticProvenance|null;
 timeline?:{window_end:string}[]|null; last_window_data_ok?:boolean|null;
}
export type DiagnosticsState='attention'|'ok'|'unreliable'|'unavailable';
export interface EquipmentView {state:DiagnosticsState; diagnostics:EquipmentDiagnostics|null; policyKnown:boolean}
