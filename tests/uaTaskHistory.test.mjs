import test from 'node:test';import assert from 'node:assert/strict';
import {taskHistoryChanges,taskHistoryTitle} from '../src/lib/uaTaskHistory.ts';
const state={status:'assigned',assignee:{account_id:'9',display_name:'Технолог'},due_date:'2026-11-20',title:'Задача',description:'',wells:[{well_id:'9007199254740993',number:'2045'}],wells_unavailable:false,completion:null,links:[]};
test('saved diff date-only, no current fallback and numeric set reorder is not change',()=>{
 assert.deepEqual(taskHistoryChanges(state,{...state,wells:[...state.wells]}),[]);
 const rows=taskHistoryChanges(state,{...state,due_date:'2026-11-21',description:'Изменено'});assert.equal(rows.length,2);assert.equal(rows.find(r=>r.field==='due_date').after,'21.11.2026');
 assert.equal(taskHistoryTitle('edit',rows),'Изменено задание');
});
test('redacted members and renamed numbers do not masquerade as historical deletion',()=>{
 assert.equal(taskHistoryChanges(state,{...state,wells:[],wells_unavailable:true})[0].unavailable,true);
 assert.deepEqual(taskHistoryChanges(state,{...state,wells:[{...state.wells[0],number:'NEW'}]}),[]);
 const create=taskHistoryChanges(null,state);assert.ok(create.some(r=>r.field==='wells'&&r.after.includes('2045')));
});
