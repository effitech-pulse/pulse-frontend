import test from 'node:test';
import assert from 'node:assert/strict';
const load=()=>Promise.all([import('../src/lib/analyticsRuntime.ts'),import('../src/lib/analyticsSubmission.ts'),import('../src/lib/analyticsDefinition.ts')]);
const target={kind:'field',id:'well.id'};
const filter={op:'eq',values:['9223372036854775807']};
const widget=(can_filter=true,can_sort=true)=>({id:'widget',title:'Well',kind:'table',query:{dataset_id:'wells',mode:'rows',columns:['well.id'],group_by:[],metrics:[],where:[{target,filter}],having:[]},interactions:[{target,can_filter,can_sort,default_filter:filter}],default_sort:[{target,direction:'asc'}]});
const definition=()=>({schema_version:1,title:'Board',description:'',timezone:'Europe/Moscow',cohort_run:{kind:'latest'},widgets:[widget()],layouts:{lg:[],md:[],sm:[]}});
const board=(token='opaque-old',revision='1')=>({board:{id:'board',revision,namespace:'account',definition:definition(),created_at:'',updated_at:''},execution_context:{token,definition_revision:revision,scope_revision:'scope',cohort_run_id:null,cohort_as_of:null,evaluated_at:'',expires_at:''}});

