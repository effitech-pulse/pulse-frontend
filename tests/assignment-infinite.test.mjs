import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {fileURLToPath} from 'node:url';
import * as antd from 'antd';
import {loadDependency} from './load-dependency.mjs';
const parent=fileURLToPath(import.meta.url);
const first={items:Array.from({length:5},(_,i)=>({id:String(i+1),name:`Роль ${i+1}`})),next_cursor:'cursor5',graph_revision:'7',total_visible:18};
function selector(){
 const queries=[],requests=[],selects=[],changes=[];
 const boundaries={antd:{...antd,Select:React.forwardRef((props,_ref)=>{selects.push(props);return React.createElement('div');})},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,privateEpoch:9,privateBlocked:false,capturePrivate:()=>({current:()=>true})})},'@tanstack/react-query':{useQuery:config=>{queries.push(config);return {data:first,isPending:false,isError:false,isFetching:false};},useInfiniteQuery:config=>{queries.push(config);return {data:{pages:[first],pageParams:[{}]},isSuccess:true,isPending:false,isError:false,isFetching:false,hasNextPage:true,isFetchingNextPage:false,fetchNextPage:async()=>({isError:false}),refetch:async()=>({isError:false})};},useQueryClient:()=>({cancelQueries:async()=>{},removeQueries(){},resetQueries:async()=>{}})},'@/api/access':{managementApi:{roles:async(query,signal)=>{requests.push({query,signal});return first;},groups:async()=>first}},'@/api/client':{toApiError:e=>e}};
 const {AssignmentSelector}=loadDependency('@/components/access/UsersPanel',parent,boundaries);
 renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(AssignmentSelector,{kind:'roles',value:['13','9007199254740993'],labels:{13:'Сохранённая 13','9007199254740993':'Вне выдачи'},disabled:false,onChange:value=>changes.push(value)})));
 return {queries,requests,select:selects[0],changes};
}
test('assignment first page requests five options and forwards AbortSignal',async()=>{const h=selector();const signal=new AbortController().signal;await h.queries[0].queryFn({signal,pageParam:{}});assert.equal(h.requests[0].query.limit,5);assert.equal(h.requests[0].signal,signal);assert.equal(h.requests[0].query.cursor,undefined);});
test('only five server options appear, while off-page selected IDs retain labels and full-array changes',()=>{const {select,changes}=selector();assert.deepEqual(select.options,first.items.map(item=>({value:item.id,label:item.name})));assert.equal(typeof select.labelRender,'function');assert.equal(select.labelRender({value:'13'}),'Сохранённая 13');assert.equal(select.labelRender({value:'9007199254740993'}),'Вне выдачи');assert.deepEqual(select.value,['13','9007199254740993']);select.onChange(['13','9007199254740993','2']);assert.deepEqual(changes,[['13','9007199254740993','2']]);});
test('assignment menu has no manual pager and supports bounded variable-height scrolling',()=>{const {select}=selector();const html=renderToStaticMarkup(select.dropdownRender('menu'));assert.doesNotMatch(html,/Назад|Далее|Доступные записи/);assert.equal(select.listHeight,220);assert.equal(select.listItemHeight,44);assert.equal(select.virtual,false);assert.equal(typeof select.onPopupScroll,'function');assert.equal(typeof select.onInputKeyDown,'function');});

