import {UAHelpProvider,UAHelpMenu,UARequiredNotice} from '@/components/ua/UAHelp';
import {useUA} from '@/hooks/useUA';
import { Button, Layout, Menu, Space, Spin, Tooltip, Result } from 'antd';
import { Fragment, Suspense, useEffect, useRef, useState, type RefObject } from 'react';
import { ApartmentOutlined, BarChartOutlined, ControlOutlined, CarryOutOutlined, TeamOutlined, LineChartOutlined, DashboardOutlined, AuditOutlined, CalculatorOutlined, FileSearchOutlined, AlertOutlined, ApiOutlined, BulbOutlined, MoonOutlined, UserOutlined, SettingOutlined, MenuOutlined, CloseOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { WorkspaceProfile } from './WorkspaceMenu';
import {routeAccess} from '@/auth/authorization';
import { useAuth } from '@/auth/AuthProvider';
import { useTheme } from '@/theme/ThemeProvider';

import {NotificationsPrivateContext,useNotifications} from '@/hooks/useNotifications';
import {NotificationBell,NotificationNavigation} from '@/components/notifications/NotificationsPanel';

const { Header, Content } = Layout;
const NAVIGATION_GROUPS = [
  {key:'fund', label:'Контроль фонда', items:[
    { key: '/', icon: <DashboardOutlined />, label: <Link to="/">Обзор фонда</Link>, title: 'Обзор фонда' },
    { key: '/structure', icon: <ApartmentOutlined />, label: <Link to="/structure">Скважины</Link>, title: 'Скважины' },
    { key: '/ml-risk', icon: <AlertOutlined />, label: <Link to="/ml-risk">Тревоги</Link>, title: 'Тревоги' },
    { key:'/operating-reports',icon:<ControlOutlined/>,label:<Link to="/operating-reports">Эксплуатация</Link>,title:'Эксплуатация' },
    { key: '/analytics', icon: <BarChartOutlined />, label: <Link to="/analytics">Аналитика</Link>, title: 'Аналитика' },
  ]},
  {key:'work',label:'Работа в Pulse',items:[
    {key:'/work',icon:<CarryOutOutlined/>,label:<Link to="/work">Моя работа</Link>,title:'Моя работа'},
    {key:'/work/team',icon:<TeamOutlined/>,label:<Link to="/work/team">Работа сотрудников</Link>,title:'Работа сотрудников'},
    {key:'/product/usage',icon:<LineChartOutlined/>,label:<Link to="/product/usage">Использование Pulse</Link>,title:'Использование Pulse'},
  ]},
  {key:'history', label:'Проверки и история', items:[
    { key: '/upload-check', icon: <FileSearchOutlined />, label: <Link to="/upload-check">Проверка файла</Link>, title: 'Проверка файла' },
    { key: '/calculation-runs', icon: <CalculatorOutlined />, label: <Link to="/calculation-runs">История расчётов</Link>, title: 'История расчётов' },
    { key: '/events', icon: <AuditOutlined />, label: <Link to="/events">История событий</Link>, title: 'История событий' },
  ]},
  {key:'management', label:'Управление', items:[
    { key: '/integrations', icon: <ApiOutlined />, label: <Link to="/integrations">Источники данных</Link>, title: 'Источники данных' },
    { key: '/users', icon: <UserOutlined />, label: <Link to="/users">Сотрудники</Link>, title: 'Сотрудники' },
    { key: '/system/access', icon: <SettingOutlined />, label: <Link to="/system/access">Система</Link>, title: 'Управление доступом' },
  ]},
];
const ITEMS = NAVIGATION_GROUPS.flatMap(group=>group.items);


type NavigationMode = 'desktop' | 'compact' | 'mobile';
const navigationMode = (): NavigationMode => typeof window === 'undefined' ? 'desktop'
  : window.matchMedia('(max-width:767px)').matches ? 'mobile'
  : window.matchMedia('(max-width:1023px)').matches ? 'compact' : 'desktop';

/** The icon-only control keeps an explicit accessible name and a 44px target. */
export function NavigationToggle({collapsed, onToggle, buttonRef}: {collapsed:boolean; onToggle:()=>void; buttonRef?:RefObject<HTMLButtonElement>}) {
  return <Button ref={buttonRef} type="text" className="app-icon-button app-nav-toggle"
    aria-label={collapsed ? 'Открыть навигацию' : 'Закрыть навигацию'}
    aria-expanded={!collapsed} aria-controls="pulse-main-navigation"
    onClick={onToggle} icon={<MenuOutlined />} />;
}

export function AppLayout({supersetPilotEnabled = false}: {supersetPilotEnabled?: boolean}) {
  const { principal } = useAuth();
  const ua=useUA();
  const location = useLocation(), navigate = useNavigate();
  const { dark, toggle } = useTheme();
  const eventsOpen = location.pathname === '/notifications';
  const bell=useRef<HTMLButtonElement>(null), sourceAction=useRef<string|null>(null);
  const notifications=useNotifications(eventsOpen,()=>{const panel=document.getElementById('f4-notifications');return !!panel && (panel.contains(document.activeElement) || window.scrollY > 100);});
  const sourceBoundary=useRef(notifications.boundary);
  if(sourceBoundary.current!==notifications.boundary){sourceBoundary.current=notifications.boundary;sourceAction.current=null;}
  const returnToNotifications=()=>navigate('/notifications',{state:{notification:sourceAction.current}});
  const [mode, setMode] = useState<NavigationMode>(navigationMode);
  const [collapsed, setCollapsed] = useState(()=>navigationMode() !== 'desktop');
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigationTrigger = useRef<HTMLButtonElement>(null);
  const navigationPanel = useRef<HTMLElement>(null), openedPath = useRef(location.pathname), mobileOverlay = useRef(false);
  const mobile = mode === 'mobile', overlayOpen = mobile && mobileOpen && openedPath.current === location.pathname;
  // Account popups cannot survive a route change or a hidden trigger.
  const profileKey = `${location.key}:${mode}:${collapsed}:${overlayOpen}`;
  mobileOverlay.current = overlayOpen;
  const restoreNavigationFocus = (previous: Element | null) => requestAnimationFrame(()=>{
    const active = document.activeElement;
    if(active === previous || active === document.body)navigationTrigger.current?.focus();
  });
  const closeNavigation = () => {
    const previous = document.activeElement;
    setMobileOpen(false);
    restoreNavigationFocus(previous);
  };
  useEffect(()=>{
    const queries = [window.matchMedia('(max-width:767px)'), window.matchMedia('(max-width:1023px)')];
    const update = () => {
      const next = navigationMode();
      const active = document.activeElement;
      const owned = !!active && navigationPanel.current?.contains(active);
      const willHideFocus = owned && (next === 'mobile' || mobileOverlay.current || (next === 'compact' && active?.closest('.app-sidebar-bottom')));
      setMode(next); setCollapsed(next !== 'desktop'); setMobileOpen(false);
      if(willHideFocus)restoreNavigationFocus(active);
    };
    queries.forEach(query=>query.addEventListener('change',update));
    return ()=>queries.forEach(query=>query.removeEventListener('change',update));
  },[]);
  useEffect(()=>{
    if(!mobileOpen)return;
    setMobileOpen(false);
    requestAnimationFrame(()=>{
      const active = document.activeElement;
      if(navigationPanel.current?.contains(active) || active === document.body)navigationTrigger.current?.focus();
    });
  },[location.pathname]);
  useEffect(()=>{
    if(!overlayOpen)return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(()=>{if(mobileOverlay.current)document.querySelector<HTMLButtonElement>('.app-nav-close')?.focus();});
    return ()=>{document.body.style.overflow=previousOverflow;};
  },[overlayOpen]);
  const toggleNavigation=()=>{if(mobile){openedPath.current=location.pathname;setMobileOpen(!overlayOpen);}else setCollapsed(value=>!value);};
  const eventRoute=location.pathname.startsWith('/events')||(location.pathname.startsWith('/wells/')&&new URLSearchParams(location.search).has('event'));
  const forbidden = !routeAccess(principal, location.pathname+(location.pathname==='/operating-reports'?location.search:''));
  useEffect(() => {
    if (new URLSearchParams(location.search).has('blur')) document.body.dataset.blur = '1';
    else delete document.body.dataset.blur;
  }, [location.search]);
  const helpRoute=/^\/help(?:\/|$)/.test(location.pathname);
  const helpSupportedRoutes=new Set(['/structure','/ml-risk','/analytics','/upload-check','/calculation-runs','/events','/integrations','/users','/system/access','/notifications','/work','/work/team','/product/usage']);
  const helpRouteEnabled=(path:string)=>helpSupportedRoutes.has(path)&&routeAccess(principal,path)&&(path==='/product/usage'?ua.capabilities?.product?.enabled===true:path==='/work'?!!ua.capabilities&&(ua.capabilities.tasks.enabled||ua.capabilities.self_history.enabled||ua.capabilities.self_usage.enabled):path==='/work/team'?!!ua.capabilities&&(ua.capabilities.manager_work.enabled||ua.capabilities.manager_usage.enabled):true);
  const selectedKey = helpRoute ? '' : eventRoute ? '/events' : location.pathname.startsWith('/wells') || location.pathname.startsWith('/telemetry/') ? '/structure'
    : ITEMS.map(i => i.key).filter(k => k !== '/' && location.pathname.startsWith(k)).sort((a,b) => b.length-a.length)[0] ?? '/';
  const title = helpRoute ? 'Справка' : eventsOpen ? 'Уведомления' : eventRoute ? 'История событий' : location.pathname.startsWith('/telemetry/') ? 'Телеметрия' : location.pathname.startsWith('/wells/') ? 'Карточка скважины' : ITEMS.find(i => i.key === selectedKey)?.title;
  const group = NAVIGATION_GROUPS.find(group=>group.items.some(item=>item.key===selectedKey))?.label;
  const visibleGroups = NAVIGATION_GROUPS.map(group=>({...group,items:group.items.map(item=>item.key==='/operating-reports'&&!routeAccess(principal,item.key)?{...item,label:<Link to="/operating-reports?view=shortfall">Суточный недобор</Link>}:item).filter(item=>routeAccess(principal,item.key==='/operating-reports'&&!routeAccess(principal,item.key)?item.key+'?view=shortfall':item.key)&&(item.key==='/product/usage'?ua.capabilities?.product?.enabled===true:item.key==='/work'?!!ua.capabilities&&(ua.capabilities.tasks.enabled||ua.capabilities.self_history.enabled||ua.capabilities.self_usage.enabled):item.key==='/work/team'?!!ua.capabilities&&(ua.capabilities.manager_work.enabled||ua.capabilities.manager_usage.enabled):true))})).filter(group=>group.items.length>0);
  return <UAHelpProvider><NotificationsPrivateContext.Provider value={{blocked:notifications.blocked,block:notifications.controller.deny,recheck:notifications.controller.refresh}}><NotificationNavigation.Provider value={{back:returnToNotifications,remember:id=>{sourceAction.current=id;},focusTarget:heading=>heading?.focus()}}>{helpRoute?<div className="help-docs-host"><UARequiredNotice/><Suspense fallback={<div role="status">Загрузка справки…</div>}>{forbidden?<Result status="403" title="Доступ ограничен"/>:<Outlet context={{notifications,helpRouteEnabled,helpActions:<UAHelpMenu/>}}/>}</Suspense></div>:<Layout hasSider className={`pulse-app${!mobile && collapsed?' app-navigation-compact':''}${overlayOpen?' app-mobile-navigation-open':''}`} >
    {overlayOpen && <button className="app-nav-backdrop" aria-label="Закрыть навигацию" tabIndex={-1} onClick={closeNavigation} />}
    <aside ref={navigationPanel} className="app-sidebar" aria-label="Навигация" role={overlayOpen?'dialog':undefined} aria-modal={overlayOpen||undefined} aria-hidden={mobile&&!overlayOpen?true:undefined} onKeyDown={event=>{
      if(!overlayOpen)return;
      // rc-dropdown handles Escape/Tab on window and returns focus to its trigger.
      if((event.target as HTMLElement | null)?.closest?.('[data-account-menu], [data-account-trigger][aria-expanded="true"]'))return;
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeNavigation();}
      if(event.key==='Tab'){
        const targets=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]'));
        const first=targets[0],last=targets.at(-1);
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
      }
    }}>
      <div className="app-sidebar-inner">
        <Button type="text" className="app-nav-close app-icon-button" aria-label="Закрыть навигацию" icon={<CloseOutlined />} onClick={closeNavigation} />
        <Link to="/" className="app-brand" aria-label="Пульс скважины — обзор фонда"><img className="app-brand-mark" src="/figma/pulse-symbol.svg" alt="" aria-hidden="true" /><span><strong>Пульс скважины</strong><small>Мониторинг УЭЦН</small></span></Link>
        <nav id="pulse-main-navigation" aria-label="Основная навигация">{visibleGroups.map(({key,label,items},index)=><Fragment key={key}>
          <div className={`app-nav-label${index?' app-nav-label-tools':''}`}>{label}</div>
          <Menu mode="inline" aria-label={label} selectedKeys={[selectedKey]} items={items} />
        </Fragment>)}</nav>
        <div className="app-sidebar-bottom"><WorkspaceProfile key={profileKey} /></div>
      </div>
    </aside>
    <Layout className="app-main" {...(overlayOpen ? {inert: ''} : {})}>
      <Header className="app-header"><div className="app-header-context"><NavigationToggle collapsed={mobile?!overlayOpen:collapsed} buttonRef={navigationTrigger} onToggle={toggleNavigation} /><div className="app-breadcrumb">{helpRoute?'Справка':group}{helpRoute?'':' / '}{helpRoute?'':title}</div><span className="app-mobile-brand">Пульс</span></div><Space size={12}>
        <UAHelpMenu/><Tooltip title={dark?'Светлая тема':'Тёмная тема'}><Button className="app-icon-button" aria-label="Переключить тему" onClick={toggle} icon={dark?<BulbOutlined />:<MoonOutlined />} /></Tooltip>
        <NotificationBell buttonRef={bell} count={notifications.count} countError={notifications.countError} open={eventsOpen} onClick={()=>navigate('/notifications')}/>
        <div className="app-header-account"><WorkspaceProfile key={profileKey} compact /></div>
      </Space></Header>
      <Content className={`app-content${location.pathname.startsWith('/analytics')?' app-content-full':''}${supersetPilotEnabled && location.pathname === '/analytics' ? ' app-content-pilot' : ''}`}>
        <UARequiredNotice/><Suspense fallback={<div className="app-loading"><Spin size="large" /></div>}>{forbidden?<Result status="403" title="Доступ ограничен" />:<Outlet context={{notifications,helpRouteEnabled}} />}</Suspense>
      </Content>
    </Layout>
  </Layout>}</NotificationNavigation.Provider></NotificationsPrivateContext.Provider></UAHelpProvider>;
}
