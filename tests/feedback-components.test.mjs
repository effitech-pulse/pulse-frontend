import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/index.ts',import.meta.url).pathname;
function hookHarness(){const states=[];let cursor=0;return{reset:()=>{cursor=0;},react:{...React,useState(initial){const i=cursor++;if(!states[i])states[i]={v:typeof initial==='function'?initial():initial};return[states[i].v,v=>{states[i].v=typeof v==='function'?v(states[i].v):v;}];},useRef(v){const i=cursor++;return(states[i]??={current:v});},useMemo:fn=>fn(),useCallback:fn=>fn,useLayoutEffect(){}}};}
function nodes(value,out=[]){if(!value||typeof value!=='object')return out;if(Array.isArray(value)){for(const v of value)nodes(v,out);}else if(value.props){out.push(value);nodes(value.props.children,out);if(value.props.items)for(const item of value.props.items)nodes(item.children,out);if(value.props.handle)nodes(value.props.handle,out);}return out;}
const data={complete:true,employee_count:1,organizations:[{key:'o',value:'Организация',employee_count:1,divisions:[{key:'d',value:'Подразделение',employee_count:1,departments:[{key:'p',value:'Отдел',employee_count:1,employees:[{id:'23',name:'Сотрудник',job_title:'Инженер',active:true}]}]}]}]};
test('actual graph pointer drag, keyboard cancel and reset move view geometry without changing employee hierarchy',()=>{
 const harness=hookHarness(),{OrganizationTree}=loadDependency('@/components/people/OrganizationTree',parent,{'react':harness.react});
 const input=structuredClone(data);const render=()=>{harness.reset();return OrganizationTree({data:input});};
 const card=tree=>nodes(tree).find(n=>n.props.card?.key==='employee:23');
 let tree=render(),original=card(tree).props.card;
 const target={focus(){},setPointerCapture(){},hasPointerCapture(){return true;},releasePointerCapture(){}};
 let handle=card(tree).props.handle;handle.props.onPointerDown({pointerId:1,clientX:20,clientY:20,currentTarget:target,stopPropagation(){},preventDefault(){}});
 tree=render();handle=card(tree).props.handle;handle.props.onPointerMove({pointerId:1,clientX:84,clientY:52,stopPropagation(){}});
 tree=render();assert.equal(card(tree).props.card.x,original.x+64);assert.equal(card(tree).props.card.y,original.y+32);
 card(tree).props.handle.props.onPointerUp({pointerId:1,currentTarget:target,stopPropagation(){}});tree=render();card(tree).props.handle.props.onClick();tree=render();assert.equal(card(tree).props.handle.props['aria-pressed'],false,'pointer click does not restart placement');
 const keyboard=key=>({key,shiftKey:false,preventDefault(){},stopPropagation(){}});
 card(tree).props.handle.props.onKeyDown(keyboard('ArrowRight'));tree=render();assert.equal(card(tree).props.card.x,original.x+80);
 card(tree).props.handle.props.onKeyDown(keyboard('Escape'));tree=render();assert.equal(card(tree).props.card.x,original.x+64);
 nodes(tree).find(n=>n.props.children==='Сбросить размещение').props.onClick();tree=render();assert.equal(card(tree).props.card.x,original.x);assert.equal(card(tree).props.card.y,original.y);
 card(tree).props.handle.props.onPointerDown({pointerId:2,clientX:20,clientY:20,currentTarget:target,stopPropagation(){},preventDefault(){}});tree=render();card(tree).props.handle.props.onPointerUp({pointerId:2,currentTarget:target,stopPropagation(){}});tree=render();
 assert.ok(nodes(tree).some(n=>n.props['aria-label']==='Перемещение выбранной карточки'));
 nodes(tree).find(n=>n.props.children==='Вправо').props.onClick();tree=render();assert.equal(card(tree).props.card.x,original.x+16);
 nodes(tree).find(n=>n.props.children==='Отменить перемещение').props.onClick();tree=render();assert.equal(card(tree).props.card.x,original.x);
 assert.equal(card(tree).props.children.props.to,'/people/23');assert.deepEqual(input,data);
});
test('full page notifications keep explicit read separate from opening and preserve unread/all controller filter',async()=>{
 const previousDocument=globalThis.document;globalThis.document={activeElement:null};
 const harness=hookHarness(),calls=[];
 const {NotificationsPanel}=loadDependency('@/components/notifications/NotificationsPanel',parent,{'react':harness.react,'@/auth/AuthProvider':{useAuth:()=>({capturePrivate:()=>({current:()=>false})})}});
 const n={personal:true,capability:{enabled:true,families:['collection.failed.v1']},blocked:false,items:[{notification_id:'n1',read_at:null}],state:'unread',mutations:{},controller:{markRead:async id=>{calls.push(['read',id]);return true;},setState:async state=>calls.push(['filter',state])}};
 harness.reset();const tree=NotificationsPanel({notifications:n,headingRef:{current:null},onOpen:id=>calls.push(['open',id])});
 assert.equal(tree.type,'section');assert.equal(tree.props.id,'f4-notifications');
 const row=nodes(tree).find(n=>n.props.item?.notification_id==='n1');row.props.onOpen();assert.deepEqual(calls,[['open','n1']]);row.props.onMark();await Promise.resolve();assert.deepEqual(calls,[['open','n1'],['read','n1']]);
 nodes(tree).find(n=>n.props.id==='f4-tabs').props.onChange('all');await Promise.resolve();assert.deepEqual(calls.at(-1),['filter','all']);if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument;
});
test('run history reads only an explicitly linked saved snapshot, fences private scope and propagates cancellation',async()=>{
 const harness=hookHarness(),queries=[],reads=[];let blocked=false,raw='3';
 const run={id:3,status:'done',state:'success',started_at:'2026-10-27T08:00:00Z',finished_at:'2026-10-27T08:01:00Z',snapshot_id:'saved',wells_scored:0,alerts_count:0};
 const {CalculationRunsPage}=loadDependency('@/pages/CalculationRunsPage',parent,{'react':{...harness.react,useEffect(){}},'@/auth/AuthProvider':{useAuth:()=>({privateEpoch:7,privateBlocked:blocked,can:()=>true,canFull:()=>true})},'react-router-dom':{Link:'Link',useSearchParams:()=>[new URLSearchParams(raw?`run_id=${raw}`:'')]},'@tanstack/react-query':{useQuery:options=>{queries.push(options);return {data:options.queryKey[0]==='calculation-runs'?{running:false,runs:[run]}:{outcomes:[]},isLoading:false,isError:false};}},'@/api/ml':{mlApi:{runs:async(...args)=>reads.push(['runs',...args]),snapshot:async(...args)=>reads.push(['snapshot',...args])}},'@/components/common/LocalEntityTable':{LocalEntityTable:'Table'}});
 function render(){harness.reset();queries.length=0;return CalculationRunsPage();}
 let tree=render();assert.equal(queries[1].enabled,true);const signal=new AbortController().signal;await queries[0].queryFn({signal});await queries[1].queryFn({signal});assert.deepEqual(reads,[['runs',1000,signal],['snapshot',3,signal]]);
 assert.equal(queries[1].queryKey[1],7);assert.equal(nodes(tree).find(n=>n.props.tableKey==='calculation-runs').props.dataSource[0].wells_scored,0);
 run.snapshot_id=null;render();assert.equal(queries[1].enabled,false,'legacy done without snapshot never fetches latest');
 run.snapshot_id='saved';raw='4';render();assert.equal(queries[1].enabled,false,'unknown history ID never fetches another snapshot');
 raw='3';blocked=true;tree=render();assert.equal(queries[0].enabled,false);assert.equal(queries[1].enabled,false);assert.equal(nodes(tree).some(n=>n.props.tableKey),false,'private revocation removes stale table');
});
test('overview uses actual scoped outcomes and column filters, ignoring obsolete saved fund filters',()=>{
 const harness=hookHarness();const outcomes=[{app_well_id:'1',status:'insufficient',reason_code:'missing_channels',bounds:null,result:null},{app_well_id:'2',status:'error',reason_code:'calculation_error',bounds:null,result:null}];
 const response={profile:'cohort',snapshot_id:'saved',run_id:3,as_of:null,running:false,outcomes,coverage:{visible_count:2,scored_count:0},provenance_status:'partial'};
 const {Dashboard}=loadDependency('@/pages/Dashboard',parent,{'react':harness.react,'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,canFull:()=>false})},'@/theme/FundFilters':{useFundFilters:()=>({filters:{search:'old invisible search',sort:'id_asc',ngdu:999}})},'@tanstack/react-query':{useQuery:()=>({data:response,isSuccess:true})},'@/hooks/useWells':{useWells:()=>({data:[],isSuccess:true}),useDepartments:()=>({data:[]})},'@/hooks/useMlRun':{useMlRun:()=>({running:false,lastRun:null,start:{}})},'@/components/ml/ExplainBars':{ExplainBars:'Explain'},'@/components/common/LocalEntityTable':{LocalEntityTable:'Table'}});
 harness.reset();const view=Dashboard(),table=nodes(view).find(n=>n.props.tableKey==='overview-attention');
 assert.equal(table.props.dataSource.length,2);assert.deepEqual(table.props.dataSource.map(r=>r.risk),[null,null]);assert.deepEqual(table.props.fields.filter(f=>f.kind==='enum').map(f=>f.key),['department','status']);
});
