import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {renderToStaticMarkup} from 'react-dom/server';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
const load=path=>loadDependency(path,fileURLToPath(import.meta.url));
test('current open task and prior conclusion remain separate after normalization',()=>{
 const {DeviationResults}=load('@/components/operating/DeviationsReport');
 const task={task_id:'9007199254740993',status:'assigned',assignee:{display_name:'Оператор'},due_date:'2026-12-10',revision:'1'};
 const row={well_id:'9007199254740997',status:'normal',context:null,results:{open:task,latest_completed:{...task,task_id:'9007199254740992',revision:'4',status:'completed',terminal_at:'2026-12-05T00:00:00Z',completion:{note:'Проверено ранее'},observations:[]}}};
 const html=renderToStaticMarkup(React.createElement(DeviationResults,{row,onOpen(){}}));
 assert.match(html,/Уже назначено/);assert.match(html,/Последнее заключение/);assert.match(html,/Проверено ранее/);assert.match(html,/9007199254740993/);assert.match(html,/9007199254740992/);
});
test('unavailable results disclose no stale task or note',()=>{const {DeviationResults}=load('@/components/operating/DeviationsReport');assert.match(renderToStaticMarkup(React.createElement(DeviationResults,{row:{results:null},onOpen(){}})),/Проверка недоступна/);});
test('basis keeps valid zero values and separates measurement percent from percentage points',()=>{const {DeviationBasis}=load('@/components/operating/DeviationBasis');const context={well_id:'9007199254740993',measurement_channel:'load',setpoint_channel:'set_load',fact:0,setpoint:40,difference:40,measurement_unit:'%',difference_unit:'п.п.',unit:'п.п.',measured_at:'2025-08-06T21:26:27.000001+03:00',setpoint_valid_from:'2025-08-06T00:00:00Z',setpoint_valid_to:null,query:{mode:'absolute',direction:'below',threshold:0,as_of:'2025-08-06T18:26:27Z'}};const html=renderToStaticMarkup(React.createElement(DeviationBasis,{context}));assert.match(html,/Замер: 0 %/);assert.match(html,/Уставка: 40 %/);assert.match(html,/Разница: 40 п.п./);assert.match(html,/000001\+03:00/);});
test('dictionary channels keep their unit in the graph tooltip',()=>{const {TelemetryChart}=load('@/components/telemetry/TelemetryChart');const html=renderToStaticMarkup(React.createElement(TelemetryChart,{points:[{timestamp:'2025-08-06T12:00:00Z',values:{custom:12}}],selected:['custom'],channelMetadata:{custom:{label:'Измерение из словаря',unit:'°C'}},zoom:[0,1],onZoom(){},cursor:.5,onCursor(){}}));assert.match(html,/Измерение из словаря: 12 °C/);});
