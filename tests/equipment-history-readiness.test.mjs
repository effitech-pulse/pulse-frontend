import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';

// Catches counting an invisible current passport while the selected history has not loaded.
function harness(history=true){
 const scopes=new Map(),effects=[];let scope,cursor=0,route=new URLSearchParams(history?'tab=equipment&equipment_view=history':'tab=equipment'),epoch=1,blocked=false,historyAllowed=true;
 const views=[],notifications=[],observers=new WeakMap();let table={data:undefined,isLoading:true,isFetching:true,isError:false,refreshDisabled:false,state:{query:{version:1,filters:[],sort:[]},setQuery(){}}};
 function slot(init){const index=cursor++;if(!scope[index])scope[index]=init();return scope[index];}
 const hooks={...React,useState(initial){const s=slot(()=>({value:typeof initial==='function'?initial():initial}));s.set??=(v)=>{s.value=typeof v==='function'?v(s.value):v;};return[s.value,s.set];},useReducer(reducer,arg,init){const [value,set]=hooks.useState(()=>init?init(arg):arg);return[value,event=>set(v=>reducer(v,event))];},useRef(initial){return slot(()=>({current:initial}));},useMemo(fn,deps){const s=slot(()=>({}));if(!s.deps||deps.some((v,i)=>v!==s.deps[i])){s.value=fn();s.deps=deps;}return s.value;},useCallback(fn,deps){return hooks.useMemo(()=>fn,deps);},useEffect(fn,deps){const s=slot(()=>({}));if(!s.deps||deps.some((v,i)=>v!==s.deps[i])){effects.push(()=>{s.cleanup?.();s.cleanup=fn();});s.deps=deps;}}};
 const auth=()=>({mode:'local',principal:{mechanism:'session',access_model:'rbac_v1'},privateEpoch:epoch,privateBlocked:blocked,can:p=>p==='equipment_passports.history.read'?historyAllowed:true,capturePrivate:()=>({current:()=>!blocked})});
 const parent=new URL('../src/index.ts',import.meta.url).pathname;
 const {EquipmentPassportPanel}=loadDependency('@/components/equipment/EquipmentPassportPanel',parent,{react:hooks,'@/auth/AuthProvider':{useAuth:auth},'@tanstack/react-query':{useQueryClient:()=>({cancelQueries(){},removeQueries(){}}),useQuery:options=>({data:options.queryKey[0]==='equipment-passport'?{slots:[],revision:'1'}:{id:'7'},isLoading:false,isError:false})},'react-router-dom':{useSearchParams:()=>[route],useLocation:()=>({pathname:'/wells/7',search:'?'+route}),useNavigate:()=>()=>{}},'@/hooks/useUA':{useUAView:(feature,ready)=>views.push([feature,ready])},'@/hooks/useServerTable':{useServerTable:()=>table}});
 function render(name,fn){scope=scopes.get(name)??[];scopes.set(name,scope);cursor=0;const result=fn();while(effects.length)effects.shift()();return result;}
 function nodes(tree){const out=[];React.Children.forEach(tree,node=>{if(React.isValidElement(node)){out.push(node);out.push(...nodes(node.props.children));}});return out;}
 const panel=(visible=true)=>render('panel',()=>EquipmentPassportPanel({wellId:'7',visible}));
 function cycle(visible=true){const tree=panel(visible),historyNode=nodes(tree).find(n=>n.type?.name==='EquipmentPassportHistory');if(historyNode){const callback=historyNode.props.onReadyChange;if(callback&&!observers.has(callback))observers.set(callback,ready=>{notifications.push(ready);callback(ready);});render('history',()=>historyNode.type({...historyNode.props,onReadyChange:callback?observers.get(callback):undefined}));}panel(visible);return views.at(-1)[1];}
 return {cycle,panel,views,notifications,setTable:value=>{table={...table,...value};},setEpoch:value=>{epoch=value;},block:()=>{blocked=true;},denyHistory:()=>{historyAllowed=false;}};
}
test('FE-INT-01 restored history waits for its own successful payload, including empty, rather than current passport',()=>{
 const h=harness();assert.equal(h.cycle(),false,'loading history cannot count current passport');h.setTable({isLoading:false,isFetching:false,isError:true});assert.equal(h.cycle(),false,'history503 cannot count current passport');h.setTable({data:{items:[],next_cursor:null},isError:false});assert.equal(h.cycle(),true,'honest empty history is loaded content');h.cycle();h.setTable({isFetching:true});assert.equal(h.cycle(),true);assert.deepEqual(h.notifications,[false,true],'rerender/background read does not repeat readiness transition');assert.equal(h.cycle(false),false,'hidden equipment tab cannot count');assert.equal(h.cycle(),true);h.setTable({isError:true});assert.equal(h.cycle(),false,'failed refetch invalidates readiness');
});
test('FE-INT-01 history readiness cannot cross private epochs or denied/private boundaries',()=>{
 const h=harness();h.setTable({data:{items:[],next_cursor:null},isLoading:false,isFetching:false});assert.equal(h.cycle(),true);h.setEpoch(2);h.panel();assert.equal(h.views.at(-1)[1],false,'new epoch cannot reuse prior history readiness');h.setTable({data:undefined,isLoading:true});assert.equal(h.cycle(),false);h.block();assert.equal(h.cycle(),false);
 const denied=harness();denied.cycle();denied.denyHistory();denied.setTable({data:{items:[],next_cursor:null},isLoading:false,isFetching:false});assert.equal(denied.cycle(),false);
});
test('FE-INT-01 current passport keeps its successful-content gate',()=>{const h=harness(false);assert.equal(h.cycle(),true);assert.equal(h.cycle(false),false);h.block();assert.equal(h.cycle(),false);});
