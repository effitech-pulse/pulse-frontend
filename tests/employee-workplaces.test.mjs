import test from 'node:test';
import assert from 'node:assert/strict';
import { userChange, validateUserChange } from '../src/lib/accessDraft.ts';
const profile={revision:'2',job_title:null,manager_id:null,workplace:{organization:'Компания',division:'Старое подразделение',department:'Старый отдел'}};
const account={access_id:'23',access_revision:'4',login:'worker',name:'Работник',active:true,role_ids:['1'],group_ids:['8'],profile};
test('unrelated edits preserve workplace identity and strip read-only names without mutating reads',()=>{
 const source={...account,profile:{...profile,workplace:{...profile.workplace,reference:{ngdu_id:'0',department_id:'-7'},reference_names:{ngdu:'НГДУ',department:'ЦДНГ'}}}};
 const result=userChange(source,{name:'Другое имя'}).user;
 assert.deepEqual(result.profile.workplace,{...profile.workplace,reference:{ngdu_id:'0',department_id:'-7'}});
 assert.notEqual(result.profile.workplace.reference,source.profile.workplace.reference);
 assert.equal(source.profile.workplace.reference_names.ngdu,'НГДУ');
 assert.deepEqual(result.role_ids,['1']);assert.deepEqual(result.group_ids,['8']);assert.equal(Object.hasOwn(result,'organization'),false);
});
test('omitted reference stays omitted and explicit null clears only reference',()=>{
 assert.equal(Object.hasOwn(userChange(account,{}).user.profile.workplace,'reference'),false);
 assert.equal(userChange(account,{profile:{...profile,workplace:{...profile.workplace,reference:null}}}).user.profile.workplace.reference,null);
});
test('workplace reference validates exact signed int64 including zero independently of scope',()=>{
 for(const id of ['0','-7','9007199254740993','-9223372036854775808','9223372036854775807']){
  const user=userChange(account,{profile:{...profile,workplace:{...profile.workplace,reference:{ngdu_id:id,department_id:id}}}}).user;
  assert.doesNotThrow(()=>validateUserChange(user,''));assert.equal(user.profile.workplace.reference.ngdu_id,id);
 }
 for(const id of ['-0','+01','01','-9223372036854775809','9223372036854775808','',0,null,undefined]){
  const user={...userChange(account,{}).user,profile:{...profile,workplace:{...profile.workplace,reference:{ngdu_id:id,department_id:null}}}};
  assert.throws(()=>validateUserChange(user,''),e=>e.field==='workplace_ngdu',String(id));
 }
 const bad={...userChange(account,{}).user,profile:{...profile,workplace:{...profile.workplace,reference:{ngdu_id:'0',department_id:'01'}}}};
 assert.throws(()=>validateUserChange(bad,''),e=>e.field==='workplace_cdng');
});

import {displayWorkplace,workplaceNgdu,workplaceSupported} from '../src/lib/workplace.ts';
import {serverUserFieldError} from '../src/lib/accessDraft.ts';
test('canonical display never borrows legacy text and NGDU-only displays its missing CDNG explicitly',()=>{
 assert.deepEqual(displayWorkplace({...profile.workplace,reference:{ngdu_id:'0',department_id:null},reference_names:{ngdu:'Новое НГДУ',department:null}}),{organization:'Компания',division:'Новое НГДУ',department:'ЦДНГ не указан',linked:true});
 assert.equal(displayWorkplace({...profile.workplace,reference:{ngdu_id:'-1',department_id:'0'}}).department,'ID 0');
 assert.equal(displayWorkplace({...profile.workplace,reference:null}).division,'Старое подразделение');
});
test('changing or clearing workplace NGDU resets only CDNG and new blank profile capability comes from successful options',()=>{
 assert.deepEqual(workplaceNgdu({ngdu_id:'0',department_id:'-1'},'-2'),{ngdu_id:'-2',department_id:null});
 assert.equal(workplaceNgdu({ngdu_id:'0',department_id:'-1'},undefined),null);
 assert.equal(workplaceSupported(false,profile.workplace,true),true);assert.equal(workplaceSupported(true,profile.workplace,true),false);assert.equal(workplaceSupported(true,{...profile.workplace,reference:null},false),true);
});
test('workplace server errors target workplace fields and generic errors never target manager',()=>{
 assert.equal(serverUserFieldError(422,{code:'validation_error',message:'workplace_pair_not_found'}).field,'workplace_cdng');
 assert.equal(serverUserFieldError(422,{code:'validation_error',message:'workplace_reference_not_found'}).field,'workplace_ngdu');
 assert.equal(serverUserFieldError(422,{code:'validation_error',message:'Некорректный профиль сотрудника'}),null);
});

