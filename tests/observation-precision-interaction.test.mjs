import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';

test('slider movement within a single microsecond uses the snapped interval zoom',()=>{
 let pointer=0,tree;const slots=[];
 const hooks={...React,useId:()=> 'field',useEffect(){},useRef(value){const i=pointer++;return slots[i]??(slots[i]={current:value});},useState(initial){const i=pointer++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}};
 const {DeviationGraph}=loadDependency('@/components/telemetry/DeviationGraph',fileURLToPath(import.meta.url),{react:hooks,'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,capturePrivate:()=>({current:()=>true}),privateEpoch:1})}});
 const archive={well_id:'1',source_id:'real',channels:['Ia'],metadata:{},graph_from:'2025-08-06T09:00:00.000001Z',graph_to:'2025-08-06T09:00:00.000002Z'};
 const walk=n=>!n||typeof n!=='object'?[]:[n,...React.Children.toArray(n.props?.children).flatMap(walk)];
 const render=()=>{pointer=0;tree=DeviationGraph({archive,onClose(){}});};
 const slider=()=>walk(tree).find(n=>n.props?.range&&n.props.max===1000);
 render();slider().props.onChange([1,1000]);render();assert.deepEqual(slider().props.value,[0,1000]);
});
test('chart positions distinct microsecond samples at separate coordinates inside the same millisecond',()=>{
 const {TelemetryChart}=loadDependency('@/components/telemetry/TelemetryChart',fileURLToPath(import.meta.url));
 const points=[1,2,3].map(n=>({timestamp:`2025-08-06T09:00:00.00000${n}Z`,values:{Ia:n}}));
 const html=renderToStaticMarkup(React.createElement(TelemetryChart,{points,selected:['Ia'],timeBounds:['2025-08-06T09:00:00.000001Z','2025-08-06T09:00:00.000004Z'],zoom:[0,1],onZoom(){},cursor:null,onCursor(){}}));
 const path=/<path d="([^"]*)"/.exec(html)[1];const xs=[...path.matchAll(/[ML]([\d.]+)/g)].map(m=>Number(m[1]));
 assert.equal(xs.length,3);assert.equal(new Set(xs).size,3);assert.ok(xs[2]-xs[0]>400);
});
test('historical graph reads the saved source directly and reports real archive denial without a catalogue fallback',async()=>{
 let pointer=0,effects=[],tree;const slots=[],calls=[];
 const hooks={...React,useId:()=> 'field',useRef(value){const i=pointer++;return slots[i]??(slots[i]={current:value});},useState(initial){const i=pointer++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useEffect(fn,deps){const i=pointer++,old=slots[i];if(!old||deps.some((v,n)=>v!==old.deps[n]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}};
 const {DeviationGraph}=loadDependency('@/components/telemetry/DeviationGraph',fileURLToPath(import.meta.url),{react:hooks,'@/auth/AuthProvider':{useAuth:()=>({can:p=>p!=='telemetry.observations.create',capturePrivate:()=>({current:()=>true}),privateEpoch:1})},'@/api/client':{apiClient:{get:async(path,options)=>{calls.push({path,params:options.params});throw new Error('denied');}}},'@/api/deviations':{deviationApi:{observations:async()=>({items:[]})}}});
 const archive={well_id:'1',source_id:'historical/source',channels:['old-channel'],metadata:{},graph_from:'2025-08-06T09:00:00.000001Z',graph_to:'2025-08-06T09:00:00.000002Z'};
 const walk=n=>!n||typeof n!=='object'?[]:[n,...React.Children.toArray(n.props?.children).flatMap(walk)];
 const render=()=>{pointer=0;effects=[];tree=DeviationGraph({archive,onClose(){}});effects.forEach(fn=>fn());};
 render();await new Promise(r=>setImmediate(r));render();assert.equal(calls.length,1);
 assert.deepEqual(calls[0],{path:'/api/v1/wells/1/telemetry',params:{start:archive.graph_from,end:archive.graph_to,source_id:archive.source_id}});
 assert.ok(walk(tree).some(n=>n.props?.message==='Архив исходного источника недоступен.'));
 assert.equal(walk(tree).some(n=>n.props?.children==='Сохранить наблюдение'),false);
});
