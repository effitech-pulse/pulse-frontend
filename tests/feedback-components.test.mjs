import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/index.ts',import.meta.url).pathname;
function hookHarness(){const states=[];let cursor=0;return{reset:()=>{cursor=0;},react:{...React,useState(initial){const i=cursor++;if(!states[i])states[i]={v:typeof initial==='function'?initial():initial};return[states[i].v,v=>{states[i].v=typeof v==='function'?v(states[i].v):v;}];},useRef(v){const i=cursor++;return(states[i]??={current:v});},useMemo(fn,deps){const i=cursor++;if(!states[i]||!deps||deps.some((v,j)=>!Object.is(v,states[i].deps?.[j])))states[i]={v:fn(),deps};return states[i].v;},useCallback:fn=>fn,useLayoutEffect(){}}};}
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
 assert.ok(nodes(card(tree).props.children).some(n=>n.props.to==='/people/23'));assert.deepEqual(input,data);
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
 const harness=hookHarness(),queries=[],reads=[],purged=[];const client={cancelQueries:async()=>purged.push('cancel'),removeQueries:()=>purged.push('remove')};let blocked=false,raw='3';
 const run={id:3,status:'done',state:'success',started_at:'2026-10-27T08:00:00Z',finished_at:'2026-10-27T08:01:00Z',snapshot_id:'saved',wells_scored:0,alerts_count:0};
 const {CalculationRunsPage}=loadDependency('@/pages/CalculationRunsPage',parent,{'react':{...harness.react,useEffect(){}},'@/auth/AuthProvider':{useAuth:()=>({privateEpoch:7,privateBlocked:blocked,can:()=>true,canFull:()=>true,capturePrivate:()=>({current:()=>true}),refreshSessionVerified:async()=>true})},'react-router-dom':{Link:'Link',useSearchParams:()=>[new URLSearchParams(raw?`run_id=${raw}`:'')]},'@tanstack/react-query':{useQueryClient:()=>client,useQuery:options=>{queries.push(options);return {data:options.queryKey[0]==='calculation-runs'?{running:false,runs:[run]}:{outcomes:[]},isLoading:false,isError:false};}},'@/api/ml':{mlApi:{runs:async(...args)=>reads.push(['runs',...args]),snapshot:async(...args)=>reads.push(['snapshot',...args])}},'@/components/common/LocalEntityTable':{LocalEntityTable:'Table'}});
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
 const outcome={app_well_id:'3',status:'scored',reason_code:'scored',bounds:null,result:{verdict:'norm',latest_risk:0,n_windows:10,windows_running:10,windows_above_watch:0,timeline:[]}};outcomes.push(outcome);
 for(const [verdict,label,color] of [['norm','Рассчитано',undefined],['watch','Наблюдение','gold'],['alert','Тревога','red']]){
  outcome.result.timeline=verdict==='alert'?[]:[{window_end:'2026-10-28T04:00:00Z',risk:0}];outcome.result.verdict=verdict;outcome.result.last_window_data_ok=verdict==='norm'?false:verdict==='watch'?true:undefined;harness.reset();let next=Dashboard();const nextTable=nodes(next).find(n=>n.props.tableKey==='overview-attention'),row=nextTable.props.dataSource.find(r=>r.app_well_id==='3');
  row.rule_findings=['Потеря связи'];assert.equal(nextTable.props.fields.find(f=>f.key==='reason').read(row),'Потеря связи');assert.ok(nodes(nextTable.props.columns.find(c=>c.key==='reason').render(null,row)).some(n=>n.props.children==='Сработавшие правила'),'rule findings carry an explicit caption independent of risk/tier');
  nodes(nextTable.props.columns.find(c=>c.key==='action').render(null,row)).find(n=>n.props['aria-label']==='Объяснение оценки ID Pulse 3').props.onClick();harness.reset();next=Dashboard();
  const tag=nodes(next).find(n=>Object.hasOwn(n.props,'color')&&n.props.children===label);assert.ok(tag,`modal has honest ${label}`);assert.equal(tag.props.color,color);
  const check=nodes(next).find(n=>n.props.message===(verdict==='norm'?'Обнаружены признаки потери связи в окне':verdict==='watch'?'Признаков потери связи не обнаружено':'Нет результата проверки связи'));assert.ok(check,'explanation retains independent window check');assert.equal(check.props.type,verdict==='norm'?'warning':'info');
  if(verdict==='alert')assert.equal(check.props.description.props.children[0],'Граница окна не передана');
  else assert.match(check.props.description.props.children[0],/^Окно заканчивается /,'partial window right edge must be labelled as window boundary rather than check timestamp');
 }

});
test('users-only manager has a canonical edit path from employee directory, read-only does not',()=>{
 const harness=hookHarness();let update=true;
 const {PeoplePage}=loadDependency('@/pages/PeoplePage',parent,{'react':harness.react,'@/auth/AuthProvider':{useAuth:()=>({principal:{authenticated:true,mechanism:'session',account_id:1},privateEpoch:1,privateBlocked:false,can:key=>key==='users.update'&&update})},'@tanstack/react-query':{useQuery:()=>({})},'@/components/common/ServerEntityTable':{ServerEntityTable:'Table'}});
 const render=()=>{harness.reset();return PeoplePage();};
 let table=nodes(render()).find(n=>n.props.tableKey==='people');const actions=table.props.columns.find(c=>c.key==='actions');assert.ok(actions,'existing employee must have a visible edit action');
 assert.equal(actions.render(null,{id:'9007199254740993'}).props.to,'/system/access/users/9007199254740993/edit?tab=users');
 update=false;table=nodes(render()).find(n=>n.props.tableKey==='people');assert.equal(table.props.columns.find(c=>c.key==='actions').render(null,{id:'23'}),null);
});
test('history403 hides cached list and selected snapshot, scopes purge and focuses route heading once',async()=>{
 const harness=hookHarness(),queries=[],purges=[],deps=[],heading={focus(){focuses++;}};let effects=[],effectIndex=0,focuses=0,rechecks=0;
 const previousDocument=globalThis.document;globalThis.document={getElementById:id=>id==='calculation-runs-heading'?heading:null};
 const client={cancelQueries:async options=>purges.push(['cancel',options]),removeQueries:options=>purges.push(['remove',options])};
 const react={...harness.react,useEffect(fn,next){const i=effectIndex++;if(!deps[i]||next.some((v,j)=>!Object.is(v,deps[i][j]))){deps[i]=next;effects.push(fn);}}};
 const run={id:3,status:'done',state:'success',snapshot_id:'saved',started_at:'2026-10-27T08:00:00Z',finished_at:null,wells_scored:0,alerts_count:0};
 const {CalculationRunsPage}=loadDependency('@/pages/CalculationRunsPage',parent,{'react':react,'@/auth/AuthProvider':{useAuth:()=>({privateEpoch:7,privateBlocked:false,can:()=>true,canFull:()=>true,capturePrivate:()=>({current:()=>true}),refreshSessionVerified:async()=>{rechecks++;return true;}})},'react-router-dom':{Link:'Link',useSearchParams:()=>[new URLSearchParams('run_id=3')]},'@tanstack/react-query':{useQueryClient:()=>client,useQuery:options=>{queries.push(options);return {data:options.queryKey[0]==='calculation-runs'?{running:false,runs:[run]}:{outcomes:[{app_well_id:'secret'}]},isLoading:false};}},'@/api/ml':{mlApi:{runs:async()=>{throw {isAxiosError:true,response:{status:403}};}}},'@/components/common/LocalEntityTable':{LocalEntityTable:'Table'}});
 function render(){harness.reset();queries.length=0;effectIndex=0;effects=[];const tree=CalculationRunsPage();for(const effect of effects)effect();return tree;}
 try{let tree=render();assert.equal(focuses,1);assert.equal(nodes(tree).find(n=>n.type==='h1').props.tabIndex,-1);render();assert.equal(focuses,1,'query/poll rerender must not steal focus');
  await assert.rejects(queries[0].queryFn({signal:new AbortController().signal}));tree=render();assert.equal(nodes(tree).some(n=>n.props.tableKey),false);assert.equal(queries.every(q=>q.enabled===false),true);assert.equal(rechecks,1);
  assert.deepEqual(purges.map(x=>x[0]),['cancel','remove']);const predicate=purges[0][1].predicate;assert.equal(predicate({queryKey:['calculation-run-snapshot',7,3]}),true);assert.equal(predicate({queryKey:['calculation-runs',8]}),false);assert.equal(predicate({queryKey:['people',7]}),false);
 }finally{if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument;}
});

