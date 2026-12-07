import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const parent=fileURLToPath(new URL('../src/api/teamReport.ts',import.meta.url));
function load(client){return loadDependency('../api/teamReport',parent,{'./client':{apiClient:client}});}
const window={from:'2026-12-01',to:'2026-12-08',timezone:'Europe/Moscow'};
const summary={window,view_id:'v1',coverage:{complete:true,reason:null},sources:[],employees:[]};
test('API keeps inclusive conversion outside transport and sends exact query/window',async()=>{const urls=[];const {teamReportApi}=load({get:async(url)=>{urls.push(url);return {data:summary};}});await teamReportApi.summary({from:window.from,to:window.to});assert.equal(new URL(urls[0],'https://test').searchParams.get('to'),'2026-12-08');});
test('detail sends fixed view and cursor and rejects mismatched server identity',async()=>{let observed;const detail={window,view_id:'v1',items:[],next_cursor:null};const {teamReportApi}=load({get:async(url)=>{observed=url;return {data:detail};}});const query={from:window.from,to:window.to,employee_id:'9007199254740993',metric:'actions',expected_view_id:'v1',cursor:'next'};await teamReportApi.details(query);const p=new URL(observed,'https://test').searchParams;assert.equal(p.get('employee_id'),query.employee_id);assert.equal(p.get('cursor'),'next');assert.equal(p.get('expected_view_id'),'v1');detail.view_id='v2';await assert.rejects(()=>teamReportApi.details(query));});
