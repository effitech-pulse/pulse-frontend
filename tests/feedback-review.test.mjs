import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/index.ts',import.meta.url).pathname;
test('normal, zero, watch and alert use truthful shared result labels and reason text',()=>{
 const {overviewResultLabel,overviewResultColor,overviewReason,ruleFindingsCaption}=loadDependency('@/lib/overviewPresentation',parent,{});
 const row={status:'scored',tier:null,risk:0,rule_findings:[],windows_fired:0,windows_total:10};
 assert.equal(ruleFindingsCaption(row),null);assert.equal(ruleFindingsCaption({...row,data_ok:true,rule_findings:['Деградация изоляции']}),'Сработавшие правила');
 assert.equal(overviewResultLabel(row),'Рассчитано');assert.equal(overviewResultColor(row),undefined);
 assert.equal(overviewResultLabel({...row,tier:'watch'}),'Наблюдение');assert.equal(overviewResultColor({...row,tier:'watch'}),'gold');
 assert.equal(overviewResultLabel({...row,tier:'alert'}),'Тревога');assert.equal(overviewResultColor({...row,tier:'alert'}),'red');
 assert.equal(overviewReason({...row,rule_findings:['Потеря связи','Застывшие данные']}),'Потеря связи · Застывшие данные');
});
test('history denial invalidates concurrent old replies, and reset never revives pre-denial requests',async()=>{
 const {RunHistoryAccess}=loadDependency('@/lib/runHistoryAccess',parent,{});let denials=0,resolveSnapshot;
 const guard=new RunHistoryAccess(()=>({current:()=>true}),()=>denials++),signal=new AbortController().signal;
 const old=guard.read(()=>new Promise(resolve=>{resolveSnapshot=resolve;}),signal);
 await assert.rejects(guard.read(async()=>{throw {isAxiosError:true,response:{status:403}};},signal));
 assert.equal(guard.blocked,true);assert.equal(denials,1);
 guard.reset();resolveSnapshot({secret:'old'});await assert.rejects(old,{name:'AbortError'});
 assert.equal(await guard.read(async()=>42,signal),42);
});
test('real Ant shell explicitly opts into horizontal sidebar layout',async()=>{
 const React=await import('react'),{renderToStaticMarkup}=await import('react-dom/server'),{MemoryRouter}=await import('react-router-dom');
 const {AppLayout}=loadDependency('@/components/layout/AppLayout',parent,{'@/theme/ThemeProvider':{useTheme:()=>({dark:false,toggle(){}})},'@/components/layout/WorkspaceMenu':{WorkspaceProfile:()=>null}});
 const html=renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(AppLayout)));
 assert.match(html,/ant-layout-has-sider/);
});
test('actual query cache removes successful history and inflight snapshot on403 without late restoration',async()=>{
 const {QueryClient}=await import('@tanstack/react-query');const {RunHistoryAccess}=loadDependency('@/lib/runHistoryAccess',parent,{});
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}}),list=['calculation-runs',7],snapshot=['calculation-run-snapshot',7,3,'saved'];let resolveSnapshot;
 const options={predicate:q=>['calculation-runs','calculation-run-snapshot'].includes(q.queryKey[0])&&q.queryKey[1]===7};
 const guard=new RunHistoryAccess(()=>({current:()=>true}),()=>{void client.cancelQueries(options);client.removeQueries(options);});
 await client.fetchQuery({queryKey:list,queryFn:({signal})=>guard.read(async()=>({runs:[{id:3}]}),signal)});
 assert.equal(client.getQueryData(list).runs[0].id,3);
 const old=client.fetchQuery({queryKey:snapshot,queryFn:({signal})=>guard.read(()=>new Promise(resolve=>{resolveSnapshot=resolve;}),signal)}).catch(error=>error);
 await client.fetchQuery({queryKey:list,queryFn:({signal})=>guard.read(async()=>{throw {isAxiosError:true,response:{status:403}};},signal)}).catch(()=>{});
 assert.equal(guard.blocked,true);
 assert.equal(client.getQueryData(list),undefined);assert.equal(client.getQueryData(snapshot),undefined);
 resolveSnapshot({secret:'late'});await old;await Promise.resolve();assert.equal(client.getQueryData(snapshot),undefined);client.clear();
});
