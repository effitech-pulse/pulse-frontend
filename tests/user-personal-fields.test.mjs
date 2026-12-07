import test from 'node:test';
import assert from 'node:assert/strict';
import * as draft from '../src/lib/accessDraft.ts';
const profile={revision:'2',job_title:null,manager_id:null,workplace:{organization:null,division:null,department:null}};
const account={access_id:'23',access_revision:'4',login:'worker',name:'Сохранённое ФИО',active:true,role_ids:[],group_ids:[],profile};
test('additive personal data preserves omitted legacy keys and explicit null; write normalization keeps date and trims Unicode name parts',()=>{
 const legacy=draft.userChange(account,{}).user;assert.equal(Object.hasOwn(legacy.profile,'first_name'),false);assert.equal(legacy.name,'Сохранённое ФИО');
 const source={...profile,first_name:'  Әнвәр ',last_name:' Аль- Хаким ',middle_name:null,birth_date:'1985-02-28'};
 const next=draft.userChange(account,{profile:source}).user;
 assert.deepEqual([next.profile.first_name,next.profile.last_name,next.profile.middle_name,next.profile.birth_date],['Әнвәр','Аль- Хаким',null,'1985-02-28']);
 assert.equal(draft.personalDisplayName(source),'Аль- Хаким Әнвәр');assert.equal(source.first_name,'  Әнвәр ');
});
test('part edits compose name and clearing every part restores saved fallback; unrelated fields retain saved name',()=>{
 const user=draft.userChange(account,{}).user;
 const changed=draft.changePersonalFields(user,{first_name:'Иван',last_name:'Иванов'},account.name);
 assert.equal(changed.name,'Иванов Иван');
 const cleared=draft.changePersonalFields({...user,...changed},{first_name:null,last_name:null,middle_name:null},account.name);
 assert.equal(cleared.name,'Сохранённое ФИО');
 const dated=draft.changePersonalFields(user,{birth_date:'1980-01-01'},account.name);assert.equal(Object.hasOwn(dated,'name'),false);
});
test('birth date requires exact real calendar date and cannot be future; new structured employee requires first name with field focus',()=>{
 const user=draft.userChange(account,{}).user;
 for(const birth_date of ['0000-01-01','2023-02-29','31.02.2020','9999-01-01','2020-1-01'])assert.throws(()=>draft.validateUserChange({...user,profile:{...profile,birth_date}},''),e=>e.field==='birth_date',birth_date);
 assert.doesNotThrow(()=>draft.validateUserChange({...user,profile:{...profile,birth_date:'2000-02-29'}},''));
 assert.throws(()=>draft.validateUserChange({...user,id:null,profile:{...profile,revision:'0',first_name:null,last_name:null,middle_name:null,birth_date:null}},'long-private-password'),e=>e.field==='first_name');
 assert.doesNotThrow(()=>draft.validateUserChange({...user,profile:{...profile,first_name:null,last_name:null,middle_name:null,birth_date:null}},''));
});

test('birth date edits invalidate an accepted preview and cannot reuse its apply receipt',()=>{
 const user=draft.userChange(account,{}).user;let state=draft.createDraft({user},0);
 state=draft.acceptPreview(state,{fingerprint:'before',graph_revision:'1',actor_epoch:'1'},draft.previewTicket(state),0);
 assert.equal(draft.applyReceipt(state,0).fingerprint,'before');
 state=draft.updateDraft(state,{user:{...user,...draft.changePersonalFields(user,{birth_date:'1980-01-01'},account.name)}});
 assert.equal(state.preview,null);assert.throws(()=>draft.applyReceipt(state,0));
});

test('stable managed profile server errors reveal only the matching personal field; generic legacy errors stay generic',()=>{
 for(const field of ['first_name','last_name','middle_name','birth_date']){const error=draft.serverUserFieldError(422,{code:'validation_error',message:`profile_${field}_invalid`});assert.equal(error.field,field);assert.doesNotMatch(error.message,/profile_/);}
 assert.equal(draft.serverUserFieldError(422,{code:'validation_error',message:'profile_name_mismatch'}).field,'first_name');
 assert.equal(draft.serverUserFieldError(409,{code:'validation_error',message:'profile_birth_date_invalid'}),null);
 assert.equal(draft.serverUserFieldError(422,{code:'validation_error',message:'Некорректный профиль сотрудника'}),null);
});

test('hidden nonnull manager identity survives personal changes, workplace clear and preview/apply receipt',()=>{
 const user=draft.userChange({...account,profile:{...profile,manager_id:'9007199254740993'}},{}).user;
 const personal={...user,...draft.changePersonalFields(user,{first_name:'Иван',birth_date:'1980-01-01'},account.name)};
 const cleared={...personal,profile:{...personal.profile,workplace:{...personal.profile.workplace,reference:null}}};
 let state=draft.updateDraft(draft.createDraft({user},0),{user:cleared});
 const ticket=draft.previewTicket(state);assert.equal(JSON.parse(ticket.change).user.profile.manager_id,'9007199254740993');
 state=draft.acceptPreview(state,{fingerprint:'keep-manager',graph_revision:'1',actor_epoch:'1'},ticket,0);
 assert.equal(draft.applyReceipt(state,0).change.user.profile.manager_id,'9007199254740993');
});
