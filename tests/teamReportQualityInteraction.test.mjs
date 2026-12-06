import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const metric=value=>({value,reason:null});
function nodes(node){if(!node||typeof node!=='object')return [];return [node,...React.Children.toArray(node.props?.children).flatMap(nodes)];}
const text=node=>typeof node==='string'?node:Array.isArray(node)?node.map(text).join(''):node&&typeof node==='object'?text(node.props?.children):'';
function setup(quality){
 let slot=0;const state=[];
 const report={window:{from:'2026-12-01',to:'2026-12-06',timezone:'Europe/Moscow'},view_id:'view',coverage:{complete:true},sources:[],employees:[{employee:{account_id:'8',display_name:'Оператор',active:true},quality,opening_open:metric('0'),assigned_tasks:metric('0'),completed_tasks:metric('0'),completion_events:metric('0'),closing_open:metric('0'),closing_overdue:metric('0'),actions:metric('0')}]};
 state[1]=report;state[5]='2026-12-01:2026-12-05::0:1';
 const react={...React,useEffect(){},useRef:v=>({current:v}),useState(initial){const i=slot++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return [state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v;}];}};
 const parent=fileURLToPath(new URL('../src/components/ua/TeamReport.tsx',import.meta.url));
 const {TeamReport}=loadDependency('@/components/ua/TeamReport',parent,{react,'react-router-dom':{Link:'Link',useLocation:()=>({pathname:'/work/team',search:'?view=report&report_from=2026-12-01&report_to=2026-12-05'}),useNavigate:()=>()=>{}},'../../hooks/useUA':{useUA:()=>({capabilities:{manager_work:{enabled:true},generation:'1'},controller:{}})},'../../auth/AuthProvider':{useAuth:()=>({privateEpoch:0,privateBlocked:false})}});
 return {state,render:()=>{slot=0;return nodes(TeamReport());}};
}
const complete=()=>({available:true,reason:'',coverage:{complete:true,reason:null},tracking_started_at:'2026-12-01T10:00:00Z',first_accepted:metric('8'),first_returned:metric('2'),first_reviewed:metric('10'),first_acceptance_percent:'80.0',closing_pending_reviews:metric('3'),other_review_decisions:metric('1')});
globalThis.requestAnimationFrame=fn=>fn();
test('quality counters and percent open server metrics, percent opens denominator',()=>{
 const s=setup(complete()),tree=s.render();const table=tree.find(n=>n.props?.ariaLabel==='Приёмка результата');assert.ok(table);
 const row=table.props.rows[0];for(const [column,expected] of [['first_accepted','first_accepted'],['first_returned','first_returned'],['first_reviewed','first_reviewed'],['first_acceptance_percent','first_reviewed'],['closing_pending_reviews','closing_pending_reviews']]){
  const cell=table.props.columns.find(c=>c.key===column).render(null,row);const button=nodes(cell).find(n=>n.type==='button');assert.ok(button);button.props.onClick({currentTarget:{}});assert.equal(s.state[6].metric,expected);
 }
 assert.ok(text(table.props.columns.find(c=>c.key==='first_acceptance_percent').render(null,row)).includes('80,0%'));
 const other=tree.find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('Повторные и другие проверки'));assert.ok(other);other.props.onClick({currentTarget:{}});assert.equal(s.state[6].metric,'other_review_decisions');
});
test('incomplete coverage takes priority over zero denominator; no percent button fabricated',()=>{
 for(const q of [{...complete(),available:false,reason:'no_reviewed_tasks',first_reviewed:metric('0'),first_acceptance_percent:null},{...complete(),available:false,reason:'review_coverage_incomplete',coverage:{complete:false,reason:'review_tracking_not_started'},first_reviewed:metric('0'),first_acceptance_percent:null}]){
  const tree=setup(q).render();const table=tree.find(n=>n.props?.ariaLabel==='Приёмка результата');assert.ok(table);const cell=table.props.columns.find(c=>c.key==='first_acceptance_percent').render(null,table.props.rows[0]);assert.equal(nodes(cell).some(n=>n.type==='button'),false);assert.match(text(cell),q.coverage.complete?/Нет проверенных поручений/:/Доля недоступна/);
  if(!q.coverage.complete)assert.ok(tree.some(n=>n.props?.message==='Неполное покрытие периода'));
 }
});
test('historical pending drilldown opens the exact submission and labels the period end',()=>{
 const s=setup(complete());s.state[6]={employee:'8',metric:'closing_pending_reviews'};
 s.state[7]={next_cursor:null,items:[{id:'r:77',occurred_at:'2026-12-03T10:00:00Z',source_id:'pulse-task-reviews',action:'pending',task_id:'51',object_id:'51',title:'Frozen title',actor:{display_name:'Оператор'},assignee:{display_name:'Оператор'},due_date:'2026-12-04',completion:{kind:'self_reported',note:'Frozen note'},reason:null,review:{submission_id:'77',task_id:'51',attempt_number:null,submitted_at:'2026-12-03T10:00:00Z',submitted_by:{display_name:'Оператор'},state:'pending',resolution:null,links:[]}}]};
 const event=s.render().find(n=>typeof n.type==='function'&&n.props?.event?.id==='r:77');assert.ok(event);
 const rendered=event.type(event.props),tree=nodes(rendered);assert.equal(tree.find(n=>n.type==='Link').props.to,'/work/tasks/51?submission=77');assert.match(text(rendered),/Состояние на 06.12.2026, 00:00 МСК/);assert.match(text(rendered),/Ждёт проверки/);assert.match(text(rendered),/Номер попытки не известен/);assert.match(text(rendered),/Frozen note/);assert.doesNotMatch(text(rendered),/pulse-task-reviews/);
});
