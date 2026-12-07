import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/pages/StructurePage.tsx',import.meta.url).pathname;
for(const tab of ['ngdu','departments'])test(`fresh route renders ${tab} management report instead of the default wells`,()=>{
 const {StructurePage}=loadDependency('@/pages/StructurePage',parent,{
  '@/pages/WellsPage':{WellsPage:()=>React.createElement('div',null,'wells report')},
  '@/components/structure/NgduPanel':{NgduPanel:()=>React.createElement('div',null,'ngdu report')},
  '@/components/structure/DepartmentsPanel':{DepartmentsPanel:()=>React.createElement('div',null,'departments report')},
  antd:{Button:()=>null,Card:({children})=>children,Tabs:({activeKey,items})=>items.find(i=>i.key===activeKey)?.children},
 });
 const html=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:[`/structure?view=manage&management_tab=${tab}`]},React.createElement(StructurePage)));
 assert.match(html,new RegExp(tab+' report'));assert.doesNotMatch(html,/wells report/);
});
for(const allowed of [false,true])test(`fresh equipment history honors current read permission (${allowed})`,()=>{
 const {EquipmentPassportPanel}=loadDependency('@/components/equipment/EquipmentPassportPanel',parent,{
  '@/auth/AuthProvider':{useAuth:()=>({mode:'local',principal:{mechanism:'session',access_model:'rbac_v1'},privateEpoch:1,privateBlocked:false,can:key=>key==='equipment_passports.read'||allowed&&key==='equipment_passports.history.read'})},
  '@tanstack/react-query':{useQueryClient:()=>({}),useQuery:()=>({data:{slots:[],provenance:[]}})},
  '@/components/equipment/EquipmentPassportHistory':{EquipmentPassportHistory:()=>React.createElement('div',null,'restored-history')},
 });
 const html=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:['/wells/7?tab=equipment&equipment_view=history']},React.createElement(EquipmentPassportPanel,{wellId:'7'})));
 assert.equal(html.includes('restored-history'),allowed);
});
function workHarness({history=true,recordWell='7',delayed=false}={}){
 let cursor=0;const slots=[],pending=[],effects=[],reads=[];let resolveRead;let routeSearch='?tab=history&history_mode=works&work_view=history&work_id=9223372036854775807';
 const hooks={...React,
  useState(initial){const i=cursor++;slots[i]??={value:typeof initial==='function'?initial():initial};return[slots[i].value,value=>{slots[i].value=typeof value==='function'?value(slots[i].value):value;}];},
  useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},
  useMemo(fn,deps){const i=cursor++;if(!slots[i]||deps.some((d,j)=>!Object.is(d,slots[i].deps[j])))slots[i]={value:fn(),deps};return slots[i].value;},
  useCallback(fn,deps){return hooks.useMemo(()=>fn,deps);},
  useEffect(fn,deps){const i=cursor++;if(!effects[i]||deps.some((d,j)=>!Object.is(d,effects[i].deps[j])))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});},
 };
 const History=()=>null;const client={cancelQueries:()=>{},removeQueries:()=>{}};
 const {WorkRecordsPanel}=loadDependency('@/components/work-records/WorkRecordsPanel',parent,{
  react:hooks,'react-router-dom':{useLocation:()=>({pathname:'/wells/7',search:routeSearch,hash:'',state:null}),useNavigate:()=>()=>{}},
  '@/auth/AuthProvider':{useAuth:()=>({mode:'local',principal:{mechanism:'session',access_model:'rbac_v1'},privateEpoch:1,privateBlocked:false,can:key=>key==='work_records.read'||history&&key==='work_records.history.read',capturePrivate:()=>({current:()=>true})})},
  '@tanstack/react-query':{useQueryClient:()=>client,useQuery:()=>({data:{mode:'active'}})},
  '@/hooks/useServerTable':{useServerTable:()=>({state:{query:{version:1,filters:[],sort:[]}},pagination:{},data:{items:[]}})},
  '@/api/workRecords':{readWorkRecord:(id,signal)=>{reads.push({id,signal});const value={id,well_id:recordWell};return delayed?new Promise(resolve=>resolveRead=()=>resolve(value)):Promise.resolve(value);}},
  '@/components/work-records/WorkRecordHistory':{WorkRecordHistory:History},
 });
 function render(){cursor=0;const tree=WorkRecordsPanel({wellId:'7'});pending.splice(0).forEach(fn=>fn());return tree;}
 function find(tree,type){if(!React.isValidElement(tree))return; if(tree.type===type)return tree;for(const child of React.Children.toArray(tree.props.children)){const found=find(child,type);if(found)return found;}}
 return {reads,render,changeRoute:search=>{routeSearch=search;return render();},history:()=>find(render(),History),resolve:()=>resolveRead(),dispose:()=>effects.forEach(e=>e?.cleanup?.())};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('fresh work history reads exact int64 record outside the current list and verifies its well',async()=>{
 const h=workHarness();h.render();await flush();const history=h.history();assert.ok(history);assert.equal(history.props.workId,'9223372036854775807');assert.equal(history.props.wellId,'7');assert.equal(h.reads.length,1);h.dispose();
});
test('work history without permission neither fetches the record nor mounts history',async()=>{
 const h=workHarness({history:false});h.render();await flush();assert.equal(h.reads.length,0);assert.equal(h.history(),undefined);h.dispose();
});
test('a shared work ID from another well never mounts its history',async()=>{
 const h=workHarness({recordWell:'8'});h.render();await flush();assert.equal(h.history(),undefined);h.dispose();
});
test('disposed route aborts its exact-record read and ignores its late result',async()=>{
 const h=workHarness({delayed:true});h.render();assert.equal(h.reads.length,1);h.dispose();assert.equal(h.reads[0].signal.aborted,true);h.resolve();await flush();assert.equal(h.history(),undefined);
});

test('same well URL transitions restore history → list → history and same ID detail',async()=>{
 const h=workHarness();h.render();await flush();assert.ok(h.history());
 h.changeRoute('?tab=history&history_mode=works&work_view=list');await flush();assert.equal(h.history(),undefined);
 h.changeRoute('?tab=history&history_mode=works&work_view=history&work_id=9223372036854775807');await flush();assert.ok(h.history());
 h.changeRoute('?tab=history&history_mode=works&work_view=detail&work_id=9223372036854775807');await flush();assert.equal(h.history(),undefined);h.dispose();
});
