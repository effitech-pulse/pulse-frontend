import test from 'node:test';import assert from 'node:assert/strict';import {loadDependency} from './load-dependency.mjs';
const file=new URL('../src/api/operatingReports.ts',import.meta.url).pathname;
test('all operating routes preserve exact bodies and AbortSignal; binary Problem remains an error',async()=>{
 const calls=[];let fail=false;const client={get:async(...args)=>{calls.push(['get',...args]);return {data:{}};},post:async(...args)=>{calls.push(['post',...args]);if(fail)throw {response:{status:409,data:new Blob([JSON.stringify({code:'report_changed'})],{type:'application/json'})}};return {data:new Blob(['xlsx'])};}};
 const api=loadDependency('@/api/operatingReports',file,{'@/api/client':{apiClient:client}}),signal=new AbortController().signal;
 const input={mode:'current',as_of:'2026-11-04T09:00:00.000001Z',expected_view_id:'exact'};
 await api.readOperatingCapabilities(signal);await api.queryOperatingReport(input,signal);await api.queryOperatingTimeline('9223372036854775807',{from:input.as_of,to:'2026-11-04T09:00:00.000002Z'},signal);await api.readOperatingHistory('1','9223372036854775807','opaque',signal);
 const command={action:'correct',request_id:'same',data:{effective_to:null},expected_timeline_revision:'9'};await api.applyOperatingCommand('1',command,signal);await api.exportOperatingReport(input,signal);
 assert.equal(calls[1][2],input);assert.equal(calls[4][2],command);assert.equal(calls[5][2],input);assert.match(calls[2][1],/9223372036854775807\/operating-states\/query$/);assert.match(calls[3][1],/9223372036854775807\/history$/);assert.ok(calls.every(c=>c.at(-1).signal===signal));assert.equal(calls[5][3].responseType,'blob');
 fail=true;await assert.rejects(api.exportOperatingReport(input,signal),error=>error.response.status===409&&error.response.data.code==='report_changed');
});