import {loadDependency} from './load-dependency.mjs';
import {fileURLToPath} from 'node:url';
function formHarness(){
 let options={isPending:true,isFetching:true,isSuccess:false,isError:false},blocked=false,permission=true,pointer=0;
 const state=[],queries=[],effects=[],removed=[];
 const boundaries={
 'react':{useRef(initial){const i=pointer++;if(!(i in state))state[i]={current:initial};return state[i];},useState(initial){const i=pointer++;if(!(i in state))state[i]=initial;return[state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v;}];},useEffect:fn=>effects.push(fn)},
 'antd':{Alert:'Alert',Button:'Button',DatePicker:'DatePicker',Input:'Input',Select:'Select',Space:'Space'},
 '@/auth/AuthProvider':{useAuth:()=>({privateEpoch:7,privateBlocked:blocked,can:()=>permission})},
 '@tanstack/react-query':{useQuery:q=>{queries.push(q);return q.queryKey[1]==='workplace-options'?{...options,refetch:()=>{}}:{data:undefined,isFetching:false};},useQueryClient:()=>({removeQueries:q=>removed.push(q)})},
 '@/api/access':{managementApi:{workplaceOptions:async signal=>({signal})}},'@/api/people':{peopleApi:{}},
 './UsersPanel':{AccessError:'AccessError'},'./FieldError':{FieldError:'FieldError',fieldAttributes:()=>({})},
 };
 const {EmployeeProfileFields}=loadDependency('../src/components/access/EmployeeProfileFields.tsx',fileURLToPath(import.meta.url),boundaries);
 const nodes=(n,out=[])=>{if(Array.isArray(n))n.forEach(x=>nodes(x,out));else if(n?.props){out.push(n);nodes(n.props.children,out);}return out;};
 return {queries,removed,render(user,extra={}){pointer=0;queries.length=0;effects.length=0;const patches=[];const result=nodes(EmployeeProfileFields({value:user,disabled:false,onChange:p=>patches.push(p),...extra}));for(const effect of effects)effect();return {nodes:result,patches,select:name=>result.find(n=>n.type==='Select'&&n.props['aria-label']===name)};},setOptions:v=>{options=v;},block:()=>{blocked=true;},revoke:()=>{permission=false;}};
}
test('new account loads capability without claiming unsupported while options are pending; existing old server stays unsupported',()=>{
 const h=formHarness();const user={...userChange(account,{}).user,id:null};
 let form=h.render(user);assert.equal(h.queries.find(q=>q.queryKey[1]==='workplace-options').enabled,true);
 assert.ok(form.select('НГДУ места работы'));assert.equal(form.select('НГДУ места работы').props.disabled,true);
 assert.equal(form.nodes.some(n=>n.props?.message?.includes('в этой версии сервера')),false);
 form=h.render({...user,id:'23'});assert.equal(h.queries.find(q=>q.queryKey[1]==='workplace-options').enabled,false);assert.ok(form.nodes.some(n=>n.props?.message?.includes('в этой версии сервера')));
});
test('workplace form emits only profile changes, filters exact pair and preserves saved names through failures and revoke',()=>{
 const h=formHarness(),saved={...profile.workplace,reference:{ngdu_id:'0',department_id:'-7'},reference_names:{ngdu:'Сохранённое НГДУ',department:'Сохранённый ЦДНГ'}};
 const user=userChange(account,{profile:{...profile,workplace:saved}}).user;
 const data={ngdus:[{id:'0',name:'НГДУ'},{id:'-2',name:'НГДУ'}],departments:[{id:'-7',name:'Цех'},{id:'8',name:'Другой'}],pairs:[{ngdu_id:'0',department_id:'-7'},{ngdu_id:'-2',department_id:'8'}]};
 h.setOptions({isSuccess:true,isFetching:false,isError:false,data});let form=h.render(user,{savedWorkplace:saved});
 assert.deepEqual(form.select('ЦДНГ места работы').props.options.map(o=>o.value),['-7']);
 assert.match(form.select('НГДУ места работы').props.options[0].label,/ID 0/);
 form.select('НГДУ места работы').props.onChange('-2');assert.deepEqual(Object.keys(form.patches[0]),['profile']);assert.deepEqual(form.patches[0].profile.workplace.reference,{ngdu_id:'-2',department_id:null});assert.equal(form.patches[0].profile.manager_id,null);
 h.setOptions({isSuccess:false,isFetching:false,isError:true,error:{isAxiosError:true,response:{status:500}},data});form=h.render(user,{savedWorkplace:saved});assert.equal(form.select('НГДУ места работы').props.disabled,true);assert.equal(form.select('НГДУ места работы').props.options[0].label,'Сохранённое НГДУ');assert.equal(form.patches.length,0);
 h.setOptions({isSuccess:false,isFetching:false,isError:true,error:{isAxiosError:true,response:{status:403}},data});form=h.render(user,{savedWorkplace:saved});assert.equal(h.removed.length,1);assert.equal(form.select('НГДУ места работы').props.options.length,1);assert.equal(form.patches.length,0);
 form=h.render(user,{savedWorkplace:saved});assert.equal(h.queries.find(q=>q.queryKey[1]==='workplace-options').enabled,false,'403 must not restart the removed private query');
 h.block();form=h.render(user,{savedWorkplace:saved});assert.equal(h.queries.find(q=>q.queryKey[1]==='workplace-options').enabled,false);
});

