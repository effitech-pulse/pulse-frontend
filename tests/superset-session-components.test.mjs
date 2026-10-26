import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
import {PrivateEpoch} from '../src/lib/privateEpoch.ts';

const parent=new URL('../src/pages/SupersetPilotPage.tsx',import.meta.url).pathname;
const principal={account_id:12,role:'technologist',authenticated:true,mechanism:'session'};
const metadata={allowed:true,account_id:12,role:'technologist',data_mode:'dev_test',origin:'dev_seed_v2',aggregation:'sampled_hourly',snapshot_id:'238fc383-2b3d-4d0b-b54e-10afc376bf51',start:'2026-10-19T00:00:00Z',end:'2026-10-26T00:00:00Z',as_of_date:'2026-10-26',catalog_wells:100,telemetry_wells:100};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const findFrame=tree=>{
 if(!tree||typeof tree!=='object')return null;
 if(tree.type==='iframe')return tree;
 for(const child of React.Children.toArray(tree.props?.children)){const result=findFrame(child);if(result)return result;}
 return null;
};
function harness(){
 let cursor=0;const states=[],effects=[],pending=[],requests=[];const epoch=new PrivateEpoch();
 let auth={mode:'local',principal,privateEpoch:0,privateBlocked:false,can:()=>true,capturePrivate:()=>epoch.capture(),denyPrivate(){auth.privateBlocked=true;epoch.invalidate();},refreshSession:async()=>{}};
 const hooks={...React,useState(initial){const i=cursor++;states[i]??={value:initial};return[states[i].value,value=>{states[i].value=typeof value==='function'?value(states[i].value):value;}];},useRef(initial){const i=cursor++;return states[i]??(states[i]={current:initial});},useEffect(fn,deps){const i=cursor++;const old=effects[i];if(!old||deps.some((value,j)=>!Object.is(value,old.deps[j])))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const {SupersetPilotPage}=loadDependency('@/pages/SupersetPilotPage',parent,{react:hooks,'antd':{Alert:'Alert',Button:'Button',Modal:'Modal',Result:'Result',Spin:'Spin'},'react-router-dom':{useBlocker:()=>({state:'unblocked'})},'@/auth/AuthProvider':{useAuth:()=>auth},'@/theme/ThemeProvider':{useTheme:()=>({dark:false})}});
 const originals={fetch:globalThis.fetch,window:globalThis.window,localStorage:globalThis.localStorage};
 globalThis.fetch=(_url,options)=>new Promise(resolve=>requests.push({options,resolve:body=>resolve(new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}})),status:status=>resolve(new Response(null,{status}))}));
 globalThis.window={setInterval:()=>1,clearInterval:()=>{},addEventListener:()=>{},removeEventListener:()=>{},setTimeout:()=>1,clearTimeout:()=>{}};
 globalThis.localStorage={setItem:()=>{}};
 const outer=()=>SupersetPilotPage();
 const render=()=>{cursor=0;const tree=outer();const result=typeof tree.type==='function'?tree.type():tree;pending.splice(0).forEach(fn=>fn());return result;};
 return {requests,outer,render,auth,epoch,dispose(){effects.forEach(effect=>effect?.cleanup?.());Object.assign(globalThis,originals);}};
}
test('BI shell mounts only after matching valid metadata and hides after permission failure',async()=>{
 for(const status of [401,403]){const h=harness();try{assert.equal(findFrame(h.render()),null);h.requests[0].status(status);await flush();assert.equal(findFrame(h.render()),null);assert.equal(h.auth.privateBlocked,true);}finally{h.dispose();}}
 const h=harness();try{h.render();h.requests[0].resolve(metadata);await flush();assert.equal(findFrame(h.render())?.props.src,'/bi/dashboard/list/');}finally{h.dispose();}
});
test('late previous-session response cannot remount BI after logout or account change',async()=>{
 for(const next of [null,{...principal,account_id:13}]){const h=harness();try{h.render();h.epoch.invalidate();h.auth.principal=next;h.requests[0].resolve(metadata);await flush();assert.equal(findFrame(h.render()),null);}finally{h.dispose();}}
});
test('another identity or invalid provenance never mounts iframe; account boundary changes workspace key',async()=>{
 for(const change of [{account_id:13},{role:'admin'},{origin:'prep_telemetry_emulator'}]){const h=harness();try{h.render();h.requests[0].resolve({...metadata,...change});await flush();assert.equal(findFrame(h.render()),null);}finally{h.dispose();}}
 const h=harness();try{const before=h.outer().key;h.auth.principal={...principal,account_id:13};h.auth.privateEpoch=1;assert.notEqual(h.outer().key,before);}finally{h.dispose();}
});

test('merged router retains people, access editor, work event and source destinations',()=>{
 const routes=loadDependency('@/router',new URL('../src/router.tsx',import.meta.url).pathname,{
  'react-router-dom':{Navigate:()=>null,createBrowserRouter:routes=>routes},
  '@/components/layout/AppLayout':{AppLayout:()=>null},
 }).router;
 const paths=routes[0].children.map(route=>route.path);
 for(const expected of ['people','people/:id','system/access','system/access/users/new','system/access/users/:id/edit','wells/:wellId','events','events/:eventId','wells/:wellId/alerts/:alertId','integrations/source-overview','analytics']) assert.ok(paths.includes(expected),expected);
});
