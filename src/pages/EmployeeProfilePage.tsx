import { useEffect, useRef } from 'react';
import { Alert, Skeleton } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { peopleApi } from '@/api/people';
import { managementApi } from '@/api/access';
import { useAuth } from '@/auth/AuthProvider';
import { routeAccess } from '@/auth/authorization';
import { displayWorkplace } from '@/lib/workplace';
import { userChange, userEditorLocation, focusRouteHeading } from '@/lib/accessDraft';
import { NavigationAction } from '@/components/common/NavigationAction';
import { AccessError } from '@/components/access/UsersPanel';
import { UserAccessDrawer } from '@/components/access/UserAccessDrawer';
import { ProfileManager, SafeEmployeeProfile } from '@/components/access/SafeEmployeeProfile';
import '@/styles/portal-system.css';
const ignoreChange=()=>{};
export function EmployeeProfilePage(){
 const {id}=useParams();const {mode,principal,privateEpoch,privateBlocked,can}=useAuth();
 const focusedRoute=useRef<string>();
 const allowed=routeAccess(principal,'/users')&&!privateBlocked;
 const managedAllowed=allowed&&mode==='local'&&principal?.access_model==='rbac_v1'&&!!can?.('users.read');
 const query=useQuery({queryKey:['people','profile',privateEpoch,id],queryFn:({signal})=>peopleApi.get(id!,signal),enabled:allowed&&!!id,retry:false});
 const management=useQuery({queryKey:['access','profile','management',privateEpoch,id,managedAllowed],queryFn:({signal})=>managementApi.user(id!,signal),enabled:managedAllowed&&!!id,retry:false});
 const permissions=useQuery({queryKey:['access','profile','permissions',privateEpoch,id,managedAllowed],queryFn:({signal})=>managementApi.permissions(signal),enabled:managedAllowed&&!!id,retry:false});
 useEffect(()=>{if(allowed)focusedRoute.current=focusRouteHeading(`profile:${id}`,document.getElementById('employee-profile-heading'),focusedRoute.current);},[id,allowed]);
 if(!allowed)return <Alert type="warning" message="Профиль доступен после входа в личную учётную запись"/>;
 const p=query.data;
 // Disabled queries retain cache: authorization, target identity and successful state gate every use.
 const account=managedAllowed&&management.isSuccess&&!management.isError&&!management.isPending&&management.data?.access_id===id?management.data:null;
 const place=p?displayWorkplace(p.workplace):undefined;
 const status=axios.isAxiosError(management.error)?management.error.response?.status:undefined;
 const restricted=!managedAllowed||status===403||status===404;
 const privateStatus=(section:'account'|'access')=>restricted?<p>{section==='account'?'Нет доступа к сведениям учётной записи':'Нет доступа к сведениям о правах и области скважин'}</p>:management.isError?<AccessError error={management.error} retry={()=>void management.refetch()}/>:<p role="status">{section==='account'?'Загрузка сведений учётной записи…':'Загрузка сведений о доступе…'}</p>;
 return <div className="pulse-stack pulse-system-page access-page user-page employee-profile-page">
  <div className="pulse-page-heading"><NavigationAction to="/users" direction="back">Все сотрудники</NavigationAction><h1 id="employee-profile-heading" tabIndex={-1}>{p?.name??'Профиль сотрудника'}</h1>{p&&!query.isError&&can?.('users.update')?<Link to={userEditorLocation(p.id,new URLSearchParams())}>Редактировать пользователя</Link>:null}{p&&<p>{p.job_title??'Должность не указана'}{place?.department?` · ${place.department}`:''}</p>}</div>
  {query.isError?axios.isAxiosError(query.error)&&query.error.response?.status===404?<Alert type="info" message="Сотрудник не найден"/>:<AccessError error={query.error} retry={()=>void query.refetch()}/>:query.isPending?<Skeleton active/>:p?<>
   {!p.active&&<Alert type="info" message="Учётная запись отключена" description="Вход в систему закрыт."/>}
   {account?<UserAccessDrawer key={`${privateEpoch}:${id}`} value={userChange(account,{}).user!} account={account} readOnly employeeDetails={<ProfileManager manager={p.manager}/>} onChange={ignoreChange} password="" onPassword={ignoreChange} onDepartmentPending={ignoreChange} onClose={ignoreChange} catalog={managedAllowed&&permissions.isSuccess&&!permissions.isError?permissions.data:[]}/>:<SafeEmployeeProfile profile={p} accountStatus={privateStatus('account')} accessStatus={privateStatus('access')}/>}
  </>:null}
 </div>;
}