test('write DTO allowlist strips unknown nested reference fields',()=>{
 const result=userChange(account,{profile:{...profile,workplace:{...profile.workplace,reference:{ngdu_id:'0',department_id:null,organization_scope:{kind:'organization'},reference_names:{ngdu:'Forged'}}}}}).user;
 assert.deepEqual(result.profile.workplace.reference,{ngdu_id:'0',department_id:null});
});

test('a newly chosen canonical label survives options refetch without retaining the private option list',()=>{
 const h=formHarness(),user=userChange(account,{profile:{...profile,workplace:{...profile.workplace,reference:null}}}).user;
 h.setOptions({isSuccess:true,isFetching:false,isError:false,data:{ngdus:[{id:'-2',name:'Новое НГДУ'}],departments:[],pairs:[]}});
 let form=h.render(user);form.select('НГДУ места работы').props.onChange('-2');const changed={...user,...form.patches[0]};
 h.setOptions({isSuccess:false,isFetching:true,isError:false});form=h.render(changed);
 assert.deepEqual(form.select('НГДУ места работы').props.options,[{value:'-2',label:'Новое НГДУ'}]);assert.equal(form.patches.length,0);
});

test('workplace transport uses its separate endpoint with cancellation and no-store',async()=>{
 const calls=[];const boundaries={'./client':{apiClient:{get:async(url,config)=>{calls.push({url,config});return {data:{ngdus:[],departments:[],pairs:[]}};}}}};
 const {managementApi}=loadDependency('../src/api/access.ts',fileURLToPath(import.meta.url),boundaries),signal=new AbortController().signal;
 assert.deepEqual(await managementApi.workplaceOptions(signal),{ngdus:[],departments:[],pairs:[]});
 assert.deepEqual(calls,[{url:'/api/v1/auth/workplace-options',config:{signal,headers:{'Cache-Control':'no-store'}}}]);
});

test('explicit clear focuses enabled NGDU or named block fallback and clears stale reset status; renders never focus',()=>{
 const h=formHarness(),user=userChange(account,{profile:{...profile,workplace:{...profile.workplace,reference:{ngdu_id:'0',department_id:'-7'}}}}).user;
 h.setOptions({isSuccess:true,isFetching:false,isError:false,data:{ngdus:[{id:'0',name:'НГДУ'},{id:'-2',name:'Другое'}],departments:[],pairs:[]}});
 let form=h.render(user),focused=[];
 assert.ok(form.select('НГДУ места работы').ref);
 form.select('НГДУ места работы').ref.current={focus:()=>focused.push('ngdu')};
 form.nodes.find(n=>n.type==='section'&&n.props.className==='workplace-reference').ref.current={focus:()=>focused.push('block')};
 form.select('НГДУ места работы').props.onChange('-2');const changed={...user,...form.patches.at(-1)};form=h.render(changed);
 assert.ok(form.nodes.some(n=>n.props.role==='status'&&String(n.props.children).includes('сброшен')));assert.deepEqual(focused,[]);
 form.nodes.find(n=>n.type==='Button'&&n.props.children==='Очистить привязку').props.onClick();assert.deepEqual(focused,['ngdu']);
 form=h.render({...changed,...form.patches.at(-1)});assert.equal(form.nodes.some(n=>n.props.role==='status'&&String(n.props.children).includes('сброшен')),false);assert.deepEqual(focused,['ngdu']);
 h.setOptions({isSuccess:false,isFetching:false,isError:true,error:{isAxiosError:true,response:{status:500}}});form=h.render(user);
 form.nodes.find(n=>n.type==='Button'&&n.props.children==='Очистить привязку').props.onClick();assert.deepEqual(focused,['ngdu','block']);
});

