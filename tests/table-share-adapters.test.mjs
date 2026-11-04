import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/components/common/PulseTable.tsx',import.meta.url).pathname;
const query={version:1,filters:[],sort:[]};
for(const kind of ['LocalEntityTable','ServerEntityTable'])for(const shareSelection of [undefined,false,true])test(`${kind} shares only when explicitly opted in (${shareSelection})`,()=>{
 let captured;const selectionLink=()=>'/wells?shared=true';
 const state={query,page:1,pageSize:20,cursors:[],setQuery:()=>{},setPage:()=>{},selectionLink};
 const boundaries={'../../hooks/useTableState':{useTableState:()=>state},'../../hooks/useServerTable':{useServerTable:()=>({state,pagination:{},refresh:()=>{}})},'./PulseTable':{PulseTable:props=>{captured=props;return null;}}};
 const Component=loadDependency(`@/components/common/${kind}`,parent,boundaries)[kind];
 renderToStaticMarkup(React.createElement(Component,{shareSelection,tableKey:'wells',fields:[],columns:[],dataSource:[],read:async()=>({items:[],next_cursor:null})}));
 assert.equal(captured.selectionLink,shareSelection?selectionLink:undefined);
});
test('common export header exposes adjacent compact share even without export rights and with empty/error data',()=>{
 const {PulseTable}=loadDependency('@/components/common/PulseTable',parent,{});
 const html=renderToStaticMarkup(React.createElement(PulseTable,{mode:'local',rows:[],schema:{fields:[],defaultSort:[],rowId:r=>r.id},columns:[],query,onQueryChange:()=>{},pagination:false,selectionLink:()=>'/wells?selection',loading:true,error:'Unavailable',exportSpec:{reportKey:'wells',view:'fund',schemaVersion:1,columns:[],enabled:false,source:{kind:'local',complete:true,rows:[]}}}));
 assert.match(html,/aria-label="Экспорт текущей выборки"/);
 const copy=html.match(/<button[^>]*aria-label="Скопировать параметры выборки"[^>]*>/)?.[0];assert.ok(copy);assert.doesNotMatch(copy,/disabled/);
 assert.equal((html.match(/aria-label="Скопировать параметры выборки"/g)??[]).length,1);
});
for(const [name,file] of [['EquipmentPassportHistory','equipment/EquipmentPassportHistory'],['WorkRecordHistory','work-records/WorkRecordHistory']])test(`${name} retains history filters without offering a link to an unaddressable local view`,()=>{
 let captured;const state={query,page:2,pageSize:20,cursors:['history'],setQuery:()=>{},selectionLink:()=>'/wells/7?history-query'};
 const Component=loadDependency(`@/components/${file}`,parent,{'../../hooks/useServerTable':{useServerTable:()=>({state,data:{items:[],next_cursor:null},pagination:{canPrevious:false,onPrevious:()=>{},onNext:()=>{}},refresh:()=>{}})},'../common/PulseTable':{PulseTable:props=>{captured=props;return null;}}})[name];
 renderToStaticMarkup(React.createElement(Component,{wellId:'7',workId:'11',canUpdate:false,canExport:false,busy:false,onBack:()=>{},onExport:()=>{},onEdit:()=>{},onFailure:()=>{}}));
 assert.equal(captured.selectionLink,undefined);assert.equal(captured.query,query);assert.equal(typeof captured.onQueryChange,'function');
});
for(const name of ['Ngdu','Departments'])test(`${name} reference tab keeps history state without sharing an unaddressable management subtab`,async()=>{
 let captured;const {MemoryRouter}=await import('react-router-dom');
 const Component=loadDependency(`@/components/structure/${name}Panel`,parent,{'@/hooks/useWells':{useNgdus:()=>({data:[],isLoading:false}),useDepartments:()=>({data:[],isLoading:false}),useDeleteNgdu:()=>({}),useDeleteDepartment:()=>({})},'@/components/structure/NgduModal':{NgduModal:()=>null},'@/components/departments/DepartmentModal':{DepartmentModal:()=>null},'./PulseTable':{PulseTable:props=>{captured=props;return null;}}})[`${name}Panel`];
 renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(Component)));
 assert.equal(captured.selectionLink,undefined);assert.deepEqual(captured.query,{version:1,filters:[],sort:[]});
});

for(const name of ['WellsPage','MlRiskPage'])test(`${name} explicitly enables approved selection sharing`,async()=>{
 let captured;const {MemoryRouter}=await import('react-router-dom');
 const empty={data:[],isLoading:false,isFetching:false,refetch:()=>{}};
 const Component=loadDependency(`@/pages/${name}`,parent,{'@tanstack/react-query':{useQuery:()=>({isLoading:false,isFetching:false}),useQueryClient:()=>({})},'@/hooks/useWells':{useWells:()=>empty,useDepartments:()=>empty,useNgdus:()=>empty,useUpdateWell:()=>({})},'@/hooks/useMlRun':{useMlRun:()=>({start:{},running:false,lastRun:null})},'@/components/common/PageSpin':{PageSpin:({children})=>children},'@/components/common/LocalEntityTable':{LocalEntityTable:props=>{captured=props;return null;}},'@/components/wells/WellImportModal':{WellImportModal:()=>null},'@/components/wells/AddWellModal':{AddWellModal:()=>null}})[name];
 renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(Component)));
 assert.equal(captured.shareSelection,true);
});
