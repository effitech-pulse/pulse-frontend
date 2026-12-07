import {UserAccessSummary} from '../../src/components/access/UserAccessSummary';
import type {Account} from '../../src/api/access';
import {AssignmentSelector} from '../../src/components/access/UsersPanel';
import '../../src/styles/portal-system.css';
import {EmployeeProfileFields} from '../../src/components/access/EmployeeProfileFields';
import type {UserChange} from '../../src/api/access';
import {DailyFlowTable} from '../../src/components/telemetry/DailyFlowTable';
import type {DailyFlowView} from '../../src/lib/dailyFlow';
import dailyFixture from '../fixtures/daily-flow/gaps-1004.json';
import '../../src/components/telemetry/dailyFlow.css';
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {App as AntApp} from 'antd';
import {MemoryRouter,useLocation} from 'react-router-dom';
import {ThemeProvider} from '../../src/theme/ThemeProvider';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {AuthProvider} from '../../src/auth/AuthProvider';
import {PulseTable} from '../../src/components/common/PulseTable';
import {reportColumns,localReport} from '../../src/lib/tableReport';
import type {FieldSchema,TableQuery} from '../../src/lib/tableQuery';
import '../../src/index.css';
import '../../src/components/equipment/EquipmentPassport.css';
import '../../src/components/work-records/WorkRecords.css';
const params=new URLSearchParams(location.search),dark=params.get('theme')==='dark',rowActions=params.get('rows')!=='none';
localStorage.setItem('pulse-theme',dark?'dark':'light');
const rows=Array.from({length:60},(_,id)=>({id,name:id===0?' =SUM(A1);"Тест"':`НГДУ ${id}`}));
function SummaryFixture(){
 const account:Account={id:23,access_id:'23',access_revision:'2',login:'qa',name:'Сохранённый сотрудник',role:'viewer',scope:{funds:[],ngdus:null,departments:null},active:true,revision:1,created_at:'2026-10-30T00:00:00Z',last_login:null,role_ids:['1'],group_ids:[],organization_scope:{kind:'none',ngdu_id:null,department_id:null},permission_keys:['wells.read','unknown.feature','wells.read'],permission_sources:{'wells.read':[{role_id:'1',role_name:'Прямая роль',group_id:null}]}};
 const value:UserChange={id:'23',revision:'2',login:'qa',name:'Черновик',active:true,role_ids:['1'],group_ids:[],reset_password:false};
 return <main style={{padding:16}}><UserAccessSummary account={account} value={value} catalog={[{key:'wells.read',name:'Скважины · read',description:'Точное описание',resource:'wells',action:'read'}]}/></main>;
}
function AssignmentFixture(){
 const [roles,setRoles]=useState(['9007199254740993']),[groups,setGroups]=useState<string[]>([]);
 return <main style={{width:'min(640px, calc(100vw - 32px))',padding:16,boxSizing:'border-box'}}><AssignmentSelector kind="roles" value={roles} onChange={setRoles} disabled={false} labels={{'9007199254740993':'Сохранённая роль'}}/><AssignmentSelector kind="groups" value={groups} onChange={setGroups} disabled={false}/><output data-assignments>{JSON.stringify({roles,groups})}</output></main>;
}
function PersonalFixture(){
 const [value,setValue]=useState<UserChange>({id:'23',revision:'1',login:'test',name:'Иванов Иван',active:true,role_ids:[],group_ids:[],reset_password:false,profile:{revision:'1',first_name:'Иван',last_name:'Иванов',middle_name:null,birth_date:'0001-01-01',job_title:null,manager_id:null,workplace:{organization:null,division:null,department:null}}});
 return <main style={{width:640,padding:16}}><EmployeeProfileFields value={value} onChange={patch=>setValue(old=>({...old,...patch}))} disabled={false} savedName='Иванов Иван'/><output data-personal-draft>{JSON.stringify(value)}</output></main>;
}
function UnifyFixture(){
 const [query,setQuery]=useState<TableQuery>({version:1,filters:[],sort:[]});
 const data=[{id:'20',text:'Длинное название скважины и причина',pulseId:'9007199254740993',state:null,remote:'r1',enabled:false,n:0,date:'2026-10-30'},{id:'1',text:'Вторая',pulseId:null,state:0,remote:'r2',enabled:true,n:12,date:'2026-10-29'}];
 type Row=typeof data[number];
 const fields:FieldSchema<Row>[]=[
 {key:'text',label:'Текст',kind:'text',read:r=>r.text},
 {key:'pulseId',label:'ID Pulse',kind:'pulseId',read:r=>r.pulseId,options:[{value:null,label:'Без ID'}]},
 {key:'state',label:'Состояние',kind:'enum',read:r=>r.state,options:[{value:null,label:'Неизвестно'},{value:false,label:'Ложь'},{value:0,label:'Ноль числовой'},{value:'0',label:'Ноль строковый'},{value:'long',label:'Очень длинная выбранная подпись состояния'}]},
 {key:'remote',label:'Удалённые варианты',kind:'enum',read:r=>r.remote,loadOptions:async(search,cursor)=>{if(search==='ошибка')throw new Error('Fixture options error');return {items:cursor?[{value:'r3',label:'Следующая страница remote'}]:search?[{value:'r2',label:'Результат поиска remote'}]:[{value:'r1',label:'Сохранённая remote подпись'}],next_cursor:cursor?null:'next'};}},
 {key:'enabled',label:'Активность',kind:'boolean',read:r=>r.enabled},
 {key:'n',label:'Число',kind:'number',read:r=>r.n},{key:'date',label:'Дата',kind:'date',read:r=>r.date}];
 const parent=params.get('parent'),className=parent==='passport'?'equipment-passport':parent==='access'?'access-form':parent==='work'?'work-records work-list':'';
 return <main className={className} style={{padding:16,minWidth:0,maxWidth:'100%',boxSizing:'border-box'}}>
 <output data-unify-query aria-label="Текущее условие">{JSON.stringify(query)}</output>
 <PulseTable ariaLabel="Унификация таблиц" mode="local" rows={data} rowKey="id" pagination={false} query={query} onQueryChange={setQuery}
 schema={{fields,defaultSort:[],rowId:r=>r.id}} columns={fields.map(field=>({key:field.key,title:field.label,dataIndex:field.key,width:200,render:value=>value===null?'—':String(value)}))}/></main>;
}
function Fixture(){
 const route=useLocation();
 const [query,setQuery]=useState<TableQuery>(params.has('controls')?{version:1,filters:[{field:'name',op:'contains',value:'НГДУ'}],sort:[{field:'name',direction:'desc'}]}:{version:1,filters:[],sort:[]}),[refreshed,setRefreshed]=useState(0),[page,setPage]=useState(1),[clicked,setClicked]=useState(0),[action,setAction]=useState(0);
 if(params.get('unify')==='true')return <UnifyFixture/>;
 if(params.get('summary')==='true')return <SummaryFixture/>;
 if(params.get('assignments')==='true')return <AssignmentFixture/>;
 if(params.get('personal')==='true')return <PersonalFixture/>;
 if(params.get('daily')==='true')return <main style={{width:640,padding:16}}><div className="daily-flow"><DailyFlowTable view={dailyFixture as DailyFlowView}/></div></main>;
 return <main style={{padding:16,width:params.get('width')==='318'?318:640,boxSizing:'content-box',maxWidth:'calc(100vw - 32px)',background:dark?'#0c131d':'#f3f5f7'}}>
  <div data-current-route={route.pathname}/><output data-current-query={JSON.stringify(query)} data-refreshed={refreshed}/><div role="status" data-row-clicks={clicked} data-actions={action}>Строка: {clicked} · Команда: {action}</div>
  <PulseTable mode="local" rows={rows} query={query} onQueryChange={next=>{setQuery(next);setPage(1);}} schema={{fields:[{key:'id',label:'Код НГДУ',kind:'number',read:r=>r.id},{key:'name',label:'Название',kind:'text',read:r=>r.name}],defaultSort:[{field:'id',direction:'asc'}],rowId:r=>String(r.id)}} columns={reportColumns([{key:'id',title:'Код НГДУ',dataIndex:'id',width:140},{key:'name',title:'Название',dataIndex:'name',width:500}],[{key:'id',read:r=>r.id},{key:'name',read:r=>r.name}])} exportSpec={localReport('ngdu',rows,true)} pagination={{page,pageSize:25,onPageChange:setPage}} onRefresh={()=>setRefreshed(n=>n+1)} onRow={()=>({onClick:()=>setClicked(n=>n+1)})} rowActions={rowActions?row=>[{key:'open',label:`Открыть ${row.id}`,onClick:()=>setAction(n=>n+1)}, {key:'navigate',label:'Перейти к скважине',href:'/wells/42'}]:undefined} rowActionLabel={row=>`Действия с НГДУ ${row.id}`}/>
 </main>;
}
createRoot(document.getElementById('root')!).render(<ThemeProvider><AntApp><MemoryRouter><QueryClientProvider client={new QueryClient()}><AuthProvider><Fixture/></AuthProvider></QueryClientProvider></MemoryRouter></AntApp></ThemeProvider>);
