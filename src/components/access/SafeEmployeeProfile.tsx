import { Input, Select } from 'antd';
import { Link } from 'react-router-dom';
import type { EmployeeProfile } from '@/api/people';
import type { ReactNode } from 'react';
import { UserEditorSection } from './UserEditorSection';

/** Directory fields are explicitly selected; injected management fields are never rendered. */
export function SafeEmployeeFields({ profile }: { profile: EmployeeProfile }) {
 const workplace=profile.workplace;
 const reference=workplace.reference;
 return <>
  <section className="access-form user-editor-field-group" aria-label="Персональные данные"><h3>Персональные данные</h3><label>Имя и фамилия<Input aria-label="Имя и фамилия" disabled value={profile.name}/></label></section>
  <section className="access-form user-editor-field-group" aria-label="Структурное подразделение"><h3>Структурное подразделение</h3><div className="user-editor-fields-grid">
   <label>Должность<Input aria-label="Должность" disabled value={profile.job_title??''} placeholder="Не указана"/></label>
   {(['organization','division','department'] as const).map((key,index)=><label key={key}>{['Организация','Подразделение','Отдел'][index]}<Input aria-label={['Организация','Подразделение','Отдел'][index]} disabled value={workplace[key]??''} placeholder="Не указано"/></label>)}
  </div><section className="workplace-reference" aria-label="Принадлежность по справочнику"><h3>Принадлежность по справочнику</h3><div className="user-editor-fields-grid">
   <label>НГДУ места работы<Select aria-label="НГДУ места работы" disabled value={reference?.ngdu_id} placeholder="Без привязки к справочнику" options={reference?[{value:reference.ngdu_id,label:workplace.reference_names?.ngdu??`ID ${reference.ngdu_id}`}]:[]}/></label>
   <label>ЦДНГ места работы<Select aria-label="ЦДНГ места работы" disabled value={reference?.department_id??undefined} placeholder="Без ЦДНГ" options={reference?.department_id!=null?[{value:reference.department_id,label:workplace.reference_names?.department??`ID ${reference.department_id}`}]:[]}/></label>
  </div></section></section>
 </>;
}
export function ProfileManager({ manager }: Pick<EmployeeProfile,'manager'>) {
 return <section className="access-form user-editor-field-group" aria-label="Руководитель"><h3>Руководитель</h3>{manager?<><Link className="employee-name-link" to={`/users/${encodeURIComponent(manager.id)}`}>{manager.name}</Link><p>{manager.job_title??'Должность не указана'}</p>{!manager.active&&<p>Учётная запись руководителя отключена</p>}</>:<p>Не указан</p>}</section>;
}
/** No synthetic Account, revisions, or structured names are derived from safe directory data. */
export function SafeEmployeeProfile({profile,accountStatus,accessStatus}:{profile:EmployeeProfile;accountStatus:ReactNode;accessStatus:ReactNode}) {
 return <div className="access-form user-sections"><UserEditorSection id="user-section-employee" title="Сотрудник"><SafeEmployeeFields profile={profile}/><ProfileManager manager={profile.manager}/></UserEditorSection><UserEditorSection id="user-section-account" title="Учётная запись">{accountStatus}</UserEditorSection><UserEditorSection id="user-section-access" title="Доступ">{accessStatus}</UserEditorSection></div>;
}
