import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/hooks/useTableExport.ts',import.meta.url).pathname;
function harness(){
 let index=0,slots=[],pending=[],alive=true,epoch=1;const encodes=[],downloads=[],requests=[];
 const hooks={useState(initial){const n=index++;if(!(n in slots))slots[n]=typeof initial==='function'?initial():initial;return[slots[n],next=>slots[n]=typeof next==='function'?next(slots[n]):next];},useRef(initial){const n=index++;return slots[n]??(slots[n]={current:initial});},useMemo(fn,deps){const n=index++;if(!slots[n]||deps.some((d,i)=>d!==slots[n].deps[i]))slots[n]={value:fn(),deps};return slots[n].value;},useEffect(fn,deps){const n=index++;if(!slots[n]||deps.some((d,i)=>d!==slots[n].deps[i])){pending.push(()=>{slots[n]?.cleanup?.();slots[n]={deps,cleanup:fn()};});}}};
 const real=loadDependency('@/lib/tableExport',parent,{});
 const {useTableExport}=loadDependency('@/hooks/useTableExport',parent,{react:hooks,'@/auth/AuthProvider':{useAuth:()=>({privateEpoch:epoch,privateBlocked:false,capturePrivate:()=>({current:()=>alive})})},'../lib/tableExport':{...real,createTableExportController:options=>real.createTableExportController({...options,server:(report,request,signal)=>new Promise((resolve,reject)=>requests.push({report,request,signal,resolve,reject})),download:(...args)=>downloads.push(args),encode:document=>new Promise((resolve,reject)=>encodes.push({document,resolve,reject}))})},'../api/client':{toApiError:error=>({code:error.code,message:error.message})}});
 let input={spec:{reportKey:'ngdu',view:'default',schemaVersion:1,enabled:true,columns:[{key:'id',read:r=>r.id},{key:'name',read:r=>r.name}],source:{kind:'local',complete:true,rows:[{id:0,name:'НГДУ'}]}},schema:{fields:[],defaultSort:[],rowId:r=>String(r.id)},query:{version:1,filters:[],sort:[]},scopeKey:'well1'};
 const render=(flush=true)=>{index=0;const result=useTableExport(input);if(flush){const effects=pending;pending=[];effects.forEach(fn=>fn());}return result;};
 return {render,encodes,downloads,requests,changeWithoutEffects:next=>{input={...input,...next};return render(false);},change:next=>{input={...input,...next};return render();},invalidate:()=>{alive=false;epoch++;render();},dispose:()=>slots.forEach(s=>s?.cleanup?.())};
}
test('real export hook suppresses duplicate clicks and allows explicit retry after encoder failure',async()=>{
 const h=harness();let hook=h.render();const first=hook.start('csv');const duplicate=hook.start('xlsx');assert.equal(h.encodes.length,1);await duplicate;
 h.encodes[0].reject(new Error('Controlled encoding failure'));await first;hook=h.render();assert.match(hook.error,/Controlled/);assert.equal(hook.busy,false);
 const retry=hook.start('xlsx');assert.equal(h.encodes.length,2);h.encodes[1].resolve(new Blob(['file']));await retry;assert.equal(h.downloads.length,1);assert.match(h.downloads[0][1],/^НГДУ_/);h.dispose();
});
test('real export hook cancels on parent/view, private epoch, explicit cancel and unmount',async()=>{
 for(const boundary of ['parent','private','cancel','unmount']){
  const h=harness();const hook=h.render(),run=hook.start('csv');
  if(boundary==='parent')h.change({scopeKey:'well2'});if(boundary==='private')h.invalidate();if(boundary==='cancel')hook.cancel();if(boundary==='unmount')h.dispose();
  h.encodes[0].resolve(new Blob(['late']));await run;assert.equal(h.downloads.length,0,boundary);h.dispose();
 }
});

test('displayed graph revision replacement aborts the server signal and fences an ignored late response',async()=>{
 const h=harness(),spec={reportKey:'people',view:'default',schemaVersion:1,enabled:true,columns:[{key:'name',read:r=>r.name}],source:{kind:'server',context:{},graphRevision:'1'}};
 h.change({spec});const run=h.render().start('csv');assert.equal(h.requests.length,1);
 h.change({spec:{...spec,source:{...spec.source,graphRevision:'2'}}});assert.equal(h.requests[0].signal.aborted,true);
 h.requests[0].resolve({blob:new Blob(['old graph']),filename:'old.csv'});await run;assert.equal(h.downloads.length,0);h.dispose();
});
test('clean-history filter changes abort export and suppress its late download',async()=>{
 const h=harness(),run=h.render().start('csv');
 h.change({query:{version:1,filters:[{field:'name',op:'contains',value:'different'}],sort:[]}});
 h.encodes[0].resolve(new Blob(['late filtered selection']));await run;assert.equal(h.downloads.length,0);h.dispose();
});

test('a changed selection fences download immediately before passive cancellation effects run',async()=>{
 const h=harness(),run=h.render().start('csv');
 h.changeWithoutEffects({query:{version:1,filters:[],sort:[{field:'name',direction:'desc'}]}});
 h.encodes[0].resolve(new Blob(['late render']));await run;assert.equal(h.downloads.length,0);h.dispose();
});
