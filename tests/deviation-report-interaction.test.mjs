import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const pair={pair_id:'load',direction:'below',measurement_channel:'load',setpoint_channel:'set',unit:'%',absolute_unit:'п.п.'};
test('changing filters during pending report releases loading and discards late result',async()=>{
 let pointer=0,effects=[],tree,resolve,calls=0;const events={};const slots=[];const hooks={...React,useState(initial){const i=pointer++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(value){const i=pointer++;return slots[i]??(slots[i]={current:value});},useEffect(fn,deps){const i=pointer++,old=slots[i];if(!old||deps.some((v,n)=>v!==old.deps[n]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}};
 const oldWindow=global.window,oldDocument=global.document;global.window={location:{href:'http://fixture/'},addEventListener(name,fn){events[name]=fn;},removeEventListener(){}};global.document={addEventListener(){},removeEventListener(){},visibilityState:'visible'};
 try{
 const {DeviationsReport}=loadDependency('@/components/operating/DeviationsReport',fileURLToPath(import.meta.url),{react:hooks,'react-router-dom':{useLocation:()=>({search:'',pathname:'/operating-reports'}),useNavigate:()=>()=>{},Link:()=>null},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,capturePrivate:()=>({current:()=>true}),privateEpoch:1})},'@/hooks/useUA':{useUA:()=>({capabilities:{can_manage_tasks:true,notice:{required:false}}})},'@/api/deviations':{deviationApi:{catalog:async()=>({items:[pair]}),query:()=>{calls++;return new Promise(r=>resolve=r)}}}});
 const walk=n=>!n||typeof n!=='object'?[]:[n,...React.Children.toArray(n.props?.children).flatMap(walk)];
 const render=()=>{pointer=0;effects=[];tree=DeviationsReport();effects.forEach(fn=>fn());};const find=predicate=>walk(tree).find(predicate);const button=()=>find(n=>n.props?.children==='Сформировать отчёт');
 render();await new Promise(r=>setImmediate(r));render();assert.equal(button().props.disabled,false);
 const pending=button().props.onClick();render();assert.equal(button().props.disabled,true);
 const field=find(n=>n.type==='label'&&React.Children.toArray(n.props.children)[0]==='Момент среза · RFC3339');walk(field).find(n=>typeof n.props?.onChange==='function').props.onChange({target:{value:'2025-08-06T18:26:27Z'}});render();assert.equal(button().props.disabled,false);
 resolve({normalized_query:{},items:[{well_id:'old'}],captured_at:'old'});await pending;await new Promise(r=>setImmediate(r));render();assert.equal(find(n=>n.props?.rows?.some?.(r=>r.well_id==='old')),undefined);
 button().props.onClick();resolve({normalized_query:{as_of:'2025-08-06T18:26:27Z'},items:[],captured_at:'now'});await new Promise(r=>setImmediate(r));render();assert.equal(typeof events.focus,'function');const before=calls;events.focus();assert.equal(calls,before+1,'returning from another tab refreshes the projection');
 }finally{global.window=oldWindow;global.document=oldDocument;}
});
