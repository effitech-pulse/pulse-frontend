import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DeviationAssignment} from '../src/lib/deviationAssignment.ts';
test('lost response and 409 preserve exact context, draft and request identity',async()=>{
 const calls=[];let fail=true;
 const c=new DeviationAssignment(async input=>{calls.push(input);if(fail)throw Error('409');return {task:{task_id:'9007199254740993'},disposition:'existing'};},()=>true,()=> 'uuid');
 const draft={assignee_id:'42',due_date:'2026-12-06',title:'Проверить',description:''};
 c.begin('opaque',draft);await assert.rejects(c.save());fail=false;const result=await c.save();
 assert.equal(result.task.task_id,'9007199254740993');assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].context_token,'opaque');assert.equal(calls[0].request_id,'uuid');
});
test('late response after scope change is discarded and double submit is rejected',async()=>{
 let resolve;let current=true;const c=new DeviationAssignment(()=>new Promise(r=>resolve=r),()=>current,()=> 'uuid');
 c.begin('token',{assignee_id:'1',due_date:'2026-12-06',title:'Проверить',description:''});
 const saving=c.save();await assert.rejects(c.save());current=false;resolve({task:{task_id:'1'}});assert.equal(await saving,undefined);
});
