import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const parent=fileURLToPath(import.meta.url);
const account={access_id:'23',access_revision:'2',name:'Сохранённый сотрудник',active:true,role_ids:['1'],group_ids:['8'],organization_scope:{kind:'ngdu',ngdu_id:'4',department_id:null},roles:[{id:'1',name:'Прямая роль'},{id:'2',name:'Групповая роль'}],direct_roles:[{id:'1',name:'Прямая роль'}],groups:[{id:'8',name:'Смена',role_ids:['2','2']},{id:'9',name:'Пустая группа',role_ids:[]}],permission_keys:['wells.read','unknown.feature','wells.read'],permission_sources:{'wells.read':[{role_id:'1',role_name:'Прямая роль',group_id:null},{role_id:'2',role_name:'Групповая роль',group_id:'8',group_name:'Смена'},{role_id:'2',role_name:'Дубликат',group_id:'8',group_name:'Дубликат'}]}};
const value={id:'23',name:'Черновик',active:true,role_ids:['1'],group_ids:['8']};
const catalog=[{key:'wells.read',name:'Просмотр скважин',description:'Полное описание права'},{key:'not.granted',name:'Не назначено'}];
function helpers(){return loadDependency('../src/lib/userAccessSummary.ts',parent);}
test('summary enumerates saved permission keys only, deduplicates exact source IDs and resolves saved group role labels',()=>{
 const result=helpers().buildAccessSummary(account,catalog);
 assert.deepEqual(result.groups,[{id:'8',name:'Смена',roles:['Групповая роль']},{id:'9',name:'Пустая группа',roles:[]}]);
 assert.deepEqual(result.permissions.map(p=>[p.key,p.name,p.description]),[['wells.read','Просмотр скважин','Полное описание права'],['unknown.feature','unknown.feature',null]]);
 assert.deepEqual(result.permissions[0].sources.map(s=>s.label),['Прямая роль «Прямая роль»','Группа «Смена» → роль «Групповая роль»']);assert.equal(result.permissions[1].sources,null);
});
test('empty is distinct from missing/null/malformed permissions, groups and sources; absent source never becomes direct',()=>{
 const {buildAccessSummary}=helpers();assert.deepEqual(buildAccessSummary({...account,permission_keys:[],groups:[]},catalog),{groups:[],permissions:[]});
 for(const unknown of [undefined,null,{},'invalid']){const result=buildAccessSummary({...account,permission_keys:unknown,groups:unknown},catalog);assert.equal(result.permissions,null);assert.equal(result.groups,null);}
 assert.equal(buildAccessSummary({...account,groups:[{id:'9',name:'Неизвестные роли'}]},[]).groups[0].roles,null);
 const result=buildAccessSummary({...account,permission_sources:{'wells.read':[{role_id:'9007199254740993',group_id:null}]}},[]);assert.equal(result.permissions[0].sources[0].label,'Прямая роль «ID 9007199254740993»');
 assert.deepEqual(buildAccessSummary({...account,permission_sources:{'wells.read':[]}},[]).permissions[0].sources,[]);
 assert.equal(buildAccessSummary({...account,permission_sources:{'wells.read':[{role_id:'1'}]}},[]).permissions[0].sources,null);
});
test('saved access marker detects assignment, scope and active changes without interpreting name or ordering as new grants',()=>{
 const {savedAccessChanged}=helpers();assert.equal(savedAccessChanged(account,value),false);
 assert.equal(savedAccessChanged(account,{...value,role_ids:['2']}),true);assert.equal(savedAccessChanged(account,{...value,group_ids:[]}),true);assert.equal(savedAccessChanged(account,{...value,active:false}),true);
 assert.equal(savedAccessChanged(account,{...value,organization:{kind:'organization',ngdu_id:null,department_id:null}}),true);assert.equal(savedAccessChanged(account,{...value,organization:account.organization_scope}),false);
});
function harness(){
 let pointer=0;const state=[];let auth={mode:'local',principal:{access_model:'rbac_v1'},can:()=>true,privateEpoch:0,privateBlocked:false};
 const hooks={useState(initial){const i=pointer++;if(!(i in state))state[i]=initial;return[state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v;}];},useEffect(fn,deps){const i=pointer++;if(!state[i]||deps.some((d,n)=>!Object.is(d,state[i][n]))){state[i]=deps;fn();}}};
 const {UserAccessSummary}=loadDependency('../src/components/access/UserAccessSummary.tsx',parent,{react:hooks,antd:{Button:'Button',Modal:'Modal'},'@/auth/AuthProvider':{useAuth:()=>auth},'./UsersPanel':{organizationLabel:()=> 'НГДУ 4'},'@/api/access':{managementApi:new Proxy({},{get(){throw Error('No network or writes in summary');}})}});
 const nodes=(n,out=[])=>{if(Array.isArray(n))n.forEach(x=>nodes(x,out));else if(n?.props){out.push(n);nodes(n.props.children,out);}return out;};
 return {setAuth(patch){auth={...auth,...patch};},render(props={}){pointer=0;return nodes(UserAccessSummary({account,value,catalog,...props}));}};
}
test('create disables full list; opening and closing uses saved snapshot without mutation and closes immediately across account/private boundaries',()=>{
 const h=harness();let nodes=h.render({account:null});assert.equal(nodes.find(n=>n.type==='Button').props.disabled,true);assert.ok(JSON.stringify(nodes).includes('Назначения ещё не сохранены'));assert.ok(JSON.stringify(nodes).includes('Полный список появится после создания пользователя'));
 const before=JSON.stringify({account,value});nodes=h.render();nodes.find(n=>n.type==='Button'&&n.props.children==='Все доступы пользователя').props.onClick();nodes=h.render();let modal=nodes.find(n=>n.type==='Modal');assert.equal(modal.props.open,true);assert.ok(JSON.stringify(modal.props.children).includes('Сохранённый сотрудник'));assert.ok(JSON.stringify(modal.props.children).includes('Права на момент загрузки. Несохранённые изменения не учтены'));
 modal.props.onCancel();assert.equal(h.render().find(n=>n.type==='Modal').props.open,false);assert.equal(JSON.stringify({account,value}),before);
 h.render().find(n=>n.type==='Button'&&n.props.children==='Все доступы пользователя').props.onClick();assert.equal(h.render({account:{...account,access_id:'24'}}).find(n=>n.type==='Modal').props.open,false);
 h.setAuth({privateBlocked:true});assert.deepEqual(h.render(),[]);h.setAuth({privateBlocked:false,privateEpoch:1});assert.equal(h.render().find(n=>n.type==='Modal').props.open,false);
 h.setAuth({can:()=>false});assert.deepEqual(h.render(),[]);
});

