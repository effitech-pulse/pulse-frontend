import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const load=path=>loadDependency(path,fileURLToPath(import.meta.url));
const pair={pair_id:'p1',source_id:'demo',measurement_channel:'Motor_winding_temperature',setpoint_channel:'set_temp',unit:'°C',direction:'above',demo:true,running_field:'F_out',running_threshold:0,max_age_seconds:3600};
test('pair options use readable channel names and keep unknown codes',()=>{
 const {deviationPairOptions}=load('@/lib/deviationPairText');
 assert.deepEqual(deviationPairOptions([pair]),[{value:'p1',label:'Температура обмотки ПЭД, °C · выше уставки · демо'}]);
 assert.match(deviationPairOptions([{...pair,measurement_channel:'qn',unit:''}])[0].label,/^qn · выше уставки/);
});
test('identical pair labels stay distinguishable by pair id',()=>{
 const {deviationPairOptions}=load('@/lib/deviationPairText');
 const labels=deviationPairOptions([pair,{...pair,pair_id:'p2'}]).map(option=>option.label);
 assert.equal(new Set(labels).size,2);assert.match(labels[1],/p2$/);
});
test('pair hint states direction, running rule with zero threshold and measurement age',()=>{
 const {deviationPairHint}=load('@/lib/deviationPairText');
 const text=deviationPairHint(pair);
 assert.match(text,/выше уставки set_temp/);assert.match(text,/Частота больше 0/);assert.match(text,/не старше 1 ч/);assert.doesNotMatch(text,/Источник/);
});
test('empty pair catalogue explains why the report cannot be built',async()=>{
 let pointer=0,effects=[],tree;const slots=[];const hooks={...React,useState(initial){const i=pointer++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(value){const i=pointer++;return slots[i]??(slots[i]={current:value});},useEffect(fn,deps){const i=pointer++,old=slots[i];if(!old||deps.some((v,n)=>v!==old.deps[n]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}};
 const oldWindow=global.window,oldDocument=global.document;global.window={location:{href:'http://fixture/'},addEventListener(){},removeEventListener(){}};global.document={addEventListener(){},removeEventListener(){}};
 try{
  const {DeviationsReport}=loadDependency('@/components/operating/DeviationsReport',fileURLToPath(import.meta.url),{react:hooks,'react-router-dom':{useLocation:()=>({search:'',pathname:'/operating-reports'}),useNavigate:()=>()=>{},Link:()=>null},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,capturePrivate:()=>({current:()=>true}),privateEpoch:1})},'@/hooks/useUA':{useUA:()=>({capabilities:null})},'@/api/deviations':{deviationApi:{catalog:async()=>({items:[]})}}});
  const walk=n=>!n||typeof n!=='object'?[]:[n,...React.Children.toArray(n.props?.children).flatMap(walk)];
  const render=()=>{pointer=0;effects=[];tree=DeviationsReport();effects.forEach(fn=>fn());};
  const notice=()=>walk(tree).find(n=>n.props?.message==='Пары «измерение — уставка» не настроены');
  render();assert.equal(notice(),undefined,'no claim before the catalogue answers');
  await new Promise(r=>setImmediate(r));render();assert.ok(notice());
 }finally{global.window=oldWindow;global.document=oldDocument;}
});
