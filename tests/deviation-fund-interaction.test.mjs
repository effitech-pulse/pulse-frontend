import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const flush=()=>new Promise(r=>setImmediate(r));
const walk=n=>!n||typeof n!=='object'?[]:[n,...React.Children.toArray(n.props?.children).flatMap(walk)];
function hooks(){let pointer=0,effects=[];const slots=[];const react={...React,useState(initial){const i=pointer++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(value){const i=pointer++;return slots[i]??(slots[i]={current:value});},useEffect(fn,deps){const i=pointer++,old=slots[i];if(!old||deps.some((v,n)=>v!==old.deps[n]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}};return {react,render(fn){pointer=0;effects=[];const tree=fn();effects.forEach(fn=>fn());return tree;},dispose(){slots.forEach(s=>s?.cleanup?.());}};}
const parent=fileURLToPath(import.meta.url),selection={well_ids:['9007199254740993'],ngdu_ids:['-900'],department_ids:['0'],search:'A',include_archived:false};
test('fund selection travels through query, frozen pagination and remembered return URL',async()=>{
 const h=hooks(),requests=[];let search='',tree;const oldWindow=global.window,oldDocument=global.document;
 global.window={location:{href:"http://fixture/"},addEventListener(){},removeEventListener(){}};global.document={addEventListener(){},removeEventListener(){}};
 const {DeviationsReport}=loadDependency('@/components/operating/DeviationsReport',parent,{react:h.react,'react-router-dom':{useLocation:()=>({search,pathname:'/operating-reports'}),useNavigate:()=>value=>{search='?'+value.search;},Link:()=>null},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,capturePrivate:()=>({current:()=>true}),privateEpoch:1})},'@/hooks/useUA':{useUA:()=>({capabilities:{can_manage_tasks:false,notice:{required:false}}})},'@/api/deviations':{deviationApi:{catalog:async()=>({items:[{pair_id:'temp',direction:'above'}]}),query:async input=>{requests.push(input);return {normalized_query:{...input,as_of:'2026-12-01T00:00:00.000001Z'},items:[{well_id:'9007199254740993',status:'deviation',context:{}}],view_id:'frozen',next_cursor:input.cursor?null:'next',captured_at:'now'};}}}});
 const render=()=>tree=h.render(()=>DeviationsReport()),find=fn=>walk(tree).find(fn),button=label=>find(n=>n.props?.children===label);
 try{render();await flush();render();const fund=find(n=>n.props?.value?.well_ids);fund.props.onChange(selection);render();button('Сформировать отчёт').props.onClick();await flush();render();assert.deepEqual(requests[0].selection,selection);
 button('Загрузить ещё').props.onClick();await flush();render();assert.deepEqual(requests[1].selection,selection);assert.equal(requests[1].cursor,'next');assert.equal(requests[1].expected_view_id,'frozen');assert.equal(requests[1].as_of,'2026-12-01T00:00:00.000001Z');
 const table=find(n=>n.props?.rows);table.props.columns.find(c=>c.key==='well').render(null,table.props.rows[0]).props.onClick();assert.deepEqual(JSON.parse(new URLSearchParams(search).get('deviation_query')).selection,selection);const actions=table.props.columns.find(c=>c.key==='actions').render(null,table.props.rows[0]);walk(actions).find(n=>n.props?.children==='График').props.onClick();const restored=JSON.parse(new URLSearchParams(search).get('deviation_query'));assert.deepEqual(restored.selection,selection);assert.equal(restored.as_of,'2026-12-01T00:00:00.000001Z');
 render();await flush();render();assert.deepEqual(find(n=>n.props?.value?.well_ids).props.value,selection);
 }finally{h.dispose();global.window=oldWindow;global.document=oldDocument;}
});
test('catalogue denial leaves saved selection editable and never reads forbidden references',async()=>{
 const h=hooks();let wellsCalls=0,refsCalls=0,tree;
 const {DeviationFundControls}=loadDependency('@/components/operating/DeviationFundControls',parent,{react:h.react,'@/auth/AuthProvider':{useAuth:()=>({can:key=>key==='wells.read',privateEpoch:1,capturePrivate:()=>({current:()=>true})})},'@/api/wells':{wellsApi:{list:async()=>{wellsCalls++;throw Error('403');}},ngduApi:{list:()=>{refsCalls++;return [];}},departmentsApi:{list:()=>{refsCalls++;return [];}}}});
 const render=()=>tree=h.render(()=>DeviationFundControls({value:selection,onChange(){}}));render();await flush();render();assert.equal(wellsCalls,1);assert.equal(refsCalls,0);assert.ok(walk(tree).some(n=>typeof n.props?.message==='string'&&n.props.message.includes('Каталог фонда недоступен')));const select=walk(tree).find(n=>n.props?.['aria-label']==='Скважины фонда');assert.deepEqual(select.props.value,['9007199254740993']);assert.equal(select.props.disabled,undefined);h.dispose();
});
test('Tab closes the fund picker without letting the option list consume focus or mutate selection',async()=>{
 const h=hooks();let tree,value=selection;
 const {DeviationFundControls}=loadDependency('@/components/operating/DeviationFundControls',parent,{react:h.react,'@/auth/AuthProvider':{useAuth:()=>({can:()=>false,privateEpoch:1,capturePrivate:()=>({current:()=>true})})}});
 const render=()=>tree=h.render(()=>DeviationFundControls({value,onChange:next=>value=next}));render();const select=()=>walk(tree).find(n=>n.props?.['aria-label']==='НГДУ фонда');select().props.onOpenChange(true);render();assert.equal(select().props.open,true);
 const label=walk(tree).find(n=>n.type==='label'&&walk(n).some(child=>child.props?.['aria-label']==='НГДУ фонда'));assert.equal(typeof label.props.onKeyDownCapture,'function');let stopped=false,prevented=false;label.props.onKeyDownCapture({key:'Tab',stopPropagation(){stopped=true;},preventDefault(){prevented=true;}});render();assert.equal(select().props.open,false);assert.equal(stopped,true);assert.equal(prevented,false,'native Tab must still advance focus');assert.deepEqual(value,selection);h.dispose();
});
