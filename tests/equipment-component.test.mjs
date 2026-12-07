import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';
import {equipmentView} from '../src/lib/equipmentDiagnostics.ts';
const f=JSON.parse(readFileSync(new URL('./fixtures/equipment/upload-norm.json',import.meta.url)));
const {EquipmentDiagnostics}=loadDependency('@/components/telemetry/EquipmentDiagnostics',fileURLToPath(import.meta.url),{});
const render=r=>renderToStaticMarkup(React.createElement(EquipmentDiagnostics,{view:equipmentView(r)}));
test('shared independent result renders evidence, units, full precision, quality, native disclosure',()=>{
 const html=render(f);for(const text of ['Диагностика оборудования по правилам','Критическое срабатывание','Качество данных','Проверка связи пройдена','0.592479','кОм','Сведения о диагностике','Это не прогноз отказа','processed_rows'])assert.ok(html.includes(text),text);
 assert.match(html,/<details/);assert.match(html,/<summary/);assert.doesNotMatch(html,/<details[^>]*open/);
});
test('invalid quality has no active danger styling and unknown policy has no borrowed thresholds',()=>{
 const r=structuredClone(f);r.last_window_data_ok=false;r.equipment_diagnostics.quality[0].validity='INVALID';r.equipment_diagnostics.assessment_validity='unreliable';
 assert.doesNotMatch(render(r),/pulse-danger/);assert.match(render(r),/Недостоверные данные/);
 r.equipment_diagnostics.policy_sha256='a'.repeat(64);assert.match(render(r),/Порог для этой версии правила недоступен/);
});
import * as antd from 'antd';
import {MemoryRouter} from 'react-router-dom';
test('manual insufficient preserves independent equipment but hides binary risk plot and SHAP',()=>{
 const manual=JSON.parse(readFileSync(new URL('./fixtures/equipment/manual-insufficient.json',import.meta.url)));
 const boundaries={antd:{...antd,Drawer:({children})=>children},'@/hooks/useUA':{useUAView:()=>{}},'@tanstack/react-query':{useQuery:()=>({data:manual})},'@/api/integrations':{integrationsApi:{}},'./ReviewPanel':{ReviewPanel:()=>null},'./FileJobs':{FileJobsHistory:()=>null},'./TelemetryChart':{TelemetryChart:()=>React.createElement('div',{'data-binary-plot':true})},'@/components/common/ServerEntityTable':{ServerEntityTable:()=>null},'@/components/common/LocalReportTable':{LocalReportTable:()=>null}};
 const {ManualChecks}=loadDependency('@/components/telemetry/ManualChecks',fileURLToPath(import.meta.url),boundaries);
 const html=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:['/wells/101?tab=checks&check='+'b'.repeat(32)]},React.createElement(ManualChecks,{wellId:'101'})));
 assert.match(html,/Критическое срабатывание/);assert.doesNotMatch(html,/data-binary-plot|Признаки в окне максимального риска|Сохранённая динамика риска/);
});