import {QueryClient,InfiniteQueryObserver} from '@tanstack/react-query';
const {assignmentOptionsQuery,assignmentItems,assignmentAtBottom}=loadDependency('@/lib/assignmentOptions',parent,{});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});return {promise,resolve,reject};}
function observe(read,search=''){
 const client=new QueryClient();const config=assignmentOptionsQuery({kind:'roles',epoch:9,search,enabled:true,read});const observer=new InfiniteQueryObserver(client,config);const stop=observer.subscribe(()=>{});return {client,observer,close(){stop();client.clear();}};
}
test('real infinite observer uses cursor/revision for next five, deduplicates and coalesces concurrent intents',async()=>{
 const requests=[];const gate=deferred();const h=observe(async(query,signal)=>{requests.push({query,signal});return requests.length===1?first:gate.promise;});try{await h.observer.refetch({cancelRefetch:false});assert.equal(requests.length,1);const a=h.observer.fetchNextPage({cancelRefetch:false}),b=h.observer.fetchNextPage({cancelRefetch:false});assert.equal(requests.length,2);assert.deepEqual(requests[1].query,{limit:5,search:'',cursor:'cursor5',graph_revision:'7'});gate.resolve({items:[{id:'5',name:'duplicate'},...Array.from({length:5},(_,i)=>({id:String(i+6),name:`Роль ${i+6}`}))],next_cursor:null,graph_revision:'7',total_visible:10});await Promise.all([a,b]);assert.equal(assignmentItems(h.observer.getCurrentResult().data.pages).length,10);assert.equal(h.observer.getCurrentResult().hasNextPage,false);await h.observer.fetchNextPage();assert.equal(requests.length,2);assert.ok(requests.every(r=>r.signal instanceof AbortSignal));}finally{h.close();}
});
test('next error preserves accepted pages and only explicit retry repeats the same cursor',async()=>{
 const requests=[];const h=observe(async(query)=>{requests.push(query);if(requests.length===1)return first;if(requests.length===2)throw Object.assign(new Error('network'),{status:500});return {...first,items:[{id:'6',name:'Шестая'}],next_cursor:null};});try{await h.observer.refetch({cancelRefetch:false});await h.observer.fetchNextPage({cancelRefetch:false});assert.equal(h.observer.getCurrentResult().isFetchNextPageError,true);assert.equal(assignmentItems(h.observer.getCurrentResult().data.pages).length,5);await tick();assert.equal(requests.length,2);await h.observer.fetchNextPage({cancelRefetch:false});assert.deepEqual(requests[2],requests[1]);assert.equal(assignmentItems(h.observer.getCurrentResult().data.pages).length,6);}finally{h.close();}
});
test('rapid server search changes abort A and never merge its late pages into B',async()=>{
 const gate=deferred(),requests=[];const read=async(query,signal)=>{requests.push({query,signal});return query.search==='A'?gate.promise:{items:[{id:'22',name:'B'}],next_cursor:null,graph_revision:'8',total_visible:1};};const h=observe(read,'A');try{assert.equal(requests[0].query.search,'A');h.observer.setOptions(assignmentOptionsQuery({kind:'roles',epoch:9,search:'B',enabled:true,read}));await h.observer.refetch({cancelRefetch:false});assert.equal(requests[0].signal.aborted,true);gate.resolve(first);await tick();assert.deepEqual(assignmentItems(h.observer.getCurrentResult().data.pages),[{id:'22',name:'B'}]);assert.equal(requests[1].query.cursor,undefined);assert.equal(requests[1].query.graph_revision,undefined);}finally{h.close();}
});
test('revision mismatch and repeated cursor cannot silently merge or loop',async()=>{
 const config=assignmentOptionsQuery({kind:'groups',epoch:9,search:'text',enabled:true,read:async()=>({...first,graph_revision:'8'})});await assert.rejects(config.queryFn({pageParam:{cursor:'cursor5',graph_revision:'7'},signal:new AbortController().signal}),error=>error.status===409);assert.equal(config.getNextPageParam(first,[first],{cursor:'cursor5'},[{},{cursor:'cursor5'}]),undefined);
});
test('revoked/private identity and aborted requests cannot publish late accepted options',async()=>{
 let current=true,reads=0;const gate=deferred();const config=assignmentOptionsQuery({kind:'roles',epoch:9,search:'',enabled:true,current:()=>current,read:async()=>{reads++;return gate.promise;}});const promise=config.queryFn({pageParam:{},signal:new AbortController().signal});current=false;gate.resolve(first);await assert.rejects(promise,error=>error.message==='CancelledError'&&error.silent===true);const locked=assignmentOptionsQuery({kind:'roles',epoch:10,search:'',enabled:false,read:async()=>{reads++;return first;}});await assert.rejects(locked.queryFn({pageParam:{},signal:new AbortController().signal}),error=>error.message==='CancelledError'&&error.silent===true);assert.equal(reads,1);assert.notDeepEqual(config.queryKey,locked.queryKey);assert.equal(assignmentAtBottom({scrollTop:0,scrollHeight:220,clientHeight:220}),true,'first five can need a scroll-intent without overflow');
});

test('active-option restoration targets the same exact ID using move, never click or selection',()=>{
 const {restoreAssignmentActive}=loadDependency('@/lib/assignmentOptions',parent,{});const events=[];const rows=Array.from({length:6},(_,index)=>({ownerDocument:{defaultView:{MouseEvent:class{constructor(type,init){this.type=type;this.bubbles=init.bubbles;}}}},dispatchEvent:event=>events.push([index,event.type,event.bubbles]),scrollIntoView:options=>events.push([index,options.block])}));restoreAssignmentActive({querySelectorAll:()=>rows},[{id:'0',name:'Одинаково'},{id:'9007199254740993',name:'Одинаково'}],'9007199254740993');assert.deepEqual(events,[[1,'mousemove',true],[1,'nearest']]);
});


test('a delayed next page is aborted and cannot enter a replacement search',async()=>{
 const gate=deferred(),requests=[];
 const read=async(query,signal)=>{requests.push({query,signal});if(query.search==='A')return query.cursor?gate.promise:first;return {items:[{id:'9007199254740993',name:'B only'}],next_cursor:null,graph_revision:'8',total_visible:1};};
 const h=observe(read,'A');try{
  await h.observer.refetch({cancelRefetch:false});
  const next=h.observer.fetchNextPage({cancelRefetch:false});
  assert.equal(requests[1].query.cursor,'cursor5');
  h.observer.setOptions(assignmentOptionsQuery({kind:'roles',epoch:9,search:'B',enabled:true,read}));
  await h.observer.refetch({cancelRefetch:false});
  assert.equal(requests[1].signal.aborted,true);
  gate.resolve({...first,items:[{id:'6',name:'Late A'}],next_cursor:null});await next;await tick();
  assert.deepEqual(assignmentItems(h.observer.getCurrentResult().data.pages),[{id:'9007199254740993',name:'B only'}]);
  assert.equal(h.observer.getCurrentResult().data.pages.length,1);
 }finally{h.close();}
});
