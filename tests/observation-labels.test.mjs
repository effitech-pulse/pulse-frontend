import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const here=fileURLToPath(import.meta.url);
const note=(id,extra={})=>({observation_id:id,well_id:'7',source_id:'real/source',channels:['Ia'],from:'2025-08-06T09:00:00Z',to:'2025-08-06T10:00:00Z',comment:'',author_id:'91',recorded_at:'2025-08-07T15:00:00Z',label:'failure_6',confidence:'sure',...extra});

test('bands keep only active records and clip them to the axis',()=>{
 const {observationBands}=loadDependency('@/lib/observationLabels',here);
 const bands=observationBands([note('1'),note('2',{superseded_by:'3'}),note('4',{withdrawn_at:'2025-08-08T00:00:00Z'}),note('5',{from:'2025-08-06T11:00:00Z',to:'2025-08-06T12:00:00Z',label:'normal',confidence:'tentative'}),note('6',{from:'2025-08-06T13:00:00Z',to:'2025-08-06T14:00:00Z'})],'2025-08-06T09:30:00Z','2025-08-06T11:30:00Z');
 assert.deepEqual(bands.map(b=>[b.id,b.range,b.label,b.tentative]),[['1',[0,.25],'Слом вала',false],['5',[.75,1],'Норма',true]]);
 assert.deepEqual(observationBands([note('1')],undefined,undefined),[]);
});
test('label dictionary merges the indistinguishable trio and the period around a record is padded',()=>{
 const {observationLabels,periodAround}=loadDependency('@/lib/observationLabels',here);
 const values=observationLabels.map(l=>l.value);
 assert.equal(values.length,13);
 for(const merged of ['failure_2','failure_8','failure_9'])assert.equal(values.includes(merged),false);
 assert.deepEqual(periodAround(note('1',{to:'2025-08-06T09:01:00Z'})),['2025-08-06T08:00:00.000Z','2025-08-06T10:01:00.000Z']);
});
test('chart draws saved labels over the curves',()=>{
 const {TelemetryChart}=loadDependency('@/components/telemetry/TelemetryChart',here);
 const html=renderToStaticMarkup(React.createElement(TelemetryChart,{points:[{timestamp:'2025-08-06T09:00:00Z',values:{Ia:1}}],selected:['Ia'],timeBounds:['2025-08-06T09:00:00Z','2025-08-06T10:00:00Z'],bands:[{id:'1',range:[0,.5],color:'red',label:'Слом вала',tentative:true}],zoom:[0,1],onZoom(){},cursor:null,onCursor(){}}));
 assert.match(html,/Слом вала · предположительно/);assert.match(html,/stroke-dasharray="4 3"/);
});
function list(permissions,account){
 const {App}=loadDependency('antd',here);
 const {ObservationList}=loadDependency('@/components/telemetry/ObservationList',here,{'@/auth/AuthProvider':{useAuth:()=>({can:permissions,principal:{account_id:account},capturePrivate:()=>({current:()=>true})})}});
 return renderToStaticMarkup(React.createElement(App,null,React.createElement(ObservationList,{wellId:'7',notes:[note('29'),note('30',{superseded_by:'29',comment:'старая версия'})],loading:false,error:null,onShow(){},onChanged(){}})));
}
test('only the author sees correction and withdrawal; replaced records are hidden by default',()=>{
 const own=list(()=>true,91);
 assert.match(own,/Исправить/);assert.match(own,/Отозвать/);assert.doesNotMatch(own,/старая версия/);assert.match(own,/Показывать исправленные и отозванные/);
 const other=list(()=>true,5);
 assert.doesNotMatch(other,/Исправить<|Отозвать/);assert.match(other,/Показать на графике/);
 const reader=list(p=>p!=='telemetry.observations.create'&&p!=='telemetry.observations.export',91);
 assert.doesNotMatch(reader,/Отозвать|Выгрузить/);
 assert.equal(list(p=>p==='telemetry.read',91).includes('Наблюдения технологов'),false);
});
test('observation API omits empty source filters and withdraws by encoded id',async()=>{
 const calls=[];
 const {deviationApi}=loadDependency('@/api/deviations',here,{'./client':{apiClient:{get:async(path,options)=>{calls.push({path,params:options.params});return {data:{items:[]}};},post:async path=>{calls.push({path});return {data:{}};}}}});
 await deviationApi.observations('9223372036854775807','');await deviationApi.exportObservations('9223372036854775807','');
 assert.deepEqual(calls.map(c=>c.params),[{well_id:'9223372036854775807'},{well_id:'9223372036854775807'}]);
 await deviationApi.observations('1','source/+%?');assert.equal(calls.at(-1).params.source_id,'source/+%?');
 await deviationApi.withdrawObservation('29');assert.equal(calls.at(-1).path,'/api/v1/telemetry/observations/29/withdraw');
});
