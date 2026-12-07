import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/api/tableExport.ts',import.meta.url).pathname;
test('real server adapter posts a closed selection once, honors204 and safely decodes UTF8 filename',async()=>{
 const calls=[];let response={status:204,data:new Blob([]),headers:{}};
 const {requestTableExport}=loadDependency('@/api/tableExport',parent,{'./client':{apiClient:{post:async(...args)=>{calls.push(args);return response;}}}});
 const request={format:'csv',schema_version:1,view:'default',table_query:{version:1,sort:[],filters:[]},context:{},columns:['name']},signal=new AbortController().signal;
 assert.equal(await requestTableExport('people',request,signal),null);
 assert.deepEqual(calls[0],['/api/v1/table-exports/people',request,{signal,responseType:'blob'}]);
 response={status:200,data:new Blob(['csv']),headers:{'content-type':'text/csv; charset=utf-8','content-disposition':"attachment; filename*=UTF-8''%D0%9B%D1%8E%D0%B4%D0%B8%2Freport.csv"}};
 const file=await requestTableExport('people',request,signal);assert.equal(file.filename,'Люди_report.csv');assert.equal(await file.blob.text(),'csv');assert.equal(calls.length,2);
 response={status:200,data:new Blob(['json']),headers:{'content-type':'application/json'}};await assert.rejects(()=>requestTableExport('people',request,signal),/не вернул файл/);
});
test('blob HTTP errors retain typed safe envelope for shared feedback without a partial download',async()=>{
 const error={response:{status:413,data:new Blob([JSON.stringify({code:'table_export_limit_exceeded',message:'Сузьте выборку'})])}};
 const {requestTableExport}=loadDependency('@/api/tableExport',parent,{'./client':{apiClient:{post:async()=>{throw error;}}}});
 await assert.rejects(()=>requestTableExport('people',{},new AbortController().signal),value=>value===error&&value.response.data.code==='table_export_limit_exceeded');
});
