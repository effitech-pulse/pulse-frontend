import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';
const file=new URL('../src/api/workRecords.ts',import.meta.url).pathname;
test('work HTTP adapter preserves string IDs, same commit tuple, multipart and full query binary export',async()=>{
 const calls=[];const client={get:async(...args)=>{calls.push(['get',...args]);return {data:{}};},post:async(...args)=>{calls.push(['post',...args]);return {data:new Blob(['xlsx'])};},delete:async(...args)=>{calls.push(['delete',...args]);return {};}};
 const {commitWorkRecords,importWorkRecords,exportWorkRecords,readWorkRecord,readWorkHistory}=loadDependency('@/api/workRecords',file,{'@/api/client':{apiClient:client},'@/api/table':{getTablePage:async(...args)=>{calls.push(['table',...args]);return {items:[],next_cursor:null};}}});
 const signal=new AbortController().signal;const tuple={preview_id:'9007199254740993',digest:'digest',idempotency_key:'stable-uuid',acknowledge_warnings:true};await commitWorkRecords(tuple,signal);await commitWorkRecords(tuple,signal);
 assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0][1],'/api/v1/work-records/previews/9007199254740993/commit');assert.deepEqual(calls[0][2],{digest:'digest',acknowledge_warnings:true});assert.equal(calls[0][3].headers['Idempotency-Key'],'stable-uuid');assert.equal(calls[0][3].signal,signal);
 await importWorkRecords(new File(['xlsx'],'input.xlsx'),signal);assert.deepEqual([...calls[2][2].keys()],['file']);assert.equal(calls[2][3].headers['Content-Type'],undefined);
 const query={version:1,filters:[{field:'kind',op:'in',values:['replacement']}],sort:[{field:'completed_on',direction:'desc'},{field:'description',direction:'asc'}]};
 await exportWorkRecords({well_ids:['9007199254740999'],mode:'archive_facts',query},signal);assert.equal(calls[3][2].query,query);assert.equal(calls[3][2].well_ids[0],'9007199254740999');assert.equal(calls[3][3].responseType,'blob');assert.equal(calls[3][3].transformResponse[0](new Blob(['error'])) instanceof Blob,true);
 await readWorkRecord('9223372036854775807',signal);assert.match(calls[4][1],/9223372036854775807$/);await readWorkHistory('9007199254740993',{query,pageSize:25},signal);assert.match(calls[5][1],/9007199254740993\/history$/);assert.equal(calls[5][2].query,query);
});
