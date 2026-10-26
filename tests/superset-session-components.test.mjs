import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
import {can} from '../src/auth/authorization.ts';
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
function harness({principal:initialPrincipal=principal,authorize=()=>true}={}){
 let cursor=0;const states=[],effects=[],pending=[],requests=[];const epoch=new PrivateEpoch();
 let auth={mode:'local',principal:initialPrincipal,privateEpoch:0,privateBlocked:false,can:(...keys)=>authorize(auth.principal,...keys),capturePrivate:()=>epoch.capture(),denyPrivate(){auth.privateBlocked=true;epoch.invalidate();},refreshSession:async()=>{}};
 const hooks={...React,useState(initial){const i=cursor++;states[i]??={value:initial};return[states[i].value,value=>{states[i].value=typeof value==='function'?value(states[i].value):value;}];},useRef(initial){const i=cursor++;return states[i]??(states[i]={current:initial});},useEffect(fn,deps){const i=cursor++;const old=effects[i];if(!old||deps.some((value,j)=>!Object.is(value,old.deps[j])))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const {SupersetPilotPage}=loadDependency('@/pages/SupersetPilotPage',parent,{react:hooks,'antd':{Alert:'Alert',Button:'Button',Modal:'Modal',Result:'Result',Spin:'Spin'},'react-router-dom':{useBlocker:()=>({state:'unblocked'})},'@/auth/AuthProvider':{useAuth:()=>auth},'@/theme/ThemeProvider':{useTheme:()=>({dark:false})}});
 let probe;
 const originals={fetch:globalThis.fetch,window:globalThis.window,localStorage:globalThis.localStorage};
 globalThis.fetch=(_url,options)=>new Promise(resolve=>requests.push({options,resolve:body=>resolve(new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}})),status:status=>resolve(new Response(null,{status}))}));
 globalThis.window={setInterval:fn=>{probe=fn;return 1;},clearInterval:()=>{},addEventListener:()=>{},removeEventListener:()=>{},setTimeout:()=>1,clearTimeout:()=>{}};
 globalThis.localStorage={setItem:()=>{}};
 const outer=()=>SupersetPilotPage();
 const render=()=>{cursor=0;const tree=outer();const result=typeof tree.type==='function'?tree.type():tree;pending.splice(0).forEach(fn=>fn());return result;};
 return {requests,outer,render,auth,epoch,probe:()=>probe(),dispose(){effects.forEach(effect=>effect?.cleanup?.());Object.assign(globalThis,originals);}};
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


const modern={...principal,role:'viewer',access_model:'rbac_v1',permission_keys:['analytics.read']};
const modernMetadata={...metadata,role:'viewer'};
test('modern viewer iframe mounts for exact identity and is removed by subsequent401/403',async()=>{
 for(const status of [401,403]){const h=harness({principal:modern,authorize:can});try{
  assert.equal(findFrame(h.render()),null);assert.equal(h.requests.length,1);h.requests[0].resolve(modernMetadata);await flush();
  assert.equal(findFrame(h.render())?.props.src,'/bi/dashboard/list/');
  h.probe();h.requests[1].status(status);await flush();assert.equal(findFrame(h.render()),null);assert.equal(h.auth.privateBlocked,true);
 }finally{h.dispose();}}
});
test('modern viewer missing permission or mismatching gateway identity cannot mount BI',async()=>{
 const denied=harness({principal:{...modern,permission_keys:[]},authorize:can});try{assert.equal(findFrame(denied.render()),null);assert.equal(denied.requests.length,0);}finally{denied.dispose();}
 for(const change of [{account_id:13},{role:'admin'}]){const h=harness({principal:modern,authorize:can});try{
  h.render();assert.equal(h.requests.length,1);h.requests[0].resolve({...modernMetadata,...change});await flush();assert.equal(findFrame(h.render()),null);assert.equal(h.auth.privateBlocked,true);
 }finally{h.dispose();}}
});
test('modern late responses after logout, account or epoch switch never restore iframe',async()=>{
 for(const boundary of ['logout','account','epoch']){const h=harness({principal:modern,authorize:can});try{
  h.render();assert.equal(h.requests.length,1);h.epoch.invalidate();h.auth.privateEpoch++;
  if(boundary==='logout')h.auth.principal=null;
  if(boundary==='account')h.auth.principal={...modern,account_id:13};
  h.requests[0].resolve(modernMetadata);await flush();assert.equal(findFrame(h.render()),null,boundary);
 }finally{h.dispose();}}
});

test('modern pre-mount denial and a revoked actual capability both keep private BI hidden',async()=>{
 for(const status of [401,403]){const h=harness({principal:modern,authorize:can});try{
  h.render();h.requests[0].status(status);await flush();assert.equal(findFrame(h.render()),null);assert.equal(h.auth.privateBlocked,true);
 }finally{h.dispose();}}
 const h=harness({principal:modern,authorize:can});try{
  h.render();h.requests[0].resolve(modernMetadata);await flush();assert.ok(findFrame(h.render()));
  h.auth.principal={...modern,permission_keys:[]};assert.equal(findFrame(h.render()),null);
 }finally{h.dispose();}
});
