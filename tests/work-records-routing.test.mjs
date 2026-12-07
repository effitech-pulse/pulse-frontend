import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';
const file=new URL('../src/lib/workHistoryRouting.ts',import.meta.url).pathname;
test('testWorkHistoryPermissionOrAndRouting preserves foreign query/hash and defaults to old card',()=>{
 const {historyMode,historyLocation}=loadDependency('@/lib/workHistoryRouting',file);
 assert.equal(historyMode(null,true,true),'card');assert.equal(historyMode('card',false,true),'works');assert.equal(historyMode('works',true,false),'card');assert.equal(historyMode(null,false,false),null);
 const result=historyLocation({pathname:'/wells/9007199254740993',search:'?run_id=42&check=7&tab=history',hash:'#detail'},'works');
 assert.equal(result.hash,'#detail');const query=new URLSearchParams(result.search);assert.equal(query.get('run_id'),'42');assert.equal(query.get('check'),'7');assert.equal(query.get('history_mode'),'works');
});
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
test('actual history workspace mounts only permitted representation and routes without losing state',()=>{
 for(const permissions of [new Set(['work_records.read']),new Set(['wells.history.read']),new Set(['work_records.read','wells.history.read'])]){
  const navigations=[],location={pathname:'/wells/9007199254740993',search:'?tab=history&run_id=8&check=7',hash:'#detail',state:{from:'saved'}};
  const {WellHistoryWorkspace}=loadDependency('@/components/wells/WellHistoryWorkspace',new URL('../src/components/wells/WellHistoryWorkspace.tsx',import.meta.url).pathname,{'@/auth/AuthProvider':{useAuth:()=>({privateEpoch:4,privateBlocked:false,can:key=>permissions.has(key)})},'react-router-dom':{useLocation:()=>location,useNavigate:()=>(...args)=>navigations.push(args)},'@/components/wells/WellHistoryPanel':{WellHistoryPanel:()=>React.createElement('p',null,'card-owner')},'@/components/work-records/WorkRecordsPanel':{WorkRecordsPanel:()=>React.createElement('p',null,'works-owner')}});
  const html=renderToStaticMarkup(React.createElement(WellHistoryWorkspace,{wellId:'9007199254740993'}));assert.match(html,permissions.has('wells.history.read')?/card-owner/:/works-owner/);if(!permissions.has('wells.history.read'))assert.doesNotMatch(html,/card-owner/);if(!permissions.has('work_records.read'))assert.doesNotMatch(html,/works-owner/);
 }
});