test('runtimeDefaultsAreReplacedOnlyWhenAllowed',async()=>{
 const [{resolveRuntime}]=await load();
 for(const cf of [false,true])for(const cs of [false,true]){
  const w=widget(cf,cs);const before=structuredClone(w);
  if(!cs){assert.throws(()=>resolveRuntime(w,{filters:[{target,filter:null}],sorts:[{target,direction:'desc'}]}),/invalid_sort/);}
  const r=resolveRuntime(w,{filters:[{target,filter:null}],sorts:[]});
  assert.deepEqual(r.where,before.query.where);assert.deepEqual(r.filters,cf?[]:[{target,filter}]);assert.deepEqual(r.sorts,[]);assert.deepEqual(w,before);
 }
 assert.throws(()=>resolveRuntime(widget(),{filters:[],sorts:[{target:{kind:'field',id:'hidden'},direction:'asc'}]}),/invalid_sort/);
 assert.deepEqual(resolveRuntime(widget(),{filters:[]}).sorts,widget().default_sort);
});
test('saveReplayKeepsRequestIdAndConflictKeepsDraft',async()=>{
 const [,{StableAnalyticsSubmission},{AnalyticsMemory}]=await load();const s=new StableAnalyticsSubmission();const payload={expected_revision:'9223372036854775807',definition:definition()};
 const a=s.prepare('update:board',payload);payload.definition.title='changed';assert.equal(a.definition.title,'Board');
 assert.deepEqual(s.prepare('update:board',{...payload,definition:definition()}),a);assert.throws(()=>s.prepare('update:board',payload),/new_operation_required/);
 let calls=0,release;const send=()=>{calls++;return new Promise((_,reject)=>{release=reject;});};const p=s.submit('update:board',{...payload,definition:definition()},send);const p2=s.submit('update:board',{...payload,definition:definition()},send);assert.equal(calls,1);release(new Error('lost response'));await assert.rejects(p);await assert.rejects(p2);
 let replay;await s.submit('update:board',{...payload,definition:definition()},async r=>{replay=r;});assert.deepEqual(replay,a);
 const m=new AnalyticsMemory();m.acceptBoard(board());m.setDraft({...definition(),title:'unsaved'});m.handleError(409,'revision_conflict');assert.equal(m.snapshot.draft.title,'unsaved');assert.equal(m.snapshot.board.revision,'1');assert.equal(s.prepare('update:board',{...payload,definition:definition()}).request_id,a.request_id);
});
test('lateScopeResponseCannotRepopulateCache',async()=>{
 const [{analyticsKey},,{AnalyticsMemory}]=await load();const m=new AnalyticsMemory();m.acceptBoard(board());m.setDraft(definition());const ticket=m.capture();m.handleError(403,'scope_changed');assert.equal(ticket.current(),false);assert.equal(ticket.signal.aborted,true);assert.equal(m.acceptBoard(board(),ticket),false);assert.equal(m.snapshot.draft,undefined);assert.equal(m.snapshot.board,undefined);
 const key=analyticsKey({epoch:3,namespace:'account',scope_revision:'scope',catalog_revision:'cat'},'widget',{board_id:'b',revision:'9007199254740993',context:'opaque',runtime:{filters:[]},page:{size:50}});assert.ok(JSON.stringify(key).includes('9007199254740993'));assert.ok(JSON.stringify(key).includes('opaque'));
 const late=m.capture();m.invalidate('board');assert.equal(late.current(),false);
});
test('analyticsValuesPreserveZeroFalseNullAndUnsafeIDs',async()=>{
 const [,,{parseAnalyticsJSON,newAnalyticsDashboard}]=await load();assert.deepEqual(parseAnalyticsJSON('{"rows":[[0,false,null,"9223372036854775807","abcdef012345"]]}').rows[0],[0,false,null,'9223372036854775807','abcdef012345']);assert.equal(parseAnalyticsJSON('{"id":9223372036854775807}').id,'9223372036854775807');assert.deepEqual(parseAnalyticsJSON('{"values":["-900","0"]}').values,['-900','0']);const d=newAnalyticsDashboard();assert.equal(d.timezone,'Europe/Moscow');assert.equal(d.widgets.length,0);assert.deepEqual(d.cohort_run,{kind:'latest'});
});
test('expiredContextReloadsAllWidgetsWithoutLosingDraft',async()=>{
 const [,,{AnalyticsMemory}]=await load();const m=new AnalyticsMemory();m.acceptBoard(board());m.setDraft({...definition(),title:'unsaved'});const old=m.capture('widgets');m.handleError(409,'context_expired');assert.equal(old.signal.aborted,true);assert.equal(m.snapshot.draft.title,'unsaved');assert.equal(m.snapshot.results.size,0);let queried=[];
 await m.refresh(async()=>board('opaque-new'),async(b,w,signal)=>{assert.equal(signal.aborted,false);queried.push([b.execution_context.token,w.id]);return {rows:[[0]]};});assert.deepEqual(queried,[['opaque-new','widget']]);assert.equal(m.snapshot.draft.title,'unsaved');assert.equal(m.snapshot.context.token,'opaque-new');
 await assert.rejects(m.refresh(async()=>board('opaque-next','2'),async()=>{throw Error('must not query');}),/revision_conflict/);assert.equal(m.snapshot.draft.title,'unsaved');assert.equal(m.snapshot.board.revision,'1');
});
test('widget queue enforces four active requests and aborts queued work',async()=>{
 const [{AnalyticsRequestQueue}]=await load();const q=new AnalyticsRequestQueue();let running=0,max=0;const release=[];const controller=new AbortController();const jobs=Array.from({length:8},()=>q.run(async()=>{running++;max=Math.max(max,running);await new Promise(r=>release.push(r));running--;return 1;},controller.signal));await new Promise(r=>setImmediate(r));assert.equal(max,4);controller.abort();release.splice(0).forEach(r=>r());const results=await Promise.allSettled(jobs);assert.ok(results.every(r=>r.status==='rejected'));assert.equal(max,4);
});
test('all private denial paths wipe every memory compartment; widget errors stay local',async()=>{
 const [,,{AnalyticsMemory}]=await load();for(const [status,code]of [[401,'unauthorized'],[403,'forbidden'],[404,'not_found']]){const m=new AnalyticsMemory();m.acceptBoard(board());m.setDraft(definition());m.setRuntime('widget',{filters:[]});m.handleError(status,code);assert.equal(m.snapshot.draft,undefined);assert.equal(m.snapshot.runtime.size,0);assert.equal(m.snapshot.options.size,0);assert.equal(m.snapshot.results.size,0);}
 const m=new AnalyticsMemory();m.acceptBoard(board());m.setDraft(definition());m.handleError(422,'incomplete_source');assert.ok(m.snapshot.draft);m.handleError(409,'catalog_changed');assert.ok(m.snapshot.draft);assert.equal(m.snapshot.problem,'catalog_changed');
});

test('context refresh and mounted widgets share one global four-request budget',async()=>{
 const [{AnalyticsRequestQueue},,{AnalyticsMemory}]=await load();const queue=new AnalyticsRequestQueue();const a=new AnalyticsMemory(queue),b=new AnalyticsMemory(queue);let active=0,max=0;const releases=[];
 const query=async()=>{active++;max=Math.max(max,active);await new Promise(r=>releases.push(r));active--;return {rows:[]};};
 const response=board();response.board.definition.widgets=Array.from({length:4},(_,i)=>({...widget(),id:String(i)}));
 const first=a.refresh(async()=>response,query);const second=b.refresh(async()=>response,query);await new Promise(r=>setImmediate(r));assert.equal(max,4);releases.splice(0).forEach(r=>r());await new Promise(r=>setImmediate(r));releases.splice(0).forEach(r=>r());await Promise.all([first,second]);assert.equal(max,4);
});

