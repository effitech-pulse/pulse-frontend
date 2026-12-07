import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {Card} from 'antd';
import {loadDependency} from './load-dependency.mjs';
import {CONNECTION_WINDOW_HELP} from '../src/lib/connectionWindow.ts';
const here=new URL('../src/pages/Dashboard.tsx',import.meta.url).pathname;
function nodes(value,result=[]){if(!value||typeof value!=='object')return result;if(Array.isArray(value)){value.forEach(child=>nodes(child,result));return result;}if(value.props){result.push(value);nodes(value.props.children,result);}return result;}
function text(value){if(value===null||value===undefined||typeof value==='boolean')return '';if(Array.isArray(value))return value.map(text).join('');return typeof value==='object'?text(value.props?.children):String(value);}
const scored=(id,n,running,dataOk)=>({app_well_id:id,status:'scored',reason_code:'scored',bounds:{start:'2026-10-01',end:'2026-10-29'},result:{verdict:'norm',latest_risk:0,n_windows:n,windows_running:running,windows_above_watch:0,last_window_data_ok:dataOk,timeline:[]}});
const saved={profile:'cohort',snapshot_id:'saved',run_id:3,as_of:'2026-10-30',running:false,outcomes:[scored('1',0,0,false),scored('2',4,2,null),{app_well_id:'3',status:'insufficient',reason_code:'missing_channels',bounds:null,result:null}],coverage:{visible_count:3,scored_count:2},provenance_status:'partial'};
function render(data=saved,lastRun={id:3,status:'done',started_at:'2026-10-30',drift_verdict:'stable'}){
 const {Dashboard}=loadDependency('@/pages/Dashboard',here,{react:{...React,useMemo:fn=>fn(),useState:value=>[value,()=>{}]},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,canFull:()=>false})},'@tanstack/react-query':{useQuery:()=>({data,isSuccess:true})},'@/hooks/useWells':{useWells:()=>({data:[],isSuccess:true}),useDepartments:()=>({data:[]})},'@/hooks/useMlRun':{useMlRun:()=>({running:false,lastRun,start:{}})},'@/components/ml/ExplainBars':{ExplainBars:'Explain'},'@/components/common/LocalEntityTable':{LocalEntityTable:'Table'}});
 return Dashboard();
}
test('cohort calculation details start closed immediately after always-visible notice and before metrics/table',()=>{
 const tree=render(),all=nodes(tree),heading=all.find(node=>node.props.className?.includes('pulse-page-heading')),left=heading.props.children[0],children=React.Children.toArray(left.props.children),details=children.find(node=>node.type==='details');
 assert.ok(details,'cohort header contains native details');assert.equal(details.props.open??false,false);
 const summary=nodes(details).find(node=>node.type==='summary');assert.equal(text(summary),'Сведения о расчёте');
 const index=children.indexOf(details);assert.equal(children[index-1].type,'p');assert.match(text(children[index-1]),/Сохранённый расчёт № 3/);assert.ok(children[index-1].props.title);
 assert.ok(all.indexOf(details)<all.findIndex(node=>node.props['aria-label']==='Показатели расчёта'));assert.ok(all.indexOf(details)<all.findIndex(node=>node.props.tableKey==='overview-attention'));
 assert.equal(all.some(node=>node.type===Card&&node.props.title==='Основание расчёта'),false);
});
test('all five calculation paragraphs, exact zero values, independent connection help and history survive relocation',()=>{
 const tree=render(),details=nodes(tree).find(node=>node.type==='details');assert.ok(details);
 const paragraphs=nodes(details).filter(node=>node.type==='p').map(text);assert.equal(paragraphs.length,5);
 assert.match(paragraphs[0],/Данные по 30\.10\.2026\. Показан сохранённый результат\./);
 assert.match(paragraphs[1],/Окно входных данных: 01\.10\.2026 — 29\.10\.2026\. Обработано 4 окон; работающих 2\./);
 assert.match(paragraphs[2],/1 скважин без оценки/);assert.ok(paragraphs[2].includes(CONNECTION_WINDOW_HELP));
 assert.equal(paragraphs[3],'Дрейф: не обнаружен.');assert.equal(paragraphs[4],'Происхождение: подтверждено частично. История расчётов →');
 assert.equal(nodes(details).find(node=>node.props.to==='/calculation-runs').props.children,'История расчётов →');
 const zero=nodes(render({...saved,outcomes:[scored('1',0,0,false)]})).find(node=>node.type==='details');assert.match(nodes(zero).filter(node=>node.type==='p').map(text)[1],/Обработано 0 окон; работающих 0\./);
});
test('running, newer-error, no-scored and provenance warnings remain outside the closed details',()=>{
 const cases=[
  [{...saved,running:true},null,/Выполняется новый расчёт; показан предыдущий сохранённый результат\./],
  [saved,{id:4,status:'error',started_at:'2026-10-30'},/Новый расчёт завершился ошибкой; показан предыдущий сохранённый результат\./],
  [{...saved,evaluation_status:'no_scored_members',provenance_status:'historical_unknown'},null,/Расчёт завершён без оценок риска\. Происхождение исторического результата неизвестно\./],
  [{...saved,snapshot_id:null,outcomes:[]},null,/Расчёт ещё не выполнялся\. Риск не оценён\./],
 ];
 for(const [data,lastRun,warning] of cases){
  const all=nodes(render(data,lastRun)),notice=all.find(node=>node.type==='p'&&node.props.title),details=all.find(node=>node.type==='details');assert.ok(details);assert.match(text(notice),warning);assert.equal(nodes(details).includes(notice),false);assert.equal(details.props.open??false,false);
 }
});
test('research and absent response keep both existing fallback cards and have no additional details',()=>{
 for(const data of [{profile:'research',wells:[],running:false},undefined]){
  // Explicit undefined uses the renderer default, so use a null response for the unavailable case.
  const tree=render(data??null,null),all=nodes(tree);assert.equal(all.some(node=>node.type==='details'),false);
  assert.ok(all.some(node=>node.type===Card&&node.props.title==='Проверка связи в последнем окне'));assert.ok(all.some(node=>node.type===Card&&node.props.title==='Последний расчёт'));
  assert.ok(all.some(node=>node.type==='p'&&text(node)==='Сохранённые оценки по доступным скважинам'));
 }
});
