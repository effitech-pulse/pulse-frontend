import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const fixture=name=>JSON.parse(readFileSync(new URL(`./fixtures/equipment/${name}.json`,import.meta.url)));
// The absent projection is the feature under test; raw model fields stay untouched.
const helpers=await import('../src/lib/equipmentDiagnostics.ts');
const {equipmentView}=helpers;
const resultOf=(name,f)=>name==='upload'?f:name==='file'?f.check.result:name==='cohort'?f.outcomes[0].result:f.result;
const commitment=(name,f)=>name==='upload'?undefined:name==='file'?f.check.input_sha256:name==='cohort'?f.outcomes[0].input_sha256:f.input_sha256;
for(const reader of ['upload','manual','file','cohort'])for(const verdict of ['norm','insufficient'])test(`${reader} ${verdict}: separate verified ALARM without changing ML`,()=>{
 const f=fixture(`${reader}-${verdict}`),r=resultOf(reader,f),before=JSON.stringify(r);
 assert.equal(equipmentView(r,commitment(reader,f)).state,'attention');assert.equal(JSON.stringify(r),before);
});
test('bundled policy bytes match the fixed SHA',()=>assert.equal(createHash('sha256').update(readFileSync(new URL('../src/lib/policies/equipment_policy_v1.json',import.meta.url))).digest('hex'),'76f5ff6ba1c75b4d78b27f89a0d7597c3cdb9eef5bed86e402111e441b97f152'));
const base=()=>fixture('upload-norm');
const mutate=fn=>{const r=base();fn(r,r.equipment_diagnostics);return r;};
test('invalid quality mutes saved alarm; unknown is unavailable',()=>{
 assert.equal(equipmentView(mutate((r,d)=>{r.last_window_data_ok=false;d.quality[0].validity='INVALID';d.assessment_validity='unreliable';})).state,'unreliable');
 assert.equal(equipmentView(mutate((r,d)=>{r.last_window_data_ok=null;d.quality[0].validity='UNKNOWN';d.assessment_validity='unavailable';})).state,'unavailable');
});
test('partial SKIP cannot hide valid first ALARM or become all OK',()=>{
 const r=mutate((_,d)=>{d.equipment[1].assessment_validity='unavailable';d.equipment[1].severity='SKIP';});
 assert.equal(equipmentView(r).state,'attention');r.equipment_diagnostics.equipment[0].severity='OK';assert.equal(equipmentView(r).state,'unavailable');
 r.equipment_diagnostics.equipment[1].assessment_validity='valid';r.equipment_diagnostics.equipment[1].severity='OK';assert.equal(equipmentView(r).state,'ok');
});
test('unknown policy keeps authoritative state without threshold fallback',()=>{
 const r=mutate((_,d)=>{d.policy_sha256='sha256:'+'a'.repeat(64);});const v=equipmentView(r);assert.equal(v.state,'attention');assert.equal(v.policyKnown,false);
});
test('legacy, mismatch, incomplete, out-of-bounds, non-finite and oversized envelopes fail closed',()=>{
 const cases=[(r)=>delete r.equipment_diagnostics,(_,d)=>d.schema_version='future',(_,d)=>d.identity.input_sha256='sha256:'+'0'.repeat(64),(_,d)=>d.identity.input_snapshot_id='other',(_,d)=>d.identity.computed_at=d.identity.window_end,(_,d)=>d.identity.window_start=d.identity.window_end,(_,d)=>d.sampling.observed_end='2027-01-01T00:00:00Z',(_,d)=>d.equipment.reverse(),(_,d)=>delete d.equipment[0].insulation,(_,d)=>d.equipment[0].insulation.valid_r_rows=-1,(_,d)=>d.equipment[0].insulation.min_r_kohm=NaN,(_,d)=>d.equipment[1].vfd.frac_u_above_10=2,(_,d)=>d.quality[0].silence_fraction=2,(_,d)=>d.quality[0].code='unknown',(_,d)=>d.identity.input_kind='cohort_snapshot',(_,d)=>d.large='x'.repeat(16384)];
 for(const fn of cases)assert.equal(equipmentView(mutate(fn)).diagnostics,null,fn.toString());
 assert.equal(equipmentView(base(),'0'.repeat(64)).diagnostics,null);
});
test('all missing retains SKIP and null; literal 0 and false are preserved',()=>{
 const r=mutate((_,d)=>{for(const f of d.equipment){f.assessment_validity='unavailable';f.severity='SKIP';}d.assessment_validity='unavailable';const i=d.equipment[0].insulation;i.valid_r_rows=0;i.min_r_kohm=null;i.max_i_disbalance_percent=0;const v=d.equipment[1].vfd;Object.assign(v,{voltage_available:false,phase_available:false,valid_u_rows:0,valid_phase_rows:0,u_above_10_rows:0,u_above_5_rows:0,phase_above_0_10_rows:0,max_u_percent:null,max_phase_ratio:null,frac_u_above_10:null,frac_u_above_5:null,frac_phase_above_0_10:null});});
 const v=equipmentView(r);assert.equal(v.state,'unavailable');assert.equal(v.diagnostics.equipment[1].vfd.voltage_available,false);assert.equal(v.diagnostics.equipment[0].insulation.min_r_kohm,null);assert.equal(v.diagnostics.equipment[0].insulation.max_i_disbalance_percent,0);
});
test('nanosecond binding distinguishes 1ns and accepts equivalent UTC fraction padding',()=>{
 const r=base();r.provenance.computed_at='2026-11-08T17:36:37.724111001Z';r.equipment_diagnostics.identity.computed_at='2026-11-08T17:36:37.724111002Z';assert.equal(equipmentView(r).diagnostics,null);
 r.equipment_diagnostics.identity.computed_at='2026-11-08T17:36:37.724111001+00:00';assert.equal(equipmentView(r).state,'attention');
 for(let digits=1;digits<=9;digits++){const t='2026-11-08T17:36:37.'+'1'.repeat(digits);r.provenance.computed_at=t+'Z';r.equipment_diagnostics.identity.computed_at=t.padEnd(29,'0')+'+00:00';assert.equal(equipmentView(r).state,'attention');}
});
test('boundary evidence is displayed without frontend severity recalculation',()=>{
 for(const n of [29.999999999,30,100]){const r=mutate((_,d)=>{d.equipment[0].insulation.min_r_kohm=n;});assert.equal(equipmentView(r).diagnostics.equipment[0].severity,'ALARM');}
});
const {mlOutcomeRow,mlRows}=await import('../src/lib/mlSnapshot.ts');
test('insufficient source diagnostics do not fill old ML risk, tier, window, SHAP or queue',()=>{
 const response=fixture('cohort-insufficient'),row=mlOutcomeRow(response.outcomes[0]);
 assert.equal(row.diagnostics.state,'attention');for(const k of ['risk','tier','window_end','windows_total','data_ok'])assert.equal(row[k],null,k);assert.deepEqual(row.contributions,[]);
});
test('typed scalar presence and assessment consistency are enforced without threshold decisions',()=>{
 for(const fn of [(_,d)=>{d.identity.input_snapshot_id=12;},(_,d)=>{d.equipment[0].assessment_validity='unavailable';},(_,d)=>{d.equipment[1].vfd.voltage_available=null;}])assert.equal(equipmentView(mutate(fn)).diagnostics,null);
});
test('a server-validated future policy ID retains read-only assessment with unavailable threshold text',()=>{
 const r=mutate((_,d)=>{d.policy_id='future_accepted_policy';d.policy_sha256='b'.repeat(64);});assert.equal(equipmentView(r).state,'attention');assert.equal(equipmentView(r).policyKnown,false);
});
test('diagnostics never modify existing scored ML fields, order or count across quality states',()=>{
 const response=fixture('cohort-norm'),original=mlRows(response).map(({diagnostics,...row})=>row);
 for(const fn of [(r,d)=>{r.last_window_data_ok=false;d.quality[0].validity='INVALID';d.assessment_validity='unreliable';},(r,d)=>{d.policy_sha256='a'.repeat(64);},(r,d)=>{d.identity.window_end='2027-01-01T00:00:00Z';}]){
  const changed=structuredClone(response),r=changed.outcomes[0].result;fn(r,r.equipment_diagnostics);
  // The legacy connection flag is itself an ML field; compare its transmitted value explicitly.
  const rows=mlRows(changed).map(({diagnostics,...row})=>row);assert.deepEqual(rows,original.map(row=>({...row,data_ok:r.last_window_data_ok})));
 }
});
test('diagnostic projection behind existing private guard rejects late responses after epoch change or abort',async()=>{
 const {PrivateEpoch}=await import('../src/lib/privateEpoch.ts');const {guardTablePage}=await import('../src/lib/tableTransport.ts');
 const boundary=new PrivateEpoch(),controller=new AbortController();let finish;
 const pending=guardTablePage(boundary.capture(),()=>new Promise(resolve=>{finish=resolve;}),controller.signal).then(r=>equipmentView(r));
 boundary.invalidate();finish(base());await assert.rejects(pending,{name:'AbortError'});
 controller.abort();await assert.rejects(guardTablePage(boundary.capture(),async()=>base(),controller.signal),{name:'AbortError'});
});
