import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {fileURLToPath} from 'node:url';
import * as antd from 'antd';
import {loadDependency} from './load-dependency.mjs';
const parent=fileURLToPath(import.meta.url);
const ids=['9007199254740993','0','-9007199254740995'];
const labels=Object.fromEntries(ids.map((id,index)=>[id,['Первая сохранённая роль','Очень длинная роль с полным названием','Третья скрытая роль'][index]]));
function fixture({readOnly=false,value=ids,visible=[{id:'123',name:'Найденная новая роль'}],disabled=false}={}){
 const selects=[];const queries=[];const changes=[];const popovers=[];
 const boundaries={'@/hooks/useAssignmentOptions':{useAssignmentOptions:()=>({items:visible,search:'',setSearch(){},compose(){},allowed:!disabled,forbidden:false,labelIdentity:'roles:0',labelsAllowed:!disabled,isPending:false,isError:false,isFetching:false,isFetchingNextPage:false,hasMore:false,loadMore(){},retry:async()=>true})},antd:{...antd,Popover:props=>{popovers.push(props);return props.children;},Select:React.forwardRef((props,ref)=>{selects.push(props);return React.createElement('div',{'data-select':props['aria-label']});})},'@/auth/AuthProvider':{useAuth:()=>({mode:'local',principal:{access_model:'rbac_v1'},privateEpoch:8,privateBlocked:false,can:()=>true})},'@tanstack/react-query':{useQueryClient:()=>({removeQueries(){}}),useQuery:options=>{queries.push(options);return {data:options.queryKey.includes('options-roles')?{items:visible,next_cursor:null,graph_revision:'3'}:undefined,isPending:false,isFetching:false,isError:false};}},'@/api/access':{managementApi:{}},'@/api/client':{toApiError:e=>e}};
 const Component=loadDependency(readOnly?'@/components/access/UserAccessDrawer':'@/components/access/UsersPanel',parent,boundaries)[readOnly?'UserAccessDrawer':'AssignmentSelector'];
 const props=readOnly?{value:{id:'22',revision:'3',name:'Имя',login:'login',active:true,role_ids:value,group_ids:[],profile:undefined},account:{name:'Имя',direct_roles:ids.map(id=>({id,name:labels[id]})),groups:[]},readOnly:true,onChange:()=>assert.fail('readonly write'),onPassword:()=>assert.fail('readonly password'),onDepartmentPending:()=>assert.fail('readonly department'),onClose(){},catalog:[],password:''}:{kind:'roles',value,labels,disabled,onChange:next=>changes.push(next)};
 renderToStaticMarkup(React.createElement(MemoryRouter,null,React.createElement(Component,props)));
 return {select:selects.find(s=>s['aria-label']==='Назначенные роли'),queries,changes,popovers};
}
for(const readOnly of [false,true])test(`responsive presentation keeps every selected decimal ID, readonly=${readOnly}`,()=>{
 const {select,queries}=fixture({readOnly});assert.ok(select);assert.equal(select.maxTagCount,'responsive');assert.deepEqual(select.value,ids);assert.equal(select.disabled,readOnly);
 for(const id of ids)assert.equal(readOnly?select.options.find(o=>o.value===id)?.label:select.labelRender({value:id}),labels[id]);
 if(readOnly)assert.ok(queries.every(q=>!q.enabled),'readonly must not enable options queries');
});
test('removal of a visible chip retains hidden selected IDs even when search page contains unrelated options',()=>{
 const {select,changes}=fixture();assert.equal(select.maxTagCount,'responsive');assert.deepEqual(select.value,ids);select.onChange([ids[1],ids[2]]);assert.deepEqual(changes,[[ids[1],ids[2]]]);assert.ok(select.options.some(o=>o.value==='123'));assert.equal(select.labelRender({value:ids[2]}),labels[ids[2]]);assert.ok(!select.options.some(o=>o.value===ids[2]));
});
test('readonly inline counter is accessible without popup or title and keeps all full labels in selected options',()=>{
 const {select,popovers}=fixture({readOnly:true});const content=select.maxTagPlaceholder(ids.slice(1).map(value=>({value,label:labels[value]})));const html=renderToStaticMarkup(content);assert.match(html,/>\+2</);assert.match(html,/<button\b/);assert.match(html,/aria-expanded="false"/);assert.match(html,/aria-controls=/);assert.doesNotMatch(html,/title=|aria-haspopup=/);assert.equal(popovers.length,0);for(const id of ids)assert.equal(select.options.find(o=>o.value===id)?.label,labels[id]);
});
for(const count of [0,1,3])test(`presentation count ${count} never replaces value with rendered subset`,()=>{const value=ids.slice(0,count);const {select}=fixture({value});assert.equal(select.maxTagCount,'responsive');assert.deepEqual(select.value,value);});

test('readonly overflow only changes local presentation and never assignment selection',()=>{
 const {select,changes,popovers}=fixture({readOnly:true});const content=select.maxTagPlaceholder(ids.slice(1).map(value=>({value,label:labels[value]})));const button=content.type(content.props);assert.equal(button.type,'button');const events=[];const event={key:'Enter',preventDefault(){events.push('prevent');},stopPropagation(){events.push('stop');}};button.props.onMouseDown(event);assert.deepEqual(events,['prevent','stop']);events.length=0;button.props.onClick(event);assert.deepEqual(events,['stop']);assert.deepEqual(changes,[]);assert.equal(popovers.length,0);
});

test('actual Ant Select hidden measurement rest has no focusable zero counter when all selected labels fit',()=>{
 const {AssignmentOverflow}=loadDependency('@/components/access/AssignmentOverflow',parent,{});
 const selected=[{value:'9007199254740993',label:'Одна роль'}];
 const html=renderToStaticMarkup(React.createElement(antd.Select,{mode:'multiple',value:selected.map(item=>item.value),options:selected,maxTagCount:'responsive',maxTagPlaceholder:omitted=>React.createElement(AssignmentOverflow,{omitted,selected})}));
 const rest=html.match(/<div\b[^>]*class="[^"]*ant-select-selection-overflow-item-rest[^"]*"[^>]*>[\s\S]*?<\/div>/)?.[0];
 assert.ok(rest,'real rc-overflow keeps its rest measurement node mounted');
 assert.match(rest,/aria-hidden="true"/);
 assert.match(rest,/>\+0</,'zero counter keeps the measurement width content');
 assert.doesNotMatch(rest,/<button\b|<a\b|tabindex="0"|aria-expanded=/,'hidden measurement cannot retain an invisible tab stop or popup trigger');
});

test('editor inline overflow uses click/Enter/Space to expand without title or information Popover',()=>{
 const {AssignmentOverflow}=loadDependency('@/components/access/AssignmentOverflow',parent,{});let expanded=0;const props={omitted:[{value:ids[1]}],controls:'selected-tags',label:'Назначенные роли',onExpand:()=>expanded++};const button=AssignmentOverflow(props);assert.equal(button.type,'button');assert.equal(button.props.title,undefined);assert.equal(button.props['aria-haspopup'],undefined);assert.equal(button.props['aria-expanded'],false);const event=key=>({key,preventDefault(){},stopPropagation(){}});button.props.onClick(event());button.props.onKeyDown(event('Enter'));button.props.onKeyDown(event(' '));assert.equal(expanded,3);const html=renderToStaticMarkup(React.createElement(AssignmentOverflow,props));assert.doesNotMatch(html,/title=|Все выбранные назначения|access-assignment-overflow-list/);
});
