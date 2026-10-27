import { Button, Layout, Menu, Space, Spin, Tooltip, Result } from 'antd';
import { Suspense, useEffect, useRef, useState } from 'react';
import { ApartmentOutlined, BarChartOutlined, DashboardOutlined, HistoryOutlined, FileSearchOutlined, AlertOutlined, ApiOutlined, BulbOutlined, MoonOutlined, UserOutlined, SettingOutlined, MenuOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { WorkspaceProfile } from './WorkspaceMenu';
import {routeAccess} from '@/auth/authorization';
import { useAuth } from '@/auth/AuthProvider';
import { useTheme } from '@/theme/ThemeProvider';

import {NotificationsPrivateContext,useNotifications} from '@/hooks/useNotifications';
import {NotificationBell,NotificationNavigation} from '@/components/notifications/NotificationsPanel';

const { Header, Content } = Layout;
const MONITORING = [
  { key: '/', icon: <DashboardOutlined />, label: <Link to="/">Обзор фонда</Link>, title: 'Обзор фонда' },
  { key: '/structure', icon: <ApartmentOutlined />, label: <Link to="/structure">Скважины</Link>, title: 'Скважины' },
  { key: '/ml-risk', icon: <AlertOutlined />, label: <Link to="/ml-risk">Тревоги</Link>, title: 'Тревоги' },
];
const TOOLS = [
  { key: '/people', icon: <UserOutlined />, label: <Link to="/people">Сотрудники</Link>, title: 'Сотрудники' },
  { key: '/upload-check', icon: <FileSearchOutlined />, label: <Link to="/upload-check">Проверка файла</Link>, title: 'Проверка файла' },
  { key: '/events', icon: <HistoryOutlined />, label: <Link to="/events">История событий</Link>, title: 'История событий' },
  { key: '/calculation-runs', icon: <HistoryOutlined />, label: <Link to="/calculation-runs">История расчётов</Link>, title: 'История расчётов' },
  { key: '/integrations', icon: <ApiOutlined />, label: <Link to="/integrations">Источники данных</Link>, title: 'Источники данных' },
  { key: '/analytics', icon: <BarChartOutlined />, label: <Link to="/analytics">Аналитика</Link>, title: 'Аналитика' },
  { key: '/system/access', icon: <SettingOutlined />, label: <Link to="/system/access">Система</Link>, title: 'Управление доступом' },
];
const ITEMS = [...MONITORING, ...TOOLS];


/** Existing sidebar, exposed through a native keyboard-operable header control. */
export function NavigationToggle({collapsed, onToggle, showLabel=false}: {collapsed:boolean; onToggle:()=>void; showLabel?:boolean}) {
  return <Button className={`app-icon-button app-nav-toggle${showLabel?' app-event-nav-toggle':''}`}
    aria-label={collapsed ? 'Открыть навигацию' : 'Закрыть навигацию'}
    aria-expanded={!collapsed} aria-controls="pulse-main-navigation"
    onClick={onToggle} icon={showLabel?undefined:<MenuOutlined />}>{showLabel?'Меню':null}</Button>;
}

export function AppLayout({supersetPilotEnabled = false}: {supersetPilotEnabled?: boolean}) {
  const { principal } = useAuth();
  const location = useLocation(), navigate = useNavigate();
  const { dark, toggle } = useTheme();
  const eventsOpen = location.pathname === '/notifications';
  const bell=useRef<HTMLButtonElement>(null), sourceAction=useRef<string|null>(null);
  const notifications=useNotifications(eventsOpen,()=>{const panel=document.getElementById('f4-notifications');return !!panel && (panel.contains(document.activeElement) || window.scrollY > 100);});
  const sourceBoundary=useRef(notifications.boundary);
  if(sourceBoundary.current!==notifications.boundary){sourceBoundary.current=notifications.boundary;sourceAction.current=null;}
  const returnToNotifications=()=>navigate('/notifications',{state:{notification:sourceAction.current}});
  const [collapsed, setCollapsed] = useState(true);
  useEffect(()=>{if(document.querySelector('#pulse-main-navigation')?.contains(document.activeElement)&&window.matchMedia('(max-width:991px)').matches)document.querySelector<HTMLButtonElement>('.app-nav-toggle')?.focus();setCollapsed(true);},[location.pathname]);
  const toggleNavigation=()=>{setCollapsed(value=>!value);if(collapsed)requestAnimationFrame(()=>document.querySelector<HTMLElement>('#pulse-main-navigation a')?.focus());};
  const eventRoute=location.pathname.startsWith('/events')||(location.pathname.startsWith('/wells/')&&new URLSearchParams(location.search).has('event'));
  const forbidden = !routeAccess(principal, location.pathname);
  useEffect(() => {
    if (new URLSearchParams(location.search).has('blur')) document.body.dataset.blur = '1';
    else delete document.body.dataset.blur;
  }, [location.search]);
  const selectedKey = eventRoute ? '/events' : location.pathname.startsWith('/wells') || location.pathname.startsWith('/telemetry/') ? '/structure'
    : ITEMS.map(i => i.key).filter(k => k !== '/' && location.pathname.startsWith(k)).sort((a,b) => b.length-a.length)[0] ?? '/';
  const title = eventsOpen ? 'Уведомления' : eventRoute ? 'История событий' : location.pathname.startsWith('/telemetry/') ? 'Телеметрия' : location.pathname.startsWith('/wells/') ? 'Карточка скважины' : ITEMS.find(i => i.key === selectedKey)?.title;
  const group = MONITORING.some(i => i.key === selectedKey) ? 'Мониторинг' : selectedKey==='/events'?'Инструменты':'Система';
  return <NotificationsPrivateContext.Provider value={{blocked:notifications.blocked,block:notifications.controller.deny,recheck:notifications.controller.refresh}}><NotificationNavigation.Provider value={{back:returnToNotifications,remember:id=>{sourceAction.current=id;},focusTarget:heading=>heading?.focus()}}><Layout hasSider className={`pulse-app${collapsed?'':' app-navigation-open'}`}>
    <aside className="app-sidebar" aria-label="Навигация" onKeyDown={event=>{if(event.key==='Escape'){setCollapsed(true);document.querySelector<HTMLButtonElement>('.app-nav-toggle')?.focus();}}}>
      <div className="app-sidebar-inner">
        <Link to="/" className="app-brand" aria-label="Пульс скважины — обзор фонда"><img className="app-brand-mark" src="/figma/pulse-symbol.svg" alt="" aria-hidden="true" /><span><strong>Пульс скважины</strong><small>Мониторинг УЭЦН</small></span></Link>
        <nav id="pulse-main-navigation" aria-label="Основная навигация"><div className="app-nav-label">Мониторинг</div><Menu mode="inline" selectedKeys={[selectedKey]} items={MONITORING.filter(i => routeAccess(principal,i.key))} /><div className="app-nav-label app-nav-label-tools">Инструменты</div><Menu mode="inline" selectedKeys={[selectedKey]} items={TOOLS.filter(i => routeAccess(principal,i.key))} /></nav>
        <div className="app-sidebar-bottom"><WorkspaceProfile /></div>
      </div>
    </aside>
    <Layout className="app-main">
      <Header className="app-header"><div className="app-header-context"><NavigationToggle collapsed={collapsed} showLabel onToggle={toggleNavigation} /><div className="app-breadcrumb">{group} / {title}</div><span className="app-mobile-brand">Пульс</span></div><Space size={12}>
        <Tooltip title={dark?'Светлая тема':'Тёмная тема'}><Button className="app-icon-button" aria-label="Переключить тему" onClick={toggle} icon={dark?<BulbOutlined />:<MoonOutlined />} /></Tooltip>
        <NotificationBell buttonRef={bell} count={notifications.count} countError={notifications.countError} open={eventsOpen} onClick={()=>navigate('/notifications')}/>
        <div className="app-header-account"><WorkspaceProfile compact /></div>
      </Space></Header>
      <Content className={`app-content${location.pathname.startsWith('/analytics')?' app-content-full':''}${supersetPilotEnabled && location.pathname === '/analytics' ? ' app-content-pilot' : ''}`}>
        <Suspense fallback={<div className="app-loading"><Spin size="large" /></div>}>{forbidden?<Result status="403" title="Доступ ограничен" />:<Outlet context={{notifications}} />}</Suspense>
      </Content>
    </Layout>
  </Layout></NotificationNavigation.Provider></NotificationsPrivateContext.Provider>;
}