test('whole org-card surface and text drag with zoom, threshold and cancel while preserving keyboard and local-only hierarchy',()=>{
 const harness=hookHarness(),{OrganizationTree}=loadDependency('@/components/people/OrganizationTree',parent,{'react':harness.react});
 const input=structuredClone(data),render=()=>{harness.reset();return OrganizationTree({data:input});};
 const item=tree=>nodes(tree).find(n=>n.props.card?.key==='employee:23');
 let tree=render(),original=item(tree).props.card,captures=0;
 const host={scrollLeft:0,scrollTop:0,clientWidth:800,clientHeight:400};nodes(tree).find(n=>n.props.role==='tree').ref.current=host;
 const target={focus(){},setPointerCapture(){captures++;},hasPointerCapture(){return true;},releasePointerCapture(){}};
 const event=(x,y,extra={})=>({pointerId:7,pointerType:'mouse',button:0,isPrimary:true,clientX:x,clientY:y,target:{closest:()=>null},currentTarget:target,stopPropagation(){},preventDefault(){},...extra});
 let surface=item(tree).props.children;assert.equal(typeof surface.props.onPointerDown,'function','noninteractive card text must start the drag gesture');
 surface.props.onPointerDown(event(20,20));surface.props.onPointerMove(event(22,22));tree=render();assert.equal(item(tree).props.card.x,original.x);assert.equal(captures,0,'short click must not capture or move');item(tree).props.children.props.onPointerUp(event(22,22));
 nodes(tree).find(n=>n.props['aria-label']==='Увеличить масштаб').props.onClick();tree=render();surface=item(tree).props.children;
 surface.props.onPointerDown(event(20,20));surface.props.onPointerMove(event(100,60));tree=render();assert.equal(item(tree).props.card.x,original.x+64);assert.equal(item(tree).props.card.y,original.y+32);assert.equal(captures,1);
 item(tree).props.children.props.onPointerDown(event(100,60,{pointerId:8,isPrimary:false}));item(tree).props.children.props.onPointerMove(event(120,80));tree=render();assert.equal(item(tree).props.card.x,original.x+80,'secondary pointer must not steal the active card gesture');assert.equal(item(tree).props.card.y,original.y+48);
 item(tree).props.children.props.onPointerCancel(event(100,60));tree=render();assert.equal(item(tree).props.card.x,original.x);assert.equal(item(tree).props.card.y,original.y);
 surface=item(tree).props.children;surface.props.onPointerDown(event(20,20));surface.props.onPointerMove(event(100,60));tree=render();item(tree).props.children.props.onKeyDown({key:'Escape',currentTarget:target,preventDefault(){},stopPropagation(){}});tree=render();assert.equal(item(tree).props.card.x,original.x);
 item(tree).props.handle.props.onKeyDown({key:'ArrowRight',shiftKey:true,preventDefault(){},stopPropagation(){}});tree=render();assert.equal(item(tree).props.card.x,original.x+64);item(tree).props.handle.props.onKeyDown({key:'Enter',preventDefault(){},stopPropagation(){}});tree=render();
 nodes(tree).find(n=>n.props.children==='Сбросить размещение').props.onClick();tree=render();assert.equal(item(tree).props.card.x,original.x);assert.ok(nodes(item(tree).props.children).some(n=>n.props.to==='/people/23'));assert.deepEqual(input,data);
});
test('interactive children keep link/disclosure actions while background pan does not move org cards',()=>{
 const harness=hookHarness(),{OrganizationTree}=loadDependency('@/components/people/OrganizationTree',parent,{'react':harness.react});
 const input=structuredClone(data),render=()=>{harness.reset();return OrganizationTree({data:input});};
 const item=(tree,key)=>nodes(tree).find(n=>n.props.card?.key===key);let tree=render(),original=item(tree,'employee:23').props.card,captured=false;
 const target={focus(){},setPointerCapture(){captured=true;},hasPointerCapture(){return false;},releasePointerCapture(){}};
 for(const tagName of ['A','BUTTON','INPUT']){const event={pointerId:1,pointerType:'mouse',button:0,clientX:0,clientY:0,target:{closest:()=>({tagName})},currentTarget:target,stopPropagation(){},preventDefault(){}};let surface=item(tree,'employee:23').props.children;assert.equal(typeof surface.props.onPointerDown,'function');surface.props.onPointerDown(event);surface.props.onPointerMove({...event,clientX:100});surface.props.onPointerUp({...event,clientX:100});tree=render();assert.equal(item(tree,'employee:23').props.card.x,original.x);assert.equal(captured,false);}
 assert.ok(nodes(item(tree,'employee:23').props.children).some(n=>n.props.to==='/people/23'));
 const branch=item(tree,'o').props.children,disclosure=nodes(branch).find(n=>n.type==='button'&&n.props.className==='organization-chart-disclosure');assert.ok(disclosure,'branch expansion remains a separate native control');disclosure.props.onClick();tree=render();assert.equal(item(tree,'o').props.children.props['aria-expanded'],false);assert.equal(item(tree,'employee:23'),undefined);nodes(item(tree,'o').props.children).find(n=>n.type==='button').props.onClick();tree=render();
 const host={...target,scrollLeft:100,scrollTop:100},viewport=nodes(tree).find(n=>n.props.role==='tree');const pan={pointerId:3,pointerType:'mouse',button:0,clientX:20,clientY:20,target:{closest:()=>null},currentTarget:host,preventDefault(){}};viewport.props.onPointerDown(pan);viewport.props.onPointerMove({...pan,clientX:70,clientY:50});viewport.props.onPointerUp(pan);assert.equal(host.scrollLeft,50);assert.equal(host.scrollTop,70);tree=render();assert.equal(item(tree,'employee:23').props.card.x,original.x);assert.deepEqual(input,data);
});
