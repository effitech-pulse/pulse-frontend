import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import React from 'react';
import * as antd from 'antd';
import axios from 'axios';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import {loadDependency} from './load-dependency.mjs';
const parent=fileURLToPath(import.meta.url);
const id='9007199254740993';
const safe={id,name:'Целое безопасное имя',job_title:'Технолог',active:false,workplace:{organization:null,division:null,department:'Отдел',reference:{ngdu_id:'0',department_id:null},reference_names:{ngdu:'НГДУ ноль',department:null}},manager:{id:'9007199254740995',name:'Руководитель',job_title:'Начальник',active:false},birth_date:'PRIVATE-SAFE-BIRTH',login:'PRIVATE-SAFE-LOGIN',profile:{first_name:'PRIVATE-SAFE-FIRST'}};
const account={id:23,access_id:id,access_revision:'4',name:'Управляемое имя',login:'MANAGED-LOGIN',active:false,role_ids:['11'],group_ids:['12'],direct_roles:[{id:'11',revision:'1',name:'Сохранённая роль'}],groups:[{id:'12',revision:'1',name:'Сохранённая группа',role_ids:[]}],organization_scope:{kind:'department',ngdu_id:'0',department_id:'9007199254740997'},profile:{revision:'8',first_name:'Управляемое',last_name:'Имя',middle_name:null,birth_date:null,job_title:'Технолог',workplace:safe.workplace,manager_id:'111'}};
function render({managed=true,grant=true,blocked=false,error=false,pending=false,target=id,drawer=false,cachedError=false,readOnlyGrant=false,epoch=7}={}){
 const calls=[];const apiCalls=[];const selects=[];let refs=0;
 const auth={mode:'local',principal:{account_id:23,authenticated:true,mechanism:'session',access_model:'rbac_v1',permission_keys:[]},privateEpoch:epoch,privateBlocked:blocked,can:key=>grant&&(key==='users.read'||!readOnlyGrant&&(key==='users.scope.assign'||key==='users.update'))};
 const query={useQueryClient:()=>({removeQueries(){}}),useQuery:options=>{calls.push(options);const key=options.queryKey;if(key[0]==='people'&&key.includes('profile'))return {data:{...safe,id:target},isPending:false,isSuccess:true,isError:false};if(key.includes('permissions'))return {data:[],isSuccess:true,isPending:false,isError:false};if(key.includes('management'))return {data:account,isPending:pending,isSuccess:!pending&&!error,isFetching:pending,isError:error,error:error?new axios.AxiosError('restricted',undefined,undefined,undefined,{status:typeof error==='number'?error:403}):undefined};return {data:undefined,isPending:false,isError:cachedError,error:new Error('CACHED-OPTIONS-ERROR'),refetch(){refs++;}};}};
 const boundaries={antd:{...antd,Select:React.forwardRef((props,ref)=>{selects.push(props);return React.createElement(antd.Select,{...props,ref});})},'@/auth/AuthProvider':{useAuth:()=>auth},'@tanstack/react-query':query,'@/api/access':{managementApi:{user:async(...args)=>{apiCalls.push(['management',...args]);return account;},permissions:async(...args)=>{apiCalls.push(['permissions',...args]);return [];}}},'@/api/people':{peopleApi:{get:async(...args)=>{apiCalls.push(['people',...args]);return safe;}}},'@/api/client':{toApiError:e=>({message:e.message})}};
 const Component=loadDependency(drawer?'@/components/access/UserAccessDrawer':'@/pages/EmployeeProfilePage',parent,boundaries)[drawer?'UserAccessDrawer':'EmployeeProfilePage'];
 const fail=()=>{throw Error('Readonly must not write');};
 const value={id,revision:'4',name:account.name,login:account.login,active:false,role_ids:['11'],group_ids:['12'],organization:account.organization_scope,profile:account.profile};
 const element=drawer?React.createElement(Component,{value,account,readOnly:true,password:'PRIVATE-PASSWORD',onChange:fail,onPassword:fail,onDepartmentPending:fail,onClose:fail,catalog:[]}):React.createElement(Routes,null,React.createElement(Route,{path:'/users/:id',element:React.createElement(Component)}));
 return {html:renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:[`/users/${target}`]},element)),calls,apiCalls,selects,refs};
}
function sections(html){for(const name of ['Сотрудник','Учётная запись','Доступ'])assert.match(html,new RegExp(`<h2>${name}</h2>`));assert.equal((html.match(/<details\b/g)??[]).length,3);}
test('readOnly shared editor disables fields, keeps saved assignments and scope, hides passwords and write actions',()=>{const {html,calls,selects}=render({drawer:true,cachedError:true});sections(html);assert.doesNotMatch(html,/PRIVATE-PASSWORD|Новый пароль|Очистить привязку|CACHED-OPTIONS-ERROR|Обновить данные/);assert.deepEqual(selects.find(s=>s['aria-label']==='Назначенные роли').options,[{value:'11',label:'Сохранённая роль'}]);assert.deepEqual(selects.find(s=>s['aria-label']==='Назначенные группы').options,[{value:'12',label:'Сохранённая группа'}]);assert.match(html,/9007199254740997/);assert.match(html,/<input[^>]*aria-label="Логин"[^>]*disabled/);for(const input of html.matchAll(/<input\b[^>]*>/g))assert.match(input[0],/disabled/);for(const call of calls)assert.equal(!!call.enabled,false,JSON.stringify(call.queryKey));});
test('safe-only profile keeps three sections and manager without injected private fields or management reads',()=>{const {html,calls}=render({grant:false});sections(html);assert.match(html,/Целое безопасное имя/);assert.match(html,/9007199254740995/);assert.match(html,/Руководитель/);assert.doesNotMatch(html,/PRIVATE-SAFE|MANAGED-LOGIN|Редактировать пользователя/);assert.equal(calls.filter(c=>c.enabled&&c.queryKey.includes('management')).length,0);});
test('users.read profile uses successful current management only and does not enable options',()=>{const {html,calls}=render();sections(html);assert.match(html,/MANAGED-LOGIN/);assert.ok(calls.some(c=>c.enabled&&c.queryKey.includes('management')));assert.ok(calls.filter(c=>c.queryKey.includes('options')||c.queryKey.includes('organizations')).every(c=>!c.enabled));});
for(const state of [{error:403},{error:404},{error:500},{pending:true},{grant:false},{target:'9007199254740999'}])test(`cached management data hidden for ${JSON.stringify(state)}`,()=>{const {html}=render(state);assert.doesNotMatch(html,/MANAGED-LOGIN/);assert.match(html,/Целое безопасное имя/);});
test('privateBlocked immediately closes profile including cached data',()=>{const {html}=render({blocked:true});assert.doesNotMatch(html,/MANAGED-LOGIN|Целое безопасное имя/);});

