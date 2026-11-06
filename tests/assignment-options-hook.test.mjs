import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import * as rq from '@tanstack/react-query';
import {loadDependency} from './load-dependency.mjs';
const parent=fileURLToPath(import.meta.url);
const first={items:[{id:'1',name:'Первая'}],next_cursor:'next5',graph_revision:'7',total_visible:8};
function harness(){
 let pointer=0,effects=[],nextTimer=0;const timers=new Map(),state=[],configs=[],canceled=[],removed=[],resets=[];let fetches=0;const responses=[];const auth={allowed:true,epoch:9,blocked:false};
 let result={data:{pages:[first],pageParams:[{}]},isPending:false,isFetching:false,isFetchingNextPage:false,isError:false,isFetchNextPageError:false,hasNextPage:true,error:null};
 const client={cancelQueries:async options=>{canceled.push(options);},removeQueries:options=>removed.push(options),resetQueries:async options=>{resets.push(options);result={...result,isError:false,error:null,data:{pages:[first],pageParams:[{}]}};},getQueryState:()=>({status:'success'})};
 const react={useState(initial){const index=pointer++;if(!(index in state))state[index]=initial;return [state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef(initial){const index=pointer++;if(!(index in state))state[index]={current:initial};return state[index];},useMemo(fn,deps){const index=pointer++;if(!state[index]||deps.some((value,i)=>value!==state[index].deps[i]))state[index]={value:fn(),deps};return state[index].value;},useEffect(fn,deps){const index=pointer++;const old=state[index];if(!old||deps.some((value,i)=>value!==old.deps[i]))effects.push(()=>{old?.cleanup?.();state[index]={deps,cleanup:fn()};});}};
 const boundaries={react,'@tanstack/react-query':{...rq,useQueryClient:()=>client,useInfiniteQuery:config=>{configs.push(config);return {...result,fetchNextPage:async()=>{fetches++;return responses.shift()??{isError:false};},refetch:async()=>({isError:false})};}},'@/auth/AuthProvider':{useAuth:()=>({privateEpoch:auth.epoch,privateBlocked:auth.blocked,can:()=>auth.allowed,capturePrivate:()=>{const epoch=auth.epoch;return {current:()=>epoch===auth.epoch&&auth.allowed};}})},'@/api/access':{managementApi:{roles:async()=>first,groups:async()=>first}}};
 const {useAssignmentOptions}=loadDependency('@/hooks/useAssignmentOptions',parent,boundaries);
 return {auth,configs,canceled,removed,resets,fetches:()=>fetches,respond:value=>responses.push(value),setResult:value=>{result={...result,...value};},timers:()=>timers.size,flushTimers(){const callbacks=[...timers.values()];timers.clear();callbacks.forEach(fn=>fn());},render(disabled=false,kind='roles'){
  pointer=0;effects=[];const hook=useAssignmentOptions(kind,disabled);const realSet=globalThis.setTimeout,realClear=globalThis.clearTimeout;globalThis.setTimeout=fn=>{const id=++nextTimer;timers.set(id,fn);return id;};globalThis.clearTimeout=id=>timers.delete(id);try{effects.forEach(fn=>fn());}finally{globalThis.setTimeout=realSet;globalThis.clearTimeout=realClear;}return hook;
 }};
}
test('input changes immediately cancel previous identity, hide old results and debounce only the latest search',()=>{
 const h=harness();let page=h.render();page.setSearch('A');page=h.render();assert.equal(page.search,'A');assert.deepEqual(page.items,[]);assert.equal(h.configs.at(-1).enabled,false);page.setSearch('B');page=h.render();assert.equal(h.timers(),1);h.flushTimers();page=h.render();assert.equal(h.configs.at(-1).queryKey[5],'B');assert.equal(h.configs.at(-1).enabled,true);assert.ok(h.canceled.length>=2);assert.equal(page.search,'B');
});
test('IME suppresses intermediate search until composition ends',()=>{
 const h=harness();let page=h.render();page.compose(true);page=h.render();page.setSearch('скважина');page=h.render();h.flushTimers();page=h.render();assert.equal(h.configs.at(-1).enabled,false);assert.equal(h.configs.at(-1).queryKey[5],'');page.compose(false);page=h.render();h.flushTimers();page=h.render();assert.equal(h.configs.at(-1).queryKey[5],'скважина');assert.equal(h.configs.at(-1).enabled,true);
});
test('synchronous scroll intents share one request and failed next page requires explicit retry',async()=>{
 const h=harness();let resolve;h.respond(new Promise(ok=>{resolve=ok;}));let page=h.render();page.loadMore();page.loadMore();page.loadMore();assert.equal(h.fetches(),1);resolve({isError:true});await new Promise(setImmediate);page.loadMore();assert.equal(h.fetches(),1);h.setResult({isError:true,isFetchNextPageError:true,error:Object.assign(new Error('failure'),{status:500})});page=h.render();h.respond({isError:false});assert.equal(await page.retry(),true);assert.equal(h.fetches(),2);
});
test('403 clears options and latches reads, while 409 offers an explicit first-page reset',async()=>{
 const h=harness();h.setResult({isError:true,error:Object.assign(new Error('denied'),{status:403})});let page=h.render();assert.deepEqual(page.items,[]);assert.equal(page.forbidden,true);page=h.render();assert.equal(h.configs.at(-1).enabled,false);page.loadMore();assert.equal(await page.retry(),false);assert.equal(h.fetches(),0);assert.equal(h.removed.length,1);
 const revision=harness();revision.setResult({isError:true,error:Object.assign(new Error('changed'),{status:409})});page=revision.render();assert.deepEqual(page.items,[]);page.loadMore();assert.equal(revision.fetches(),0);assert.equal(await page.retry(),true);assert.equal(revision.resets.length,1);assert.equal(revision.fetches(),0);
});
test('disabled, private block and direct read revocation immediately hide cached pages and prevent retry',async()=>{
 for(const cause of ['disabled','blocked','revoked']){const h=harness();h.render();if(cause==='blocked')h.auth.blocked=true;if(cause==='revoked')h.auth.allowed=false;const page=h.render(cause==='disabled');assert.deepEqual(page.items,[]);assert.equal(h.configs.at(-1).enabled,false);page.loadMore();assert.equal(await page.retry(),false);assert.equal(h.fetches(),0);assert.ok(h.canceled.length>0);}
});
