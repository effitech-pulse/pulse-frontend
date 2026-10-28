import { App, Button, Dropdown, type MenuRef } from 'antd';
import { UpOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { cloneElement, forwardRef, isValidElement, useId, useImperativeHandle, useRef, useState, type ReactNode, type RefAttributes } from 'react';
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
  if(principal?.access_id !== undefined)return typeof principal.access_id === 'string' && /^[1-9]\d*$/.test(principal.access_id) && BigInt(principal.access_id) <= 9223372036854775807n ? `/users/${principal.access_id}` : null;
  const id=principal?.account_id;
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? `/users/${id}` : null;
}

/** Keep rc-dropdown's native focus contract when adding the account header. */
const AccountMenuPopup = forwardRef<{focus: () => void}, {header: ReactNode; children: ReactNode}>(({header, children}, ref) => {
  const menu = useRef<MenuRef>(null);
  useImperativeHandle(ref, () => ({focus: () => menu.current?.focus()}), []);
  return <div className="app-profile-popup" data-account-menu="true" onKeyDown={event=>{
    // rc-dropdown restores trigger focus on Tab; don't then tab into the exiting portal.
    if(event.key==='Tab')event.preventDefault();
  }}>
    <div className="app-profile-popup-header">{header}</div>
    {isValidElement<RefAttributes<MenuRef>>(children) ? cloneElement(children, {ref: menu}) : children}
  </div>;
});

/** One account button owns the native dropdown in both sidebar and header. */
export function WorkspaceProfile({ compact = false }: { compact?: boolean }) {
  const { principal, mode, logout } = useAuth();
  const { message } = App.useApp();
  const ownProfile = ownProfileLocation(principal);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const name = principal?.name || 'Рабочее пространство';
  const items = [
    ...(mode === 'local' && ownProfile ? [
      {key:'profile',icon:<UserOutlined />,label:<Link to={ownProfile}>Мой профиль</Link>},
      {key:'divider',type:'divider' as const},
    ] : []),
    ...(mode === 'local' ? [{key:'logout',icon:<LogoutOutlined />,label:'Выйти',onClick:()=>{void logout().catch(error=>message.error(toApiError(error).message));}}] : []),
  ];
  const avatar = <span className="app-profile-avatar" aria-hidden="true"><UserOutlined className="app-profile-icon" /></span>;
  const identity = <span className="app-profile-copy"><strong>{name}</strong><small>{ownProfile && mode === 'local' ? 'Мой профиль' : 'Рабочее пространство'}</small></span>;
  return <div className={`app-profile-card${compact?' app-profile-compact':''}`}>
    {items.length ? <Dropdown menu={{items,id:menuId}} trigger={['click']} placement={compact?'bottomRight':'topLeft'}
      open={open} onOpenChange={setOpen} autoFocus arrow={false} destroyOnHidden
      align={{offset:[0,compact?8:-8]}} overlayClassName="app-profile-dropdown"
      getPopupContainer={trigger=>trigger.closest<HTMLElement>('.app-sidebar') ?? trigger.ownerDocument.body}
      popupRender={menu=><AccountMenuPopup header={<>{avatar}{identity}</>}>{menu}</AccountMenuPopup>}>
      <Button type="text" className="app-profile-trigger" data-account-trigger="true"
        aria-haspopup="menu" aria-expanded={open} aria-controls={open?menuId:undefined} aria-label={`Открыть меню учётной записи: ${name}`}>
        {avatar}{identity}<UpOutlined className="app-profile-chevron" aria-hidden="true" />
      </Button>
    </Dropdown> : <span className="app-profile-link">{avatar}<span>Рабочее пространство</span></span>}
  </div>;
}