test('users.read without assignment grants still sees disabled saved scope fields',()=>{const {html,selects}=render({drawer:true,readOnlyGrant:true});assert.match(html,/aria-label="Область подразделения"/);assert.match(html,/aria-label="НГДУ"/);assert.match(html,/aria-label="Цех"/);assert.match(html,/9007199254740997/);assert.deepEqual(selects.find(s=>s['aria-label']==='Назначенные роли').options,[{value:'11',label:'Сохранённая роль'}]);});

test('profile queries include current epoch and pass React Query cancellation signal',async()=>{
 const {calls,apiCalls}=render({epoch:19});const enabled=calls.filter(c=>c.enabled);
 assert.ok(enabled.some(c=>c.queryKey.includes('management')));
 const signal=new AbortController().signal;for(const call of enabled){assert.ok(call.queryKey.includes(19),JSON.stringify(call.queryKey));await call.queryFn({signal});}
 assert.deepEqual(apiCalls.map(c=>c[0]),['people','management','permissions']);for(const call of apiCalls)assert.equal(call.at(-1),signal);assert.equal(apiCalls[0][1],id);assert.equal(apiCalls[1][1],id);
});
test('profile GET transports forward cancellation without changing exact decimal IDs',async()=>{
 const requests=[];const signal=new AbortController().signal;
 const boundaries={'@/api/client':{apiClient:{get:async(url,config)=>{requests.push({url,config});return {data:url.endsWith('/permissions')?[]:account};}}}};
 const management=loadDependency('@/api/access',parent,boundaries).managementApi;
 const people=loadDependency('@/api/people',parent,boundaries).peopleApi;
 await management.user(id,signal);await management.permissions(signal);await people.get(id,signal);
 assert.equal(requests.length,3);for(const request of requests)assert.equal(request.config?.signal,signal);
 assert.ok(requests[0].url.endsWith('/'+id));assert.ok(requests[2].url.endsWith('/'+id));
});

test('managed employee section keeps manager from safe directory rather than unrelated management manager_id',()=>{const {html}=render();const employee=html.match(/<details[^>]*id="user-section-employee"[\s\S]*?<\/details>/)?.[0];assert.ok(employee);assert.match(employee,/href="\/users\/9007199254740995"/);assert.match(employee,/Начальник/);assert.match(employee,/Учётная запись руководителя отключена/);assert.doesNotMatch(employee,/href="\/users\/111"/);});
