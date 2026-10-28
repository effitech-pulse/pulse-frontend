import { Alert, Button, DatePicker, Input, Select, Space, type RefSelectProps } from 'antd';
import axios from 'axios';
import dayjs from 'dayjs';
import {changePersonalFields, currentUtcDate, personalDisplayName, validBirthDate} from '@/lib/accessDraft';
import { managementApi } from '@/api/access';
import type { Workplace } from '@/api/people';
import { workplaceNgdu, workplaceSupported } from '@/lib/workplace';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { peopleApi } from '@/api/people';
import type { UserChange } from '@/api/access';
import { useAuth } from '@/auth/AuthProvider';
import type { AccessFieldError } from '@/lib/accessDraft';
import { FieldError, fieldAttributes } from './FieldError';
import { AccessError } from './UsersPanel';
export function EmployeeProfileFields({ value, onChange, disabled, fieldError, savedWorkplace, savedName }: { value: UserChange; onChange: (patch: Partial<UserChange>) => void; disabled: boolean; fieldError?: AccessFieldError; savedWorkplace?: Workplace; savedName?: string }) {
 const {privateEpoch, privateBlocked, can} = useAuth();
 const [search,setSearch]=useState('');
 const [history,setHistory]=useState<string[]>([]);
 const p=value.profile;
 // Numeric setters preserve years 0001–0099 that native string parsing maps to 1901–1999.
 const birthdayParts=p?.birth_date && validBirthDate(p.birth_date)?p.birth_date.split('-').map(Number):null;
 const birthdayValue=birthdayParts?dayjs('2000-01-01').year(birthdayParts[0]).month(birthdayParts[1]-1).date(birthdayParts[2]):null;
 const queryClient=useQueryClient();
 const [announcement,setAnnouncement]=useState('');
 const workplaceNgduRef=useRef<RefSelectProps>(null);
 const workplaceBlockRef=useRef<HTMLElement>(null);
 const [forbiddenEpoch,setForbiddenEpoch]=useState<number>();
 const [selection,setSelection]=useState<{epoch:number;ngdu_id:string;department_id:string|null;ngdu:string;department:string|null}>();
 const forbidden=forbiddenEpoch===privateEpoch;
 const optionsKey=['access','workplace-options',privateEpoch];
 const writable=!disabled&&!privateBlocked&&(can('users.create')||can('users.update'));
 const workplace=useQuery({queryKey:optionsKey,queryFn:({signal})=>managementApi.workplaceOptions(signal),enabled:!!p&&writable&&!forbidden&&(value.id===null||Object.hasOwn(p.workplace,'reference')),retry:false});
 const status=forbidden?403:axios.isAxiosError(workplace.error)?workplace.error.response?.status:undefined;
 useEffect(()=>{if(status===403&&!forbidden){setForbiddenEpoch(privateEpoch);queryClient.removeQueries({queryKey:['access','workplace-options',privateEpoch],exact:true});}},[status,forbidden,privateEpoch,queryClient]);
 const unsupported=!!p&&((value.id!==null&&!workplaceSupported(true,p.workplace,false))||[404,405,501].includes(status??0));
 const ready=writable&&workplace.isSuccess&&!workplace.isFetching&&!workplace.isError&&!forbidden&&!unsupported;
 const ref=p?.workplace.reference;
 const data=ready?workplace.data:undefined;
 const labels=(items:{id:string;name:string}[])=>items.map(item=>({value:item.id,label:items.some(other=>other.id!==item.id&&other.name===item.name)?`${item.name} · ID ${item.id}`:item.name}));
 const ngdus=labels(data?.ngdus??[]);
 const departments=labels(data?.departments.filter(d=>data.pairs.some(pair=>pair.ngdu_id===ref?.ngdu_id&&pair.department_id===d.id))??[]).map(d=>({...d,label:`${d.label} · ${data?.ngdus.find(n=>n.id===ref?.ngdu_id)?.name??`ID ${ref?.ngdu_id}`}`}));
 const chosen=ref&&selection?.epoch===privateEpoch&&selection.ngdu_id===ref.ngdu_id?selection:undefined;
 const saved=ref&&savedWorkplace?.reference?.ngdu_id===ref.ngdu_id?savedWorkplace:undefined;
 if(ref&&!ngdus.some(n=>n.value===ref.ngdu_id))ngdus.unshift({value:ref.ngdu_id,label:chosen?.ngdu??saved?.reference_names?.ngdu??p?.workplace.reference_names?.ngdu??`ID ${ref.ngdu_id}`});
 if(ref?.department_id!=null&&!departments.some(d=>d.value===ref.department_id))departments.unshift({value:ref.department_id,label:(chosen?.department_id===ref.department_id?chosen.department:null)??(saved?.reference?.department_id===ref.department_id?saved.reference_names?.department:null)??p?.workplace.reference_names?.department??`ID ${ref.department_id}`});
 const updateReference=(reference:Workplace['reference'])=>{
  setAnnouncement('');
  if(reference){
   const ngdu=data?.ngdus.find(n=>n.id===reference.ngdu_id)?.name??chosen?.ngdu??saved?.reference_names?.ngdu??`ID ${reference.ngdu_id}`;
   const department=reference.department_id===null?null:data?.departments.find(d=>d.id===reference.department_id)?.name??`ID ${reference.department_id}`;
   setSelection({epoch:privateEpoch,...reference,ngdu,department});
  }else setSelection(undefined);
  if(p)onChange({profile:{...p,workplace:{...p.workplace,reference}}});
 };
 const clearReference=()=>{
  updateReference(null);
  if(ready)workplaceNgduRef.current?.focus();
  else workplaceBlockRef.current?.focus();
 };
 const selected=useQuery({queryKey:['people','manager',privateEpoch,p?.manager_id],queryFn:()=>peopleApi.get(p!.manager_id!),enabled:!!p?.manager_id&&!privateBlocked,retry:false});
 const page=useQuery({queryKey:['people','manager-options',privateEpoch,search,history.at(-1)],queryFn:()=>peopleApi.list({search,include_inactive:true,limit:25,cursor:history.at(-1)}),enabled:!!p&&!disabled&&!privateBlocked,retry:false});
 const options=page.data?.items.filter(person=>person.id!==value.id).map(person=>({value:person.id,label:`${person.name}${person.active?'':' · Учётная запись отключена'}`}))??[];
 if(p?.manager_id&&!options.some(option=>option.value===p.manager_id))options.unshift({value:p.manager_id,label:selected.data?`${selected.data.name}${selected.data.active?'':' · Учётная запись отключена'}`:`ID ${p.manager_id}`});
 return <><p className="access-note">Рабочая принадлежность описывает сотрудника и не назначает права доступа.</p>
 <section className="access-form user-editor-field-group" aria-label="Персональные данные"><h3>Персональные данные</h3>
 {p ? <>
 {!personalDisplayName(p) && (savedName ?? value.name) && <p className="access-note">Сохранённое имя: {savedName ?? value.name}</p>}
 <div className="user-editor-fields-grid">
 {(['first_name','last_name','middle_name'] as const).map((key,index)=><label key={key}>{['Имя','Фамилия','Отчество'][index]}<Input aria-label={['Имя','Фамилия','Отчество'][index]} {...fieldAttributes(key,fieldError)} value={p[key]??''} disabled={disabled} autoComplete={{first_name:'given-name',last_name:'family-name',middle_name:'additional-name'}[key]} onChange={e=>onChange(changePersonalFields(value,{[key]:e.target.value},savedName ?? (value.id===null?'':value.name)))}/><FieldError field={key} error={fieldError}/></label>)}
 <label>Дата рождения<DatePicker aria-label="Дата рождения" {...fieldAttributes('birth_date',fieldError)} format="DD.MM.YYYY" placeholder="ДД.ММ.ГГГГ" value={birthdayValue} disabled={disabled} preserveInvalidOnBlur disabledDate={date=>date.format('YYYY-MM-DD') > currentUtcDate()} onChange={date=>onChange(changePersonalFields(value,{birth_date:date?.format('YYYY-MM-DD')??null},savedName??value.name))} onBlur={event=>{if(!('value' in event.target) || typeof event.target.value!=='string')return;const raw=event.target.value.trim();const match=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw);const birth_date=raw?(match?`${match[3]}-${match[2]}-${match[1]}`:raw):null;onChange(changePersonalFields(value,{birth_date},savedName??value.name));}}/><FieldError field="birth_date" error={fieldError}/></label>
 </div></> : <label>Имя и фамилия<Input aria-label="Имя и фамилия" {...fieldAttributes('name',fieldError)} value={value.name} disabled={disabled} maxLength={120} onChange={e=>onChange({name:e.target.value})}/><FieldError field="name" error={fieldError}/></label>}
 </section>
 {p===undefined?<Alert type="info" message="Профиль сотрудника не поддерживается сервером" description="Учётную запись и доступ можно редактировать. Сведения о месте работы недоступны."/>:<>
 <section className="access-form user-editor-field-group" aria-label="Структурное подразделение"><h3>Структурное подразделение</h3>
 <div className="user-editor-fields-grid">
 <label>Должность<Input aria-label="Должность" {...fieldAttributes('job_title',fieldError)} value={p.job_title??''} disabled={disabled} placeholder="Не указана" onChange={e=>onChange({profile:{...p,job_title:e.target.value}})}/><FieldError field="job_title" error={fieldError}/></label>
 {(['organization','division','department'] as const).map((key,index)=>{const field=`workplace_${key}` as const;return <label key={key}>{['Организация','Подразделение','Отдел'][index]}<Input aria-label={['Организация','Подразделение','Отдел'][index]} {...fieldAttributes(field,fieldError)} value={p.workplace[key]??''} disabled={disabled} placeholder="Не указано" onChange={e=>onChange({profile:{...p,workplace:{...p.workplace,[key]:e.target.value}}})}/><FieldError field={field} error={fieldError}/></label>;})}
 </div>
 <section ref={workplaceBlockRef} tabIndex={-1} className="workplace-reference" aria-label="Принадлежность по справочнику" aria-busy={workplace.isFetching}>
 <h3>Принадлежность по справочнику</h3>
 {unsupported?<Alert type="info" message="Связь со справочником недоступна в этой версии сервера"/>:<>
 <div className="user-editor-fields-grid"><label>НГДУ места работы<Select ref={workplaceNgduRef} aria-label="НГДУ места работы" {...fieldAttributes('workplace_ngdu',fieldError)} showSearch optionFilterProp="label" allowClear placeholder={workplace.isFetching?'Загрузка НГДУ…':'Без привязки к справочнику'} value={ref?.ngdu_id} options={ngdus} loading={workplace.isFetching} disabled={!ready} notFoundContent="НГДУ не найдены" onChange={id=>{updateReference(workplaceNgdu(ref,id));if(id!==undefined&&ref?.ngdu_id!==id&&ref?.department_id!=null)setAnnouncement('ЦДНГ места работы сброшен. Выберите ЦДНГ или оставьте без него');}}/><FieldError field="workplace_ngdu" error={fieldError}/></label>
 <label>ЦДНГ места работы<Select aria-label="ЦДНГ места работы" {...fieldAttributes('workplace_cdng',fieldError)} aria-describedby={fieldError?.field==='workplace_ngdu'?'access-error-workplace_ngdu':fieldAttributes('workplace_cdng',fieldError)['aria-describedby']} aria-invalid={fieldError?.field==='workplace_ngdu'?true:fieldAttributes('workplace_cdng',fieldError)['aria-invalid']} showSearch optionFilterProp="label" allowClear placeholder={ref==null?'Сначала выберите НГДУ':'Без ЦДНГ'} value={ref?.department_id??undefined} options={departments} loading={workplace.isFetching} disabled={!ready||ref==null} notFoundContent="ЦДНГ не найдены" onChange={id=>{if(ref)updateReference({...ref,department_id:id??null});}}/><FieldError field="workplace_cdng" error={fieldError}/></label>
 </div>
 <p>ЦДНГ можно не выбирать, например для руководителя НГДУ.</p>
 <Button type="text" disabled={!writable||forbidden||ref==null} onClick={clearReference}>Очистить привязку</Button>
 {ref==null&&<p className="access-note">Не связано со справочником</p>}
 {workplace.isFetching&&<p role="status">Загрузка НГДУ…</p>}
 {(workplace.isError||forbidden)&&<Alert type="warning" message={status===403?'Доступ к справочнику места работы закрыт':'Не удалось загрузить справочник. Текущие сведения и черновик сохранены'} action={status===403?undefined:<Button onClick={()=>void workplace.refetch()}>Повторить</Button>}/>}
 <p>В структуре используются справочные НГДУ и ЦДНГ. Текстовые подразделение и отдел сохранены; организация остаётся верхним уровнем. Привязка не меняет доступ к скважинам.</p>
 </>}
 <span role="status" aria-live="polite">{announcement}</span>
 </section>
 </section>
 <section className="access-form user-editor-field-group" aria-label="Руководитель"><h3>Руководитель</h3>
 <label>Руководитель<Select aria-label="Руководитель" {...fieldAttributes('manager_id',fieldError)} showSearch filterOption={false} allowClear placeholder="Не указан" value={p.manager_id??undefined} options={options} loading={page.isFetching||selected.isFetching} disabled={disabled} onSearch={s=>{setSearch(s);setHistory([]);}} onChange={id=>onChange({profile:{...p,manager_id:id??null}})} notFoundContent={page.isFetching?'Загрузка…':page.isError?'Не удалось загрузить сотрудников':'Сотрудники не найдены'}/><FieldError field="manager_id" error={fieldError}/></label>
 <p className="access-note">Выберите существующего сотрудника. Можно оставить без руководителя.</p>
 {page.isError&&<AccessError error={page.error} retry={()=>void page.refetch()}/>} {selected.isError&&<AccessError error={selected.error} retry={()=>void selected.refetch()}/>}
 <Space wrap><Button disabled={!history.length||page.isFetching||disabled} onClick={()=>setHistory(h=>h.slice(0,-1))}>Предыдущие руководители</Button><Button disabled={!page.data?.next_cursor||page.isFetching||disabled} onClick={()=>setHistory(h=>[...h,page.data!.next_cursor!])}>Следующие руководители</Button></Space>
 </section>
 </> }</>;
}
