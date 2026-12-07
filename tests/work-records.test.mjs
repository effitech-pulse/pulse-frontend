import test from 'node:test';
import assert from 'node:assert/strict';
import {WorkDraftController} from '../src/lib/workRecordDraft.ts';
const row={row_key:'r1',action:'create',intent:'historical_fact',well_id:'9007199254740993',expected_well_revision:'2',expected_revision:'0',source_namespace:'manual:1',source_record_key:'stable',kind:'maintenance',description:'Работа',started_on:null,completed_on:null,duration_hours:'0',reason:''};
const preview={id:'9007199254740994',digest:'digest',commands:{schema_version:'work-history-v1',rows:[row]},work_diff:[],passport_diff:[],issues:[],changed_count:1,unchanged_count:0,expires_at:'2099-01-01T00:00:00Z',generation:'1'};
test('testWorkRetryKeepsUuidAndRejectsLateEpoch: lost response preserves exact tuple and pending latch',async()=>{
 const owner=new WorkDraftController();owner.begin([row]);await owner.prepare(async()=>preview);
 const calls=[];await owner.commit(async input=>{calls.push(input);throw Object.assign(new Error('lost'),{response:{status:503}});},true);
 assert.equal(owner.state.unknown,true);assert.equal(owner.state.preview,preview);assert.ok(owner.state.key);
 owner.begin([{...row,description:'must not replace unknown operation'}]);assert.equal(owner.state.rows[0].description,'Работа');
 await owner.commit(async input=>{calls.push(input);return {id:'receipt',rows:[]};},true);
 assert.deepEqual(calls[0],calls[1]);assert.equal(owner.state.receipt.id,'receipt');
});
test('late prepare is discarded after private reset, including file and receipt',async()=>{
 const owner=new WorkDraftController();owner.begin([row]);let done;const pending=owner.prepare(()=>new Promise(resolve=>{done=resolve;}));
 owner.reset();done(preview);await pending;assert.equal(owner.state.preview,null);assert.deepEqual(owner.state.rows,[]);assert.equal(owner.state.file,null);
});
test('409 retains draft and explicit null until explicit reread; edits cannot release gate',async()=>{
 const owner=new WorkDraftController();owner.begin([{...row,result:null}]);await owner.prepare(async()=>preview);
 await owner.commit(async()=>{throw Object.assign(new Error('conflict'),{response:{status:409}});},true);
 assert.equal(owner.state.conflict,true);assert.equal(owner.state.rows[0].result,null);assert.equal(owner.state.key,null);
 owner.edit([{...owner.state.rows[0],description:'Исправлено'}]);let requested=false;await owner.prepare(async()=>{requested=true;return preview;});assert.equal(requested,false);
 owner.reread([{...owner.state.rows[0],expected_well_revision:'3'}]);await owner.prepare(async()=>preview);assert.equal(owner.state.conflict,false);assert.equal(owner.state.rows[0].result,null);
});
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency as loadActualDependency} from './load-dependency.mjs';
const loadDependency=(id,parent,boundaries={})=>loadActualDependency(id,parent,{'react-router-dom':{useSearchParams:()=>[new URLSearchParams()],useLocation:()=>({pathname:'/wells/7',search:'',hash:'',state:null}),useNavigate:()=>()=>{}},...boundaries});
import {toWorkChangeSet,workPreviewRows,PASSPORT_PRESERVED} from '../src/lib/workRecordDraft.ts';
const fixture=name=>JSON.parse(readFileSync(new URL(`./fixtures/work-records/${name}.json`,import.meta.url),'utf8'));
const ui=()=>loadDependency('@/components/work-records/WorkRecordPreview',new URL('../src/components/work-records/WorkRecordPreview.tsx',import.meta.url).pathname);
test('testWorkVoidShowsPassportPreserved: real receipt and voided detail preserve exact warning',()=>{
 const {WorkRecordReceipt,WorkRecordDetails}=ui();const receipt=fixture('apply-receipt');receipt.rows[0].passport_preserved=true;receipt.rows[0].work.state='voided';
 const html=renderToStaticMarkup(React.createElement(WorkRecordReceipt,{receipt,onBack:()=>{}}));assert.ok(html.includes(PASSPORT_PRESERVED));assert.match(html,/Квитанция операции/);assert.match(html,/та же операция/);
 const detail=renderToStaticMarkup(React.createElement(WorkRecordDetails,{record:receipt.rows[0].work}));assert.ok(detail.includes(PASSPORT_PRESERVED));
});
test('all invalid rows remain visible without diff and cannot be announced as no-op',()=>{
 const {WorkRecordPreview}=ui();const invalid={...preview,commands:{schema_version:'work-history-v1',rows:[row,{...row,row_key:'bad2'}]},changed_count:0,unchanged_count:0,issues:[{row_key:'r1',field:'reason',severity:'error',code:'required',message:'Укажите причину'},{row_key:'bad2',field:'meta.correction_reason',severity:'error',code:'required',message:'Заполните meta.correction_reason'}]};
 assert.equal(workPreviewRows(invalid).length,2);
 const html=renderToStaticMarkup(React.createElement(WorkRecordPreview,{preview:invalid,busy:false,unknown:false,onCommit:()=>assert.fail('invalid cannot commit'),onBack:()=>{}}));
 assert.match(html,/data-row-key="r1"/);assert.match(html,/data-row-key="bad2"/);assert.match(html,/meta.correction_reason/);assert.doesNotMatch(html,/Все значения совпадают|Получить квитанцию/);assert.match(html,/disabled=""[^>]*><span>Исправьте ошибки/);
});
test('M09 full diff gate disables acknowledgement and commit; real full diff retains both installations and all work fields',()=>{
 const {WorkRecordPreview,WorkFullDiff}=ui(),actual=fixture('apply-preview');
 const html=renderToStaticMarkup(React.createElement(WorkRecordPreview,{preview:actual,busy:false,unknown:false,onCommit:()=>{},onBack:()=>{}}));assert.match(html,/Раскрыть полный diff/);assert.match(html,/<input(?=[^>]*type="checkbox")(?=[^>]*disabled="")[^>]*>/);assert.match(html,/disabled=""[^>]*><span>Сохранить обе части/);
 const full=renderToStaticMarkup(React.createElement(WorkFullDiff,{diff:actual.work_diff[0]}));for(const label of ['Описание','Длительность','Начало','Окончание','Исполнитель','Результат','Документ'])assert.match(full,new RegExp(label));
});
test('redacted detail excludes equipment IDs and snapshot links while zero remains known',()=>{
 const {WorkRecordDetails}=ui();const record=fixture('redacted-detail');record.duration_hours='0';
 const html=renderToStaticMarkup(React.createElement(WorkRecordDetails,{record}));assert.match(html,/Сведения об оборудовании недоступны/);assert.doesNotMatch(html,/installation_id|component_id|Снимок исходной замены|href=/);assert.match(html,/>0</);
});
test('exact IDs, unknown date, duration zero and omitted/clear patches survive wire normalization',()=>{
 const command=toWorkChangeSet([{...row,action:'correct',work_id:'9223372036854775807',reason:'',result:null}]);assert.equal(command.rows[0].well_id,'9007199254740993');assert.equal(command.rows[0].started_on,null);assert.equal(command.rows[0].duration_hours,'0');assert.equal(command.rows[0].result,null);assert.equal(Object.hasOwn(command.rows[0],'performer'),false);
 for(const id of [9007199254740992,'0','01','9223372036854775808'])assert.throws(()=>toWorkChangeSet([{...row,well_id:id}]));
});
test('blank correction reason does not block actual form prepare and applied physical fields stay locked',()=>{
 const {WorkRecordEditor}=loadDependency('@/components/work-records/WorkRecordEditor',new URL('../src/components/work-records/WorkRecordEditor.tsx',import.meta.url).pathname);const original=fixture('detail');
 const html=renderToStaticMarkup(React.createElement(WorkRecordEditor,{row:{...row,action:'correct',work_id:original.id},original,canEquipment:true,busy:false,blocked:false,issues:[],onChange:()=>{},onCheck:()=>{},onBack:()=>{}}));assert.match(html,/Причина исправления/);assert.doesNotMatch(html,/id="work-reason"[^>]*required/);assert.match(html,/>Проверить исправление/);assert.match(html,/Исходная замена · только чтение/);
});
test('single pending latch excludes concurrent commits; private boundary discards durable late reply',async()=>{
 let current=true;const owner=new WorkDraftController(()=>current);owner.begin([row]);await owner.prepare(async()=>preview);let done,calls=0;
 const first=owner.commit(()=>{calls++;return new Promise(resolve=>{done=resolve;});},true);await owner.commit(async()=>{calls++;return {id:'wrong'};},true);assert.equal(calls,1);
 current=false;done({id:'late',rows:[]});await first;assert.equal(owner.state.receipt,null);owner.reset();assert.equal(owner.state.preview,null);assert.equal(owner.state.pending,'');
});
test('409 new prepare cannot accidentally replay old commit tuple after reread',async()=>{
 const owner=new WorkDraftController();owner.begin([row]);await owner.prepare(async()=>preview);let oldInput;
 await owner.commit(async input=>{oldInput=input;throw Object.assign(new Error('conflict'),{response:{status:409}});},true);
 owner.reread(owner.state.rows);await owner.prepare(async()=>({...preview,id:'new-preview',digest:'new-digest'}));let next;
 await owner.commit(async input=>{next=input;return {id:'new-receipt',rows:[]};},false);
 assert.equal(next.preview_id,'new-preview');assert.equal(next.digest,'new-digest');assert.notEqual(next.idempotency_key,oldInput.idempotency_key);
});
test('consumed preview recovers only server-authorized exact receipt and forbids new prepare/key',async()=>{
 const owner=new WorkDraftController();owner.begin([row]);await owner.prepare(async()=>preview);
 await owner.recoverPreview(async()=>{throw {response:{status:410,data:{code:'preview_consumed',detail:{receipt_id:'9007199254740997'}}}};});
 assert.equal(owner.state.recoveryReceiptId,'9007199254740997');assert.equal(owner.state.consumed,true);assert.equal(owner.state.key,null);
 owner.begin([{...row,description:'must not start'}]);assert.equal(owner.state.rows[0].description,'Работа');let prepared=false;await owner.prepare(async()=>{prepared=true;return preview;});assert.equal(prepared,false);
 await owner.recoverReceipt(async()=>({id:'9007199254740997',rows:[]}));assert.equal(owner.state.receipt.id,'9007199254740997');assert.equal(owner.state.consumed,false);
});
test('unknown commit retry freezes acknowledgement too; 403 recovery removes all private payload',async()=>{
 const owner=new WorkDraftController();owner.begin([row]);await owner.prepare(async()=>preview);let input;
 await owner.commit(async value=>{input=value;throw new Error('network');},true);await owner.commit(async value=>{assert.deepEqual(value,input);throw {response:{status:403}};},false);
 assert.deepEqual(owner.state.rows,[]);assert.equal(owner.state.preview,null);assert.equal(owner.state.key,null);assert.equal(owner.state.file,null);
});
test('expired preview GET cannot erase an unknown commit tuple; exact retry still resolves receipt',async()=>{
 const owner=new WorkDraftController();owner.begin([row]);await owner.prepare(async()=>preview);const key=owner.state.key;
 await owner.commit(async()=>{throw new Error('lost');},true);await owner.recoverPreview(async()=>{throw {response:{status:410,data:{code:'preview_expired'}}};});
 assert.equal(owner.state.unknown,true);assert.equal(owner.state.key,key);assert.equal(owner.state.preview,preview);
 await owner.commit(async input=>{assert.equal(input.idempotency_key,key);return {id:'original',rows:[]};},false);assert.equal(owner.state.receipt.id,'original');
});
test('passport entry point includes derived work in the same expanded physical preview without a second commit',()=>{
 const actual=fixture('apply-preview');const hooks={...React,useEffect:()=>{},useRef:()=>({current:null}),useState:initial=>[typeof initial==='boolean'?true:typeof initial==='function'?initial():initial,()=>{}]};
 const {EquipmentPassportPreview}=loadDependency('@/components/equipment/EquipmentPassportPreview',new URL('../src/components/equipment/EquipmentPassportPreview.tsx',import.meta.url).pathname,{'react':hooks});
 const html=renderToStaticMarkup(React.createElement(EquipmentPassportPreview,{preview:{id:actual.id,digest:actual.digest,expires_at:'2099-01-01T00:00:00Z',commands:{schema_version:'equipment-passport-v1',rows:[actual.commands.rows[0].replacement]},diff:actual.passport_diff,issues:[],changed_count:1,unchanged_count:0,work_diff:actual.work_diff},busy:false,ambiguous:false,isImport:false,onCommit:()=>{},onBack:()=>{}}));
 assert.match(html,/Одна операция для паспорта и записи работы/);assert.match(html,/Описание/);assert.match(html,/Ремонт/);assert.match(html,/Номинальный напор/);assert.match(html,/Изготовитель/);assert.match(html,/1000000000/);
});
test('extra archive controls have stable accessible labels and inline targets for all field groups',()=>{
 const {WorkRecordEditor}=loadDependency('@/components/work-records/WorkRecordEditor',new URL('../src/components/work-records/WorkRecordEditor.tsx',import.meta.url).pathname);const issues=['kind','reason','source_namespace','equipment.old_model'].map(field=>({row_key:'r1',field,severity:'error',code:'invalid',message:`Ошибка ${field}`}));
 const html=renderToStaticMarkup(React.createElement(WorkRecordEditor,{row:{...row,equipment:{slot:'pump'}},canEquipment:true,busy:false,blocked:false,issues,onChange:()=>{},onCheck:()=>{},onBack:()=>{}}));
 for(const id of ['work-equipment-old_model','work-equipment-old_serial','work-equipment-new_model','work-equipment-new_serial','work-source_namespace','work-source_record_key','work-equipment-link'])assert.match(html,new RegExp(`id="${id}"`));
 assert.match(html,/Ошибка kind/);assert.match(html,/Ошибка source_namespace/);assert.match(html,/Ошибка equipment.old_model/);
});
test('work event history renders actual provenance.rows array from backend contract',()=>{
 const event=fixture('history')[0];event.provenance.rows=[{row_key:'work:37',sheet:'works',index:38}];
 const table={state:{query:{version:1,filters:[],sort:[]},setQuery:()=>{}},data:{items:[],next_cursor:null},pagination:{},isFetching:false,isError:false,refreshDisabled:false,refresh:()=>{}};
 const {WorkRecordHistory}=loadDependency('@/components/work-records/WorkRecordHistory',new URL('../src/components/work-records/WorkRecordHistory.tsx',import.meta.url).pathname,{'react':{...React,useCallback:fn=>fn,useState:()=>[event,()=>{}]},'@/hooks/useServerTable':{useServerTable:()=>table},'@/components/common/PulseTable':{PulseTable:()=>null}});
 const html=renderToStaticMarkup(React.createElement(WorkRecordHistory,{workId:'1',wellId:'1',canExport:false,busy:false,onExport:()=>{},onBack:()=>{},onFailure:()=>{}}));assert.match(html,/works · 38 · work:37/);
});
test('passport receipt consumes actual additive work_rows WorkRecord array without wrapper',()=>{
 const actual=fixture('apply-receipt');const receipt={...actual.passport,work_rows:[fixture('detail')]};
 const {EquipmentPassportPanel}=loadDependency('@/components/equipment/EquipmentPassportPanel',new URL('../src/components/equipment/EquipmentPassportPanel.tsx',import.meta.url).pathname,{'react':{...React,useReducer:()=>[{rows:[],version:0,preview:null,receipt,idempotencyKey:null,conflict:false},()=>{}]},'@/auth/AuthProvider':{useAuth:()=>({mode:'local',principal:{mechanism:'session',access_model:'rbac_v1'},privateEpoch:3,privateBlocked:false,can:key=>key==='equipment_passports.read',capturePrivate:()=>({current:()=>true})})},'@tanstack/react-query':{useQueryClient:()=>({}),useQuery:options=>({data:options.queryKey[0]==='equipment-passport'?{slots:[],revision:'1',well_revision:'1',provenance:[]}:{archived_at:null}})}});
 const html=renderToStaticMarkup(React.createElement(EquipmentPassportPanel,{wellId:'1'}));assert.match(html,/Работы · сохранены той же операцией/);assert.match(html,/Работа 1 · редакция 1/);assert.match(html,/Ремонт/);
});
