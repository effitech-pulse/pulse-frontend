import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const parent=fileURLToPath(new URL('../src/pages/WorkPage.tsx',import.meta.url));
function nodes(node){if(!node||typeof node!=='object')return [];return [node,...React.Children.toArray(node.props?.children).flatMap(nodes)];}
test('team tab follows report/tasks URL through browser Back and Forward',()=>{
 let location={pathname:'/work/team',search:'?view=report'},slot=0;const state=[];
 const react={...React,useEffect(){},useRef:v=>({current:v}),useState(initial){const i=slot++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return [state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v;}];}};
 const capabilities={manager_work:{enabled:true},manager_usage:{enabled:false},tasks:{enabled:true},self_history:{enabled:false},self_usage:{enabled:false},notice:{required:false},can_read_employee_results:true};
 const ua={capabilities,controller:{getWorkReturn:()=>({url:'/work/team',scroll:0})},directories:{assign:{items:[]}},columns:{assigned:{ready:false},in_progress:{ready:false},completed:{ready:false}}};
 const {UAWorkView}=loadDependency('@/pages/WorkPage',parent,{react,'react-router-dom':{Link:'Link',useLocation:()=>location,useNavigate:()=>next=>{location=typeof next==='string'?{pathname:'/work/team',search:next.split('?')[1]?'?'+next.split('?')[1]:''}:next;}},'@/hooks/useUA':{useUA:()=>ua,useUAView(){},useUARead:()=>({})}});
 const render=()=>{slot=0;return nodes(UAWorkView({manager:true}));};
 let tree=render();let tabs=tree.find(n=>Array.isArray(n.props?.items));assert.equal(tabs.props.activeKey,'report');
 tabs.props.onChange('tasks');tree=render();assert.equal(tree.find(n=>Array.isArray(n.props?.items)).props.activeKey,'tasks');
 location={pathname:'/work/team',search:'?view=report'};tree=render();assert.equal(tree.find(n=>Array.isArray(n.props?.items)).props.activeKey,'report');assert.equal(tree.find(n=>n.type==='h1').props.children,'Отчёт по сотрудникам');
 location={pathname:'/work/team',search:'?view=tasks'};tree=render();assert.equal(tree.find(n=>Array.isArray(n.props?.items)).props.activeKey,'tasks');
});

test('period validation focuses the invalid date and associates inline error',()=>{
 let slot=0,refslot=0,focus=null;const state=[],refs=[];
 const react={...React,useEffect(){},useRef(v){const i=refslot++;return refs[i]??(refs[i]={current:v});},useState(initial){const i=slot++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return [state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v;}];}};
 const component=fileURLToPath(new URL('../src/components/ua/TeamReport.tsx',import.meta.url));
 const ua={capabilities:{manager_work:{enabled:true},generation:'1'},controller:{}};
 const {TeamReport}=loadDependency('@/components/ua/TeamReport',component,{react,'react-router-dom':{Link:'Link',useLocation:()=>({pathname:'/work/team',search:'?view=report&report_from=2026-12-01&report_to=2026-12-05'}),useNavigate:()=>()=>{}},'../../hooks/useUA':{useUA:()=>ua},'../../auth/AuthProvider':{useAuth:()=>({privateEpoch:0,privateBlocked:false,capturePrivate:()=>({current:()=>true})})}});
 const render=()=>{slot=0;refslot=0;return nodes(TeamReport());};
 for(const [field,value] of [['from','2026-01-01'],['through','2099-12-31']]){
  let tree=render();const input=tree.find(n=>n.props?.id==='team-report-'+field);
  input.ref.current={focus(){focus=field;}};
  input.props.onChange({target:{value}});
  tree=render();tree.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});
  tree=render();const invalid=tree.find(n=>n.props?.id==='team-report-'+field);
  assert.equal(focus,field);assert.equal(invalid.props['aria-invalid'],true);
  assert.ok(tree.some(n=>n.props?.id===invalid.props['aria-describedby']));
 }
});
