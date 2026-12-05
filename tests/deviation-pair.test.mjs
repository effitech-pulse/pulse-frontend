import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildDeviationPair} from '../src/lib/deviationPair.ts';
const source={id:'archive',mappings:[{parameter:'load',unit:'%',is_set:false},{parameter:'underload',unit:'%',is_set:true},{parameter:'frequency',unit:'Hz',is_set:false}]};
const draft={pair_id:'pair2',source_id:'archive',measurement_channel:'load',setpoint_channel:'underload',direction:'below',relative_allowed:false,max_age_seconds:3600,running_field:'frequency',running_threshold:0,mapping_version:'2',demo:true};
test('new pair uses qualified dictionary fields and preserves zero running threshold',()=>{const p=buildDeviationPair(draft,source);assert.equal(p.measurement_field_id,'archive:load');assert.equal(p.setpoint_field_id,'archive:underload');assert.equal(p.absolute_unit,'п.п.');assert.equal(p.running_threshold,0);});
test('pair rejects sensor used as setpoint and incompatible units',()=>{assert.throws(()=>buildDeviationPair({...draft,setpoint_channel:'frequency'},source));assert.throws(()=>buildDeviationPair(draft,{...source,mappings:source.mappings.map(m=>m.is_set?{...m,unit:'C'}:m)}));});
