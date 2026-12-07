import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createMemoryRouter,RouterProvider} from 'react-router-dom';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/hooks/useTableState.ts',import.meta.url).pathname;
const {useTableState}=loadDependency('@/hooks/useTableState',parent,{});
const fields=[{key:'name',label:'Имя',kind:'text',read:r=>r.name}];
const query={version:1,filters:[{field:'name',op:'contains',value:'Насос'}],sort:[{field:'name',direction:'desc'}]};
function mount(url,key){
 let table;const old=React.useLayoutEffect;React.useLayoutEffect=effect=>effect();
 const Probe=()=>{table=useTableState(key,fields);return null;};
 const router=createMemoryRouter([{path:'*',element:React.createElement(Probe)}],{initialEntries:[url]});
 return {router,render(){renderToStaticMarkup(React.createElement(RouterProvider,{router}));return table;},close(){router.dispose();React.useLayoutEffect=old;}};
}
for(const [path,key,context] of [
 ['/structure','NgduPanel',{view:'manage',management_tab:'ngdu'}],
 ['/structure','DepartmentsPanel',{view:'manage',management_tab:'departments'}],
 ['/integrations','mapping-profiles',{tab:'mapping'}],
 ['/integrations','collection-logs',{tab:'logs'}],
 ['/wells/7','equipmenthistory-7',{tab:'equipment',equipment_view:'history'}],
 ['/wells/7','work-records.7',{tab:'history',history_mode:'works',work_view:'list'}],
 ['/wells/7','work-record-history.7.11',{tab:'history',history_mode:'works',work_view:'history',work_id:'11'}],
 ['/system/access','group-members-8-members',{tab:'groups',entity:'groups',id:'8'}],
 ['/wells/7','complications-7',{tab:'details'}],
 ['/wells/7','file-jobs-7',{tab:'checks'}],
])test(`copy → fresh mount preserves report ${key} and resets paging`,async()=>{
 const before=mount(path,key);let link;
 const previous=globalThis.window;globalThis.window={location:{origin:'https://pulse.test'}};
 try{before.render().setQuery(query);before.render().setPage(4,50);before.render().next('private-cursor','private-revision');link=before.render().selectionLink();}finally{before.close();globalThis.window=previous;}
 const url=new URL(link);for(const [name,value] of Object.entries(context))assert.equal(url.searchParams.get(name),value);
 assert.doesNotMatch(link,/private-cursor|private-revision/);
 const after=mount(url.pathname+url.search,key);try{const state=after.render();assert.deepEqual(state.query,query);assert.equal(state.pageSize,50);assert.equal(state.page,1);assert.deepEqual(state.cursors,[]);assert.equal(state.revision,undefined);}finally{after.close();}
});
test('telemetry share restores validated fixed period, channels and zoom without defaults',()=>{
 const {readTelemetrySelection}=loadDependency('@/lib/reportSelection',parent,{});
 const valid={start:'2026-10-01T00:00:00.000Z',end:'2026-10-05T00:00:00.000Z',channels:['Ia','Ic'],zoom:[0.2,0.8]};
 assert.deepEqual(readTelemetrySelection(new URLSearchParams({telemetry_selection:JSON.stringify(valid)}),['Ia','Ib','Ic']),valid);
 assert.equal(readTelemetrySelection(new URLSearchParams({telemetry_selection:'{"start":"invalid"}'}),['Ia']),undefined);
});
for(const permission of [false,true])test(`history copy follows read permission (${permission}), independently of export`,()=>{
 let captured;
 const state={query,page:1,pageSize:25,cursors:[],setQuery:()=>{},selectionLink:()=>'/wells/7?tab=equipment&equipment_view=history'};
 const {EquipmentPassportHistory}=loadDependency('@/components/equipment/EquipmentPassportHistory',parent,{
  '@/auth/AuthProvider':{useAuth:()=>({can:()=>permission})},
  '@/hooks/useServerTable':{useServerTable:()=>({state,data:{items:[],next_cursor:null},pagination:{},refresh:()=>{}})},
  '@/components/common/PulseTable':{PulseTable:props=>{captured=props;return null;}},
 });
 renderToStaticMarkup(React.createElement(EquipmentPassportHistory,{wellId:'7',canExport:false,canUpdate:false,onBack:()=>{},onEdit:()=>{},onFailure:()=>{}}));
 assert.equal(captured.selectionLink,permission?state.selectionLink:undefined);
});
for(const key of ['groups','roles'])test(`${key} selection does not advertise an unrelated editor or draft copy`,()=>{
 const {tableSelectionLink}=loadDependency('@/lib/tableState',parent,{});
 const url=new URL(tableSelectionLink('https://pulse.test',{pathname:'/system/access',search:'?tab='+key+'&entity=groups&id=new&copy=1',hash:'',state:null},key,{query,page:4,pageSize:50,cursors:['secret'],revision:'secret'},fields));
 for(const name of ['entity','id','copy'])assert.equal(url.searchParams.has(name),false);
});
test('server request respects restored pageSize instead of a fixed limit',async()=>{
 let options,request;
 const {useServerTable}=loadDependency('@/hooks/useServerTable',parent,{
  react:{...React,useState:()=>['',()=>{}],useEffect:()=>{}},
  '@/hooks/useTableState':{useTableState:()=>({query,page:1,pageSize:50,cursors:[]})},
  '@tanstack/react-query':{useQueryClient:()=>({}),useQuery:value=>{options=value;return {};}}});
 useServerTable('probe',fields,async value=>{request=value;return {items:[],next_cursor:null};});
 await options.queryFn({signal:new AbortController().signal});
 assert.equal(request.pageSize,50);assert.ok(options.queryKey.includes(50));
});