// Exercise the actual hooks with real React/TanStack observers. HTTP/auth are the only boundaries.
async function hookFixture(apiOverrides={}){
 const {readFileSync}=await import('node:fs');const {createRequire,Module}=await import('node:module');const {fileURLToPath}=await import('node:url');const path=await import('node:path');const require=createRequire(import.meta.url);
 const ts=require('typescript');const React=require('react');const {renderToStaticMarkup}=require('react-dom/server');const {QueryClient,QueryClientProvider}=require('@tanstack/react-query');
 const epoch={value:0};const auth={mode:'local',principal:{role:'admin'},canOperate:true,privateBlocked:false,privateEpoch:0,capturePrivate:()=>{const v=epoch.value;return {value:v,current:()=>epoch.value===v};},refreshSession:async()=>{}};
 const cap={enabled:true,namespace:'account',scope_revision:'scope',can_read:true,can_create:true,can_edit:true,can_delete:true,can_query:true,can_preview:true};
 const api={capabilities:async()=>cap,catalog:async()=>({catalog_revision:'catalog',datasets:[],limits:{}}),read:async()=>board(),queryWidget:async()=>({rows:[[0]]}),...apiOverrides};
 const effects=[];
 const boundaries={'react':{...React,useEffect:effect=>{effects.push(effect);}},'@/auth/AuthProvider':{useAuth:()=>auth},'@/api/analyticsBoards':{analyticsBoardsApi:api},'@/lib/analyticsDefinition':await import('../src/lib/analyticsDefinition.ts'),'@/lib/analyticsRuntime':await import('../src/lib/analyticsRuntime.ts'),'@/lib/analyticsSubmission':await import('../src/lib/analyticsSubmission.ts')};
 const filename=fileURLToPath(new URL('../src/hooks/useAnalyticsBoards.ts',import.meta.url));const mod=new Module(filename);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));mod.require=id=>Object.hasOwn(boundaries,id)?boundaries[id]:require(id);mod._compile(ts.transpileModule(readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
 function render(hook,...args){let result;function Harness(){result=mod.exports[hook](...args);return null;}renderToStaticMarkup(React.createElement(QueryClientProvider,{client},React.createElement(Harness)));return result;}
 await render('useAnalyticsCapabilities').refetch();await render('useAnalyticsCatalog').refetch();await render('useAnalyticsBoard','board').refetch();
 return {render,client,api,auth,epoch,effects};
}
test('actual hook observers suppress a late mutation callback after private denial',async()=>{
 let release;const axios=(await import('axios')).default;
 const f=await hookFixture({create:()=>new Promise(resolve=>{release=resolve;}),options:async()=>{throw new axios.AxiosError('forbidden',undefined,undefined,undefined,{status:403,data:{code:'scope_changed'}});}});
 const b=f.render('useAnalyticsBoard','board');b.setDraft({...definition(),title:'unsaved'});let callbacks=0;
 const m=f.render('useAnalyticsBoardMutation',()=>callbacks++);const pending=m.mutateAsync({kind:'create',definition:definition()});await new Promise(r=>setImmediate(r));assert.equal(typeof release,'function');
 await f.render('useAnalyticsOptions',{kind:'field',dataset_id:'wells',field_id:'well.id'}).refetch();
 release({board_id:'new',revision:'1',deleted:false});await assert.rejects(pending,/Stale analytics/);assert.equal(callbacks,0);assert.equal(f.render('useAnalyticsBoard','board').state.draft,undefined);assert.equal(f.client.getQueryCache().findAll({predicate:q=>q.queryKey[5]==='widget'}).length,0);f.client.clear();
});
test('actual hook context expiry waits for explicit refresh and queries every widget with new opaque token',async()=>{
 const axios=(await import('axios')).default;let reads=0,queries=0;const tokens=[];
 const f=await hookFixture({read:async()=>board(++reads===1?'old':'fresh'),queryWidget:async(_id,_wid,request)=>{queries++;tokens.push(request.context_token);if(request.context_token==='old')throw new axios.AxiosError('expired',undefined,undefined,undefined,{status:409,data:{code:'context_expired'}});return {rows:[[false,null,0]]};}});
 const b=f.render('useAnalyticsBoard','board');b.setDraft({...definition(),title:'unsaved'});
 const current=f.render('useAnalyticsBoard','board');await f.render('useAnalyticsWidgetQuery',current.data,'widget').refetch();assert.equal(queries,1);assert.equal(reads,1);assert.equal(f.render('useAnalyticsBoard','board').state.draft.title,'unsaved');
 await f.render('useAnalyticsBoard','board').refresh();assert.equal(reads,2);assert.equal(queries,2);assert.deepEqual(tokens,['old','fresh']);assert.equal(f.render('useAnalyticsBoard','board').data.execution_context.token,'fresh');assert.equal(f.render('useAnalyticsBoard','board').state.draft.title,'unsaved');const reloaded=await f.render('useAnalyticsBoard','board').reloadSaved();assert.equal(reloaded.board.definition.title,'Board');assert.equal(f.render('useAnalyticsBoard','board').state.draft.title,'Board');f.client.clear();
});

test('successful scoped response with a different server fingerprint cannot populate private state',async()=>{
 const f=await hookFixture({read:async()=>{const response=board();response.execution_context.scope_revision='changed-on-server';return response;}});
 const b=f.render('useAnalyticsBoard','board');assert.equal(b.data,undefined);assert.equal(b.state.board,undefined);assert.equal(b.state.draft,undefined);f.client.clear();
});
test('API client uses exact wire envelopes, opaque IDs/tokens and AbortSignal for all endpoints',async()=>{
 const {readFileSync}=await import('node:fs');const {createRequire,Module}=await import('node:module');const {fileURLToPath}=await import('node:url');const path=await import('node:path');const require=createRequire(import.meta.url);const ts=require('typescript');const calls=[];
 const client=Object.fromEntries(['get','post','put','delete'].map(method=>[method,async(...args)=>{calls.push([method,...args]);return {data:{ok:true}};}]));
 const filename=fileURLToPath(new URL('../src/api/analyticsBoards.ts',import.meta.url));const mod=new Module(filename);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));const boundaries={'./client':{apiClient:client},'../lib/analyticsDefinition.ts':await import('../src/lib/analyticsDefinition.ts')};mod.require=id=>Object.hasOwn(boundaries,id)?boundaries[id]:require(id);mod._compile(ts.transpileModule(readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
 const api=mod.exports.analyticsBoardsApi;const signal=new AbortController().signal;const create={request_id:'request',definition:definition()},update={...create,expected_revision:'9223372036854775807'},remove={request_id:'request',expected_revision:'9223372036854775807'},query={definition_revision:'9223372036854775807',context_token:'opaque.signed',runtime:{filters:[{target,filter:{op:'eq',values:[false,0,null]}}]},page:{size:50,cursor:'opaque.cursor'}};
 await api.capabilities(signal);await api.catalog(signal);await api.options({kind:'field',dataset_id:'wells',field_id:'well.ngdu_id',values:['-900','0']},signal);await api.list({cursor:'signed',limit:20},signal);await api.read('uuid',signal);await api.create(create,signal);await api.update('uuid',update,signal);await api.remove('uuid',remove,signal);await api.preview({widget:widget(),timezone:'Europe/Moscow',cohort_run:{kind:'latest'}},signal);await api.queryWidget('uuid','wid',query,signal);
 assert.equal(calls.length,10);for(const c of calls)assert.equal(c.at(-1).signal,signal);assert.equal(calls[2][1],'/api/v1/analytics/catalog/options');assert.deepEqual(calls[2][2],{kind:'field',dataset_id:'wells',field_id:'well.ngdu_id',values:['-900','0']});assert.deepEqual(calls[7][2].data,remove);assert.deepEqual(calls[9][2],query);assert.deepEqual(calls[5][2],create);assert.equal(calls[0][2].transformResponse[0]('{"x":9223372036854775807}').x,'9223372036854775807');
});

test('StrictMode transient cancellation never dispatches abandoned queued HTTP work',async()=>{
 const [{AnalyticsRequestQueue}]=await load();const queue=new AnalyticsRequestQueue();const abandoned=new AbortController();let calls=0;
 const first=queue.run(async()=>{calls++;return 'abandoned';},abandoned.signal);abandoned.abort();
 await assert.rejects(first,{name:'AbortError'});assert.equal(calls,0);
 const values=await Promise.all(Array.from({length:5},(_,i)=>queue.run(async()=>{calls++;return i;},new AbortController().signal)));
 assert.deepEqual(values,[0,1,2,3,4]);assert.equal(calls,5);
});


test('StrictMode temporary zero retains board but final detach blocks late private response',async()=>{
 const f=await hookFixture();const setup=f.effects[0];const cleanup=setup();
 const editor=f.render('useAnalyticsBoard','board');editor.setDraft({...definition(),title:'preserved'});
 cleanup();const finalCleanup=setup();await Promise.resolve();
 assert.equal(f.render('useAnalyticsBoard','board').state.draft.title,'preserved');
 let release;f.api.read=()=>new Promise(resolve=>{release=resolve;});
 const pending=f.render('useAnalyticsBoard','board').refetch();await new Promise(r=>setImmediate(r));
 finalCleanup();release(board('too-late'));await pending;
 assert.equal(f.render('useAnalyticsBoard','board').state.draft,undefined);f.client.clear();
});
