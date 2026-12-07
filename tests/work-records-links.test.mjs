import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';
import {workFieldTarget,focusWorkControl} from '../src/lib/workRecordDraft.ts';
const file=new URL('../src/components/work-records/WorkEquipmentLinkSelect.tsx',import.meta.url).pathname;
const installation=(id,predecessor=null)=>({id,component_id:id,slot:'pump',status:'closed',installed_on:null,removed_on:null,predecessor_id:predecessor,attributes:{model:'Одинаковая модель',serial_number:'Одинаковый номер'}});
const old=installation('9007199254740993'),next=installation('9007199254740994',old.id);
const event={id:'9007199254740995',well_id:'9007199254740999',slot:'pump',action:'replace',recorded_at:'2026-10-26T10:00:00Z',diff:{row_key:'saved',well_id:'9007199254740999',slot:'pump',action:'replace',before:[old],after:[old,next]}};
test('historical link derives exact saved IDs and predecessor pair, never serial/date equality',()=>{
 const {historicalLinkOptions}=loadDependency('@/components/work-records/WorkEquipmentLinkSelect',file);
 const options=historicalLinkOptions([event],'pump');const pair=options.find(option=>option.value.startsWith('replacement:'));
 assert.deepEqual(pair.link,{old_installation_id:old.id,new_installation_id:next.id,passport_event_id:event.id});assert.ok(options.some(option=>option.link.target_installation_id===old.id));
 const unrelated={...event,diff:{...event.diff,after:[old,{...next,predecessor_id:null}]}};assert.ok(!historicalLinkOptions([unrelated],'pump').some(option=>option.value.startsWith('replacement:')));assert.deepEqual(historicalLinkOptions([event],'motor'),[]);
});
test('equipment reader without passport history never invokes history table/API and gets gated explanation',()=>{
 const {WorkEquipmentLinkSelect}=loadDependency('@/components/work-records/WorkEquipmentLinkSelect',file,{'@/auth/AuthProvider':{useAuth:()=>({privateBlocked:false,can:key=>key==='equipment_passports.read'})},'@/hooks/useServerTable':{useServerTable:()=>assert.fail('unavailable history must not be invoked')}});
 const html=renderToStaticMarkup(React.createElement(WorkEquipmentLinkSelect,{wellId:'9007199254740999',slot:'pump',equipment:{slot:'pump'},passport:{slots:[old]},busy:false,invalid:false,onChange:()=>{},onFailure:()=>{}}));assert.match(html,/правом просмотра истории оборудования/);assert.match(html,/id="work-equipment-link"/);assert.match(html,/aria-label="Связь с паспортом"/);assert.doesNotMatch(html,/undefined_list/);
});
test('authorized selector reads only after opening and emits exact verified replacement from typed history',()=>{
 const state=[];let cursor=0;const enabled=[],reads=[],selected=[];let tableRead;
 const hooks={...React,useState:initial=>{const index=cursor++;if(!state[index])state[index]={value:initial};return [state[index].value,next=>{state[index].value=typeof next==='function'?next(state[index].value):next;}];},useCallback:fn=>fn};
 const {WorkEquipmentLinkSelect}=loadDependency('@/components/work-records/WorkEquipmentLinkSelect',file,{'react':hooks,'@/auth/AuthProvider':{useAuth:()=>({privateEpoch:3,privateBlocked:false,can:()=>true,capturePrivate:()=>({current:()=>true})})},'@/hooks/useServerTable':{useServerTable:(_key,_fields,read,active)=>{enabled.push(active);tableRead=read;return {data:{items:[event],next_cursor:null},isFetching:false,isError:false,pagination:{onNext:()=>{}},refresh:()=>{}};}},'@/api/equipmentPassports':{readEquipmentPassportHistory:async(...args)=>{reads.push(args);return {items:[event],next_cursor:null};}}});
 const props={wellId:'9007199254740999',slot:'pump',equipment:{slot:'pump'},busy:false,invalid:false,onChange:value=>selected.push(value),onFailure:()=>{}};
 const wrapper=WorkEquipmentLinkSelect(props);const render=()=>{cursor=0;const content=wrapper.type(wrapper.props);const control=React.Children.toArray(content.props.children)[0];return control.type(control.props);};
 let node=render();let select=React.Children.toArray(node.props.children)[0];assert.equal(enabled.at(-1),false);select.props.onOpenChange(true);node=render();select=React.Children.toArray(node.props.children)[0];assert.equal(enabled.at(-1),true);
 const option=select.props.options.find(option=>option.value.startsWith('replacement:'));select.props.onChange(option.value);assert.deepEqual(selected[0],{slot:'pump',old_installation_id:old.id,new_installation_id:next.id,passport_event_id:event.id});
 return tableRead({query:{version:1,filters:[],sort:[]},pageSize:25},new AbortController().signal).then(()=>assert.equal(reads[0][0],'9007199254740999'));
});
test('closed field map reveals disclosure and focuses actual control without URL fragments',()=>{
 assert.deepEqual(workFieldTarget('pump_nominal_flow_m3_day'),{controlId:'work-new-pump_nominal_flow_m3_day'});assert.equal(workFieldTarget('replacement.model').controlId,'work-new-model');
 const parent={tagName:'DETAILS',open:false,parentElement:null};let focused=0;const control={parentElement:parent,focus:()=>focused++};
 const doc={getElementById:id=>id==='work-equipment-details'?parent:id==='work-equipment-old_model'?control:null};focusWorkControl('equipment.old_model',doc);assert.equal(parent.open,true);assert.equal(focused,1);assert.equal(workFieldTarget('private-field/#payload').controlId,'work-editor-heading');
});
