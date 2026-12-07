import test from 'node:test';
import assert from 'node:assert/strict';
import {validateTaskInput} from '../src/lib/uaController.ts';
const input=ids=>({visibility:'personal',title:'Общее задание',description:'',due_date:'2026-11-20',well_ids:ids});
test('one task accepts 0,1,100 canonical string wells, rejects duplicate/101/overflow/numeric',()=>{
 for(const ids of [[],['9007199254740993'],Array.from({length:100},(_,i)=>String(i+1))])assert.doesNotThrow(()=>validateTaskInput(input(ids)));
 for(const ids of [Array.from({length:101},(_,i)=>String(i+1)),['1','1'],['9223372036854775808'],[123],null])assert.throws(()=>validateTaskInput(input(ids)));
});
