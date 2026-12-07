import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildDeviationPair} from '../src/lib/deviationPair.ts';
const source={id:'archive',mappings:[{parameter:'load',unit:'%',is_set:false},{parameter:'underload',unit:'%',is_set:true},{parameter:'frequency',unit:'Hz',is_set:false}]};
const draft={pair_id:'pair2',source_id:'archive',measurement_channel:'load',setpoint_channel:'underload',direction:'below',relative_allowed:false,max_age_seconds:3600,running_field:'frequency',running_threshold:0,mapping_version:'2',demo:true};
test('new pair uses qualified dictionary fields and preserves zero running threshold',()=>{const p=buildDeviationPair(draft,source,fields);assert.equal(p.measurement_field_id,'archive:load');assert.equal(p.setpoint_field_id,'archive:underload');assert.equal(p.absolute_unit,'п.п.');assert.equal(p.running_threshold,0);});
test('pair rejects sensor used as setpoint and incompatible units',()=>{assert.throws(()=>buildDeviationPair({...draft,setpoint_channel:'frequency'},source,fields));assert.throws(()=>buildDeviationPair(draft,{...source,mappings:source.mappings.map(m=>m.is_set?{...m,unit:'C'}:m)},fields));});
const fields=source.mappings.map(m=>({source_id:'archive',key:m.parameter,binding:m.parameter,field_id:'archive:'+m.parameter,type:'number',purpose:m.is_set?'setpoint':'measurement',unit:m.unit}));
test('numeric attributes and nonnumeric dictionary fields cannot serve as measurement, setpoint or running channel',()=>{
 for(const key of ['load','underload','frequency'])for(const patch of [{purpose:'attribute'},{type:'string'}])assert.throws(()=>buildDeviationPair(draft,source,fields.map(f=>f.key===key?{...f,...patch}:f)));
});
test('temperature supports absolute difference but rejects relative mode',()=>{
 const s={...source,mappings:source.mappings.map(m=>m.parameter==='frequency'?m:{...m,unit:'°C'})};const dictionary=fields.map(f=>f.key==='frequency'?f:{...f,unit:'°C'});
 assert.equal(buildDeviationPair(draft,s,dictionary).absolute_unit,'°C');
 assert.throws(()=>buildDeviationPair({...draft,relative_allowed:true},s,dictionary));
});