test('personal controls keep legacy fallback and typed invalid birth date reaches validation instead of silently saving previous date',()=>{
 const h=formHarness(),user=userChange(account,{profile:{...profile,first_name:null,last_name:null,middle_name:null,birth_date:'1980-01-01'}}).user;
 let form=h.render(user,{savedName:'Старое ФИО'});
 assert.ok(form.nodes.some(n=>n.type==='p'&&JSON.stringify(n.props.children).includes('Старое ФИО')));
 const first=form.nodes.find(n=>n.type==='Input'&&n.props['aria-label']==='Имя');
 first.props.onChange({target:{value:'Иван'}});assert.equal(form.patches.at(-1).name,'Иван');
 const picker=form.nodes.find(n=>n.type==='DatePicker');assert.equal(picker.props.preserveInvalidOnBlur,true);
 picker.props.onBlur({target:{value:'31.02.2000'}});const patch=form.patches.at(-1);
 assert.equal(patch.profile.birth_date,'2000-02-31');assert.equal(Object.hasOwn(patch,'name'),false);
 assert.throws(()=>validateUserChange({...user,...patch},''),e=>e.field==='birth_date');
 picker.props.onBlur({target:{value:'29.02.2000'}});assert.equal(form.patches.at(-1).profile.birth_date,'2000-02-29');
 picker.props.onChange(null);assert.equal(form.patches.at(-1).profile.birth_date,null);
});

test('contract-valid early years and leap dates display and roundtrip without a century substitution',()=>{
 const h=formHarness();
 for(const birth_date of ['0001-01-01','0099-12-31','0100-03-01','0004-02-29','2000-02-29']){
  assert.doesNotThrow(()=>validateUserChange({...userChange(account,{}).user,profile:{...profile,birth_date}},''));
  const form=h.render(userChange(account,{profile:{...profile,birth_date}}).user);
  const picker=form.nodes.find(n=>n.type==='DatePicker');assert.equal(picker.props.value.format('YYYY-MM-DD'),birth_date);
  picker.props.onChange(picker.props.value);assert.equal(form.patches.at(-1).profile.birth_date,birth_date);
  picker.props.onBlur({target:{value:picker.props.value.format('DD.MM.YYYY')}});assert.equal(form.patches.at(-1).profile.birth_date,birth_date);
 }
});

test('employee editor omits manager assignment and its reads, while unrelated form changes preserve saved manager identity',()=>{
 const h=formHarness(),user=userChange(account,{profile:{...profile,manager_id:'9007199254740993',workplace:{...profile.workplace,reference:{ngdu_id:'0',department_id:null}}}}).user;
 h.setOptions({isSuccess:true,isFetching:false,isError:false,data:{ngdus:[{id:'0',name:'НГДУ'}],departments:[],pairs:[]}});
 const form=h.render(user);
 assert.equal(form.select('Руководитель'),undefined);
 assert.equal(h.queries.some(q=>q.queryKey[0]==='people'),false);
 const text=JSON.stringify(form.nodes.map(n=>n.props.children));
 for(const removed of ['Рабочая принадлежность описывает сотрудника','Не связано со справочником','В структуре используются','Предыдущие руководители','Следующие руководители'])assert.equal(text.includes(removed),false,removed);
 assert.ok(text.includes('ЦДНГ можно не выбирать'));assert.ok(text.includes('Очистить привязку'));
 form.nodes.find(n=>n.type==='Input'&&n.props['aria-label']==='Должность').props.onChange({target:{value:'Новая должность'}});
 form.nodes.find(n=>n.type==='Input'&&n.props['aria-label']==='Имя').props.onChange({target:{value:'Иван'}});
 form.nodes.find(n=>n.type==='DatePicker').props.onChange(null);
 form.select('НГДУ места работы').props.onChange(undefined);
 form.nodes.find(n=>n.type==='Button'&&n.props.children==='Очистить привязку').props.onClick();
 assert.equal(form.patches.length,5);for(const patch of form.patches)assert.equal(patch.profile.manager_id,'9007199254740993');
 assert.equal(user.profile.manager_id,'9007199254740993');
});
