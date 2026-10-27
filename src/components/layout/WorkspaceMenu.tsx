import { App, Button, Dropdown } from 'antd';
import { MoreOutlined, UserOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { roleLabels, type Principal } from '@/api/access';
import { toApiError } from '@/api/client';

/** The modern self projection is authoritative, including zero-permission roles/groups. */
export function profileAccessSummary(principal: Principal | null) {
  if (principal?.access_model === 'rbac_v1') return {
    label: 'Роли', roles: principal.roles?.map(role => role.name).join(', ') || 'Роли не назначены',
    groups: principal.groups?.map(group => group.name).join(', ') || 'Группы не назначены',
  };
  return {label:'Роль',roles:principal && (principal.access_model === undefined || principal.access_model === 'legacy') ? roleLabels[principal.role] : 'Сведения о ролях недоступны',groups:null};
}

/** Never reconstruct a modern int64 ID from a rounded legacy JSON number. */
export function ownProfileLocation(principal: Pick<Principal,'access_id'|'account_id'> | null): string | null {
  if(principal?.access_id !== undefined)return typeof principal.access_id === 'string' && /^[1-9]\d*$/.test(principal.access_id) && BigInt(principal.access_id) <= 9223372036854775807n ? `/people/${principal.access_id}` : null;
  const id=principal?.account_id;
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? `/people/${id}` : null;
}

/** Name opens the profile; a separate native menu owns logout. */
export function WorkspaceProfile({ compact = false }: { compact?: boolean }) {
  const { principal, mode, logout } = useAuth();
  const { message } = App.useApp();
  const ownProfile = ownProfileLocation(principal);
  const items = [
    ...(mode === 'local' && ownProfile ? [{key:'profile',label:<Link to={ownProfile}>Мой профиль</Link>}] : []),
    ...(mode === 'local' ? [{key:'logout',label:'Выйти',onClick:()=>{void logout().catch(error=>message.error(toApiError(error).message));}}] : []),
  ];
  return <div className={`app-profile-card${compact?' app-profile-compact':''}`}>
    {ownProfile && mode === 'local' ? <Link className="app-profile-link" to={ownProfile} aria-label={`Мой профиль: ${principal?.name ?? ''}`}><UserOutlined className="app-profile-icon"/><span><strong>{principal?.name}</strong><small>Мой профиль</small></span></Link> : <span className="app-profile-link">Рабочее пространство</span>}
    {items.length ? <Dropdown menu={{items}} trigger={['click']} placement="topRight"><Button type="text" aria-label="Открыть меню учётной записи" icon={compact?<UserOutlined/>:<MoreOutlined/>}/></Dropdown> : null}
  </div>;
}
