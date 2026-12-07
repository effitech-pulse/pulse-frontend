import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
function fixture(permissions=()=>true, catalogue) {
 let pointer=0,effects=[],tree;const slots=[],calls=[];
 const hooks={...React,useId:()=> 'field',useState(initial){const i=pointer++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useEffect(fn,deps){const i=pointer++,old=slots[i];if(!old||deps.some((v,n)=>v!==old.deps[n]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}};
 const source={source_id:'real/source',name:'Архив',channels:[{channel:'custom',label:'Температура',unit:'°C'}],from:'2025-08-06T09:00:00.000001Z',to:'2025-08-07T09:00:00.000002Z'};
 const note={well_id:'9223372036854775807',source_id:source.source_id,channels:['custom'],from:'2025-08-06T12:00:00.000123+03:00',to:'2025-08-06T13:00:00.000456+03:00',comment:'Наблюдаю рост',author_id:'91',recorded_at:'2025-08-07T15:00:00Z',observation_id:'29'};
 const {WellObservations}=loadDependency('@/components/telemetry/WellObservations',fileURLToPath(import.meta.url),{react:hooks,'@/auth/AuthProvider':{useAuth:()=>({can:permissions,capturePrivate:()=>({current:()=>true}),privateEpoch:1})},'@/api/client':{apiClient:{get:async(path)=>{calls.push(path);return {data:{items:catalogue ?? [source]}};}}},'@/api/deviations':{deviationApi:{observations:async(...args)=>{calls.push(args);return {items:[note]};}}},'./DeviationGraph':{DeviationGraph:'graph'}});
 const walk=n=>!n||typeof n!=='object'?[]:[n,...React.Children.toArray(n.props?.children).flatMap(walk)];
 const render=()=>{pointer=0;effects=[];tree=WellObservations({wellId:note.well_id});effects.forEach(fn=>fn());};
 return {calls,source,note,render,find:predicate=>walk(tree).find(predicate)};
}
test('well source catalogue is independent of deviation pairs, source selection opens all real metadata',async()=>{
 const f=fixture();f.render();await new Promise(r=>setImmediate(r));f.render();
 assert.ok(f.calls.includes('/api/v1/wells/9223372036854775807/telemetry/sources'));
 assert.ok(f.calls.some(c=>Array.isArray(c)&&c[0]===f.note.well_id&&c[1]===''));
 f.find(n=>n.props?.id==='field-source').props.onChange(f.source.source_id);f.render();
 const open=f.find(n=>n.props?.children==='Открыть график для наблюдения');assert.equal(open.props.disabled,false);open.props.onClick();f.render();
 const graph=f.find(n=>n.type==='graph');assert.equal(graph.props.context,undefined);assert.deepEqual(graph.props.archive.channels,['custom']);assert.deepEqual(graph.props.archive.metadata.custom,{label:'Температура',unit:'°C'});assert.equal(graph.props.archive.graph_to,f.source.to);
});
test('saved observation restores exact microseconds, source and channels without task context',async()=>{
 const f=fixture();f.render();await new Promise(r=>setImmediate(r));f.render();
 f.find(n=>n.props?.children==='Открыть сохранённый интервал').props.onClick();f.render();const graph=f.find(n=>n.type==='graph');assert.equal(graph.props.archive.graph_from,f.note.from);assert.equal(graph.props.archive.graph_to,f.note.to);assert.equal(graph.props.observation,f.note);
});
test('read only observations never request a source catalogue or expose a creation graph without telemetry rights',async()=>{
 const f=fixture(p=>p==='telemetry.observations.read');f.render();await new Promise(r=>setImmediate(r));f.render();assert.equal(f.calls.some(c=>typeof c==='string'),false);assert.equal(f.find(n=>n.props?.children==='Открыть график для наблюдения'),undefined);assert.equal(f.find(n=>n.props?.children==='Открыть сохранённый интервал').props.disabled,true);
});

test('Tab closes the channel picker without confirming the highlighted option; explicit source filter scopes note reads',async()=>{
 const f=fixture();f.render();await new Promise(r=>setImmediate(r));f.render();
 const select=()=>f.find(n=>n.props?.id==='field-channels');
 select().props.onOpenChange(true);f.render();assert.equal(select().props.open,true);
 let stopped=false;f.find(n=>n.type==='label'&&n.props.htmlFor==='field-channels').props.onKeyDownCapture({key:'Tab',stopPropagation(){stopped=true;}});f.render();assert.equal(stopped,true);assert.equal(select().props.open,false);assert.deepEqual(select().props.value,[]);
 f.find(n=>n.props?.id==='field-filter').props.onChange(f.source.source_id);f.render();await new Promise(r=>setImmediate(r));f.render();assert.ok(f.calls.some(c=>Array.isArray(c)&&c[1]===f.source.source_id));
});
test('observation API omits empty optional source filters while preserving opaque selected IDs',async()=>{
 const calls=[];
 const {deviationApi}=loadDependency('@/api/deviations',fileURLToPath(import.meta.url),{'./client':{apiClient:{get:async(path,options)=>{calls.push({path,params:options.params});return {data:{items:[]}};}}}});
 await deviationApi.observations('9223372036854775807','');await deviationApi.exportObservations('9223372036854775807','');
 assert.deepEqual(calls.map(c=>c.params),[{well_id:'9223372036854775807'},{well_id:'9223372036854775807'}]);
 await deviationApi.observations('1','source/+%?');assert.equal(calls.at(-1).params.source_id,'source/+%?');
});

test('historical observation can read its exact source interval when new-observation catalogue is empty',async()=>{
 const f=fixture(()=>true,[]);f.render();await new Promise(r=>setImmediate(r));f.render();
 const reopen=f.find(n=>n.props?.children==='Открыть сохранённый интервал');
 assert.equal(reopen.props.disabled,false,'current create catalogue does not govern historical read');
 assert.equal(f.find(n=>n.props?.children==='Открыть график для наблюдения').props.disabled,true,'new observation still needs a catalogue source');
 reopen.props.onClick();f.render();const graph=f.find(n=>n.type==='graph');
 assert.equal(graph.props.archive.source_id,f.note.source_id);assert.deepEqual(graph.props.archive.channels,f.note.channels);
 assert.equal(graph.props.archive.graph_from,f.note.from);assert.equal(graph.props.archive.graph_to,f.note.to);
 assert.deepEqual(graph.props.archive.metadata,{});assert.equal(graph.props.observation,f.note);
});
