import {AssignmentPresentation} from './AssignmentOverflow';
import type {ReactNode} from 'react';
import {UserAccessSummary} from './UserAccessSummary';
import {UserEditorSection} from './UserEditorSection';
import {EmployeeProfileFields} from './EmployeeProfileFields';
import type {AccessFieldError} from '@/lib/accessDraft';
import {FieldError,fieldAttributes} from './FieldError';
import { Alert, Checkbox, Input, Select } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { managementApi, type Account, type UserChange, type PermissionDefinition } from '@/api/access';
import { useAuth } from '@/auth/AuthProvider';
import { changeNgdu } from '@/lib/accessDraft';
import { AccessError, AssignmentSelector, organizationLabel } from './UsersPanel';
export function UserAccessDrawer({ value, account, onChange: change, password, onPassword: changePassword, onDepartmentPending: departmentPending, fieldError, catalog, disabled = false, readOnly = false, employeeDetails }: {
    value: UserChange;
    account: Account | null;
    onChange: (patch: Partial<UserChange>) => void;
    password: string;
    onPassword: (s: string) => void;
    onDepartmentPending: (v: boolean) => void;
    onClose: () => void;
    catalog: PermissionDefinition[];
    fieldError?:AccessFieldError;
    disabled?: boolean;
    readOnly?: boolean;
    employeeDetails?: ReactNode;
}) {
    const onChange=readOnly?()=>{}:change;
    const onPassword=readOnly?()=>{}:changePassword;
    const onDepartmentPending=readOnly?()=>{}:departmentPending;
    const { can, privateEpoch } = useAuth();
    const mutable = !readOnly && !disabled && (value.id === null ? can('users.create') : can('users.update'));
    const scope = useQuery({ queryKey: ['access', 'organizations', privateEpoch], queryFn: ({signal})=>managementApi.orgOptions(signal), enabled: !readOnly && can('users.scope.assign'), retry: false });
    const org = value.organization ?? account?.organization_scope;
    return <div className="access-form user-sections"><UserEditorSection id="user-section-employee" title="Сотрудник"><EmployeeProfileFields savedName={account?.name} savedWorkplace={account?.profile?.workplace} value={value} onChange={onChange} disabled={!mutable} readOnly={readOnly} fieldError={fieldError}/>{employeeDetails}</UserEditorSection><UserEditorSection id="user-section-account" title="Учётная запись">
 <label>Логин<Input aria-label="Логин" {...fieldAttributes('login',fieldError)} value={value.login} disabled={!mutable} autoComplete="username" spellCheck={false} onChange={e => onChange({ login: e.target.value })}/><FieldError field="login" error={fieldError}/></label>
 <Checkbox checked={value.active} disabled={!mutable} onChange={e => onChange({ active: e.target.checked })}>Учётная запись активна</Checkbox>
 {!readOnly&&<label>{account ? 'Новый пароль' : 'Пароль'}<Input.Password aria-label={account?'Новый пароль':'Пароль'} {...fieldAttributes('password',fieldError)} value={password} disabled={!mutable} autoComplete="new-password" placeholder={account ? 'Оставьте пустым, чтобы сохранить' : 'Минимум 15 символов'} onChange={e => onPassword(e.target.value)}/><FieldError field="password" error={fieldError}/></label>}
 <p className="access-note">Отключение учётной записи закрывает вход в систему.</p></UserEditorSection><UserEditorSection id="user-section-access" title="Доступ"><section className="access-form user-editor-scope"><h3>Область скважин</h3><p>{organizationLabel(account?.organization_scope, account?.legacy_scope)}</p>
 {account?.legacy_scope && !value.organization && <Alert type="info" message="Сохранена прежняя область доступа" description={`НГДУ: ${account.scope.ngdus?.join(', ') ?? 'все'} · Цеха: ${account.scope.departments?.join(', ') ?? 'все'}. Обычная правка не меняет область.`}/>}
 {readOnly ? <><label>Область подразделения<Select aria-label="Область подразделения" disabled value={org?.kind} options={[{value:'none',label:'Подразделение не назначено'},{value:'organization',label:'Вся организация'},{value:'ngdu',label:'НГДУ'},{value:'department',label:'Цех'}]} placeholder="Данные об области недоступны"/></label>{(org?.kind==='ngdu'||org?.kind==='department')&&<div className="user-editor-fields-grid"><label>НГДУ<Select aria-label="НГДУ" disabled value={org.ngdu_id} options={org.ngdu_id===null?[]:[{value:org.ngdu_id,label:`ID ${org.ngdu_id}`}]} /></label><label>Цех<Select aria-label="Цех" disabled value={org.department_id??'__all__'} options={[{value:'__all__',label:'Всё НГДУ'},...(org.department_id===null?[]:[{value:org.department_id,label:`ID ${org.department_id}`}])]} /></label></div>}</> : can('users.scope.assign') ? <>{scope.isError ? <AccessError error={scope.error} retry={() => void scope.refetch()}/> : <>
 <label>Область подразделения<Select disabled={!mutable} {...fieldAttributes('organization',fieldError)} aria-label="Область подразделения" loading={scope.isPending} value={value.organization?.kind ?? (account?.legacy_scope ? undefined : org?.kind)} placeholder="Выберите область" onChange={kind => {onDepartmentPending(false);onChange({ organization: { kind, ngdu_id: null, department_id: null } });}} options={[...(can('access.manage_global') ? [...(value.id!==null?[{value:'none',label:'Подразделение не назначено'}]:[]),{ value: 'organization', label: 'Вся организация' }] : []), { value: 'ngdu', label: 'НГДУ' }, { value: 'department', label: 'Цех' }]}/><FieldError field="organization" error={fieldError}/></label>
 {(org?.kind === 'ngdu' || org?.kind === 'department') && <label>НГДУ<Select disabled={!mutable} {...fieldAttributes('ngdu',fieldError)} aria-label="НГДУ" value={org.ngdu_id} options={scope.data?.ngdus.map(n => ({ value: n.id, label: n.name }))} onChange={id => { onDepartmentPending(true); onChange({ organization: changeNgdu(org, id) }); }}/><FieldError field="ngdu" error={fieldError}/></label>}
 {(org?.kind === 'ngdu' || org?.kind === 'department') && <label>Цех<Select disabled={!mutable} {...fieldAttributes('department',fieldError)} aria-label="Цех" placeholder="Выберите цех или всё НГДУ" value={org.department_id} options={[{ value: '__all__', label: 'Всё НГДУ' }, ...(scope.data?.departments.filter(d => scope.data?.pairs.some(p => p.ngdu_id === org.ngdu_id && p.department_id === d.id)).map(d => ({ value: d.id, label: d.name })) ?? [])]} onChange={id => { onDepartmentPending(false); onChange({ organization: { kind: id === '__all__' ? 'ngdu' : 'department', ngdu_id: org.ngdu_id, department_id: id === '__all__' ? null : id } }); }}/><FieldError field="department" error={fieldError}/></label>}
 </>}</> : <p>Подразделение доступно только для чтения.</p>}
 {value.organization?.kind==='none'&&<Alert type="info" message="Подразделение не назначено — доступа к скважинам нет"/>}</section><div className="user-editor-access-grid"><h2>Роли и группы</h2>
 <section aria-label="Назначены напрямую"><h3>Назначены напрямую</h3><SavedAssignments readOnly={readOnly} kind="roles" value={value.role_ids} onChange={role_ids => onChange({ role_ids })} disabled={!mutable || !can('users.roles.assign')} labels={Object.fromEntries(account?.direct_roles?.map(r => [r.id, r.name]) ?? [])}/></section>
 <section aria-label="Группы пользователей"><h3>Группы пользователей</h3><SavedAssignments readOnly={readOnly} kind="groups" value={value.group_ids} onChange={group_ids => onChange({ group_ids })} disabled={!mutable || !can('users.groups.assign')} labels={Object.fromEntries(account?.groups?.map(g => [g.id, g.name]) ?? [])}/></section>
 <UserAccessSummary account={account} value={value} catalog={catalog}/>
 </div></UserEditorSection></div>;
}

/** Read-only assignments use only saved labels, never paginated option caches. */
function SavedAssignments({readOnly,...props}:Parameters<typeof AssignmentSelector>[0]&{readOnly:boolean}) {
 return readOnly?<AssignmentPresentation label={props.kind==='roles'?'Назначенные роли':'Назначенные группы'}>{presentation=><Select {...presentation} mode="multiple" aria-label={props.kind==='roles'?'Назначенные роли':'Назначенные группы'} disabled value={props.value} options={props.value.map(id=>({value:id,label:props.labels?.[id]??`ID ${id}`}))} placeholder="Нет назначений"/>}</AssignmentPresentation>:<AssignmentSelector {...props}/>;
}