test('generated permission labels preserve every resource base and distinguish actions; custom and unknown names remain literal',()=>{
 const {permissionDisplayName}=helpers();assert.equal(typeof permissionDisplayName,'function');
 for(const [action,label] of [['read','Просмотр'],['create','Создание'],['update','Изменение'],['delete','Удаление'],['history.read','История']]){
  const definition={key:`wells.${action}`,name:`Точный исходный ресурс · ${action}`,action,resource:'wells'};
  assert.equal(permissionDisplayName(definition),`Точный исходный ресурс · ${label}`);
 }
 for(const name of ['Пользовательское имя','Скважины · непонятно','Доступ к read',' · read'])assert.equal(permissionDisplayName({key:'wells.read',name,action:'read',resource:'wells'}),name);
 assert.equal(permissionDisplayName({key:'unknown.feature',name:'Новый ресурс · feature',action:'feature',resource:'unknown'}),'Новый ресурс · feature');
 for(const name of ['', '   ']){assert.equal(permissionDisplayName({key:'wells.read',name,action:'read',resource:'wells'}),'wells.read');const row=helpers().buildAccessSummary({...account,permission_keys:['wells.read']},[{key:'wells.read',name,action:'read',resource:'wells'}]).permissions[0];assert.equal(row.displayName,'wells.read');}
 const rows=helpers().buildAccessSummary({...account,permission_keys:['wells.read','unknown.feature']},[{key:'wells.read',name:'Скважины · read',description:'Исходное описание',action:'read',resource:'wells'}]).permissions;
 assert.deepEqual(rows.map(row=>[row.key,row.name,row.displayName,row.description]),[['wells.read','Скважины · read','Скважины · Просмотр','Исходное описание'],['unknown.feature','unknown.feature','unknown.feature',null]]);
});
test('saved modal renders one semantic row per permission key, flat source rows and native details preserving original metadata',()=>{
 const h=harness();let nodes=h.render({catalog:[...catalog,{key:'wells.read',name:'Скважины · read',description:'Исходное описание',action:'read',resource:'wells'}]});
 nodes.find(n=>n.type==='Button'&&n.props.children==='Все доступы пользователя').props.onClick();nodes=h.render({catalog:[...catalog,{key:'wells.read',name:'Скважины · read',description:'Исходное описание',action:'read',resource:'wells'}]});
 const table=nodes.find(n=>n.props.mode==='static');assert.ok(table);assert.equal(table.props.rowKey,'key');assert.equal(table.props.pagination,false);assert.equal(table.props.exportSpec,undefined);
 assert.deepEqual(table.props.columns.map(c=>c.title),['Доступ','Источник']);
 assert.equal(table.props.rows.length,2);assert.deepEqual(table.props.rows.map(r=>r.key),['wells.read','unknown.feature']);
 const cells=table.props.rows.flatMap(row=>table.props.columns.map(column=>column.render(null,row)));
 const details=cells.filter(n=>n.type==='details');assert.equal(details.length,2);assert.ok(details.every(n=>n.props.open===undefined));
 assert.deepEqual(details.map(n=>n.props.children[0].props.children[1].props.children),['Скважины · Просмотр','unknown.feature']);
 assert.ok(JSON.stringify(details[0]).includes('wells.read'));assert.ok(JSON.stringify(details[0]).includes('Скважины · read'));assert.ok(JSON.stringify(details[0]).includes('Исходное описание'));
 assert.ok(cells.every(n=>n.type!=='ul'));assert.ok(JSON.stringify(cells).includes('Группа «Смена» → роль «Групповая роль»'));

});
