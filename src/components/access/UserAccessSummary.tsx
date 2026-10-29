import {Button,Modal} from 'antd';
import {RightOutlined} from '@ant-design/icons';
import {useEffect,useState} from 'react';
import type {Account,PermissionDefinition,UserChange} from '@/api/access';
import {useAuth} from '@/auth/AuthProvider';
import {buildAccessSummary,savedAccessChanged} from '@/lib/userAccessSummary';
import {organizationLabel} from './UsersPanel';
export function UserAccessSummary({account,value,catalog}:{account:Account|null;value:UserChange;catalog:PermissionDefinition[]}) {
 const {mode,principal,can,privateEpoch,privateBlocked}=useAuth();
 const available=mode==='local'&&principal?.access_model==='rbac_v1'&&can('users.read')&&!privateBlocked;
 const [openedFor,setOpenedFor]=useState<{account:Account;epoch:number}|null>(null);
 useEffect(()=>setOpenedFor(null),[account,privateEpoch,available]);
 if(!available)return null;
 const summary=account?buildAccessSummary(account,catalog):null;
 const open=!!account&&openedFor?.account===account&&openedFor.epoch===privateEpoch;
 const close=()=>setOpenedFor(null);
 return <div className="pulse-system-callout user-editor-access-summary"><strong>Доступы также могут быть настроены через группы</strong>
  {!account?<><p>Назначения ещё не сохранены</p><p>Полный список появится после создания пользователя</p></>:<>
   {summary?.groups===null?<p>Данные о групповых назначениях недоступны</p>:summary?.groups.length===0?<p>Групповые назначения отсутствуют</p>:<ul>{summary?.groups.map(group=><li key={group.id}>Группа «{group.name}» → {group.roles===null?'Данные о ролях недоступны':group.roles.length?`роли ${group.roles.map(name=>`«${name}»`).join(', ')}`:'Роли не назначены'}</li>)}</ul>}
   {savedAccessChanged(account,value)&&<p>Показаны сохранённые доступы. Несохранённые изменения здесь не учтены</p>}
  </>}
  <Button type="link" className="user-editor-access-summary-button" disabled={!account} onClick={()=>{if(account)setOpenedFor({account,epoch:privateEpoch});}}>Все доступы пользователя</Button>
  <Modal open={open} title="Все доступы пользователя" width={720} style={{maxWidth:'calc(100vw - 32px)'}} className="user-access-summary-modal" onCancel={close} keyboard focusTriggerAfterClose destroyOnClose footer={<Button onClick={close}>Закрыть</Button>}>
   {open&&account&&summary&&<div className="user-access-summary-body">
    <div className="user-access-summary-meta" aria-label="Сохранённые сведения о пользователе"><div><strong>{account.name}</strong><span aria-label={account.active?'Учётная запись активна':'Учётная запись отключена'}>{account.active?'· Активна':'· Отключена'}</span></div><p>Область скважин: {account.legacy_scope?`${organizationLabel(account.organization_scope,true)} · НГДУ: ${account.scope?.ngdus?.join(', ')??'все'} · Цеха: ${account.scope?.departments?.join(', ')??'все'}`:account.organization_scope==null?'Данные об области недоступны':organizationLabel(account.organization_scope)}</p></div>
    <p className="user-access-summary-saved-note">Права на момент загрузки. Несохранённые изменения не учтены</p>
    {summary.permissions===null?<p>Данные о привилегиях недоступны</p>:summary.permissions.length===0?<p>Доступов нет</p>:<table className="user-access-summary-table" role="table" aria-label="Сохранённые доступы пользователя">
     <colgroup><col/><col/></colgroup>
     <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Доступ</th><th scope="col" role="columnheader">Источник</th></tr></thead>
     <tbody role="rowgroup">{summary.permissions.map(permission=><tr key={permission.key} role="row"><td role="cell"><details className="user-access-permission-details"><summary><RightOutlined aria-hidden="true"/><span>{permission.displayName}</span></summary><dl><div><dt>Ключ</dt><dd>{permission.key}</dd></div><div><dt>Исходное название</dt><dd>{permission.name}</dd></div><div><dt>Описание</dt><dd>{permission.description??'Описание не передано'}</dd></div></dl></details></td>
      <td role="cell"><div className="user-access-sources"><span className="user-access-source-label" aria-hidden="true">Источник</span>{permission.sources===null?<p>Данные об источниках недоступны</p>:permission.sources.length===0?<p>Источники не указаны</p>:permission.sources.map(source=><p key={source.id}>{source.label}</p>)}</div></td>
     </tr>)}</tbody>
    </table>}
   </div>}

  </Modal>
 </div>;
}
