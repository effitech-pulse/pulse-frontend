import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {AuditOutlined, CalculatorOutlined} from '@ant-design/icons';
import {loadDependency} from './load-dependency.mjs';
import {legacyAuth} from './auth-fixture.mjs';
const parent = new URL('../src/index.ts', import.meta.url).pathname;
function nodes(value, result = []) {
  if (Array.isArray(value)) value.forEach(child => nodes(child, result));
  else if (value?.props) {result.push(value); nodes(value.props.children, result);}
  return result;
}
const admin = {...legacyAuth('admin').principal, mechanism: 'session'};
const modern = keys => ({...admin, access_model: 'rbac_v1', permission_keys: keys});
function layout(path = '/', principal = admin, capabilities = null) {
  const [pathname, search = ''] = path.split('?');
  const {AppLayout} = loadDependency('@/components/layout/AppLayout', parent, {
    react: {...React, useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}], useRef: value => ({current: value}), useEffect() {}},
    antd: {Button: 'Button', Layout: Object.assign(() => null, {Header: 'Header', Content: 'Content'}), Menu: 'Menu', Space: 'Space', Spin: 'Spin', Tooltip: 'Tooltip', Result: 'Result'},
    'react-router-dom': {Link: 'Link', Outlet: 'Outlet', useLocation: () => ({pathname, search: search ? `?${search}` : '', key: path}), useNavigate: () => () => {}},
    '@/hooks/useUA': {useUA:()=>({capabilities})},
    '@/auth/AuthProvider': {useAuth: () => ({principal})},
    '@/theme/ThemeProvider': {useTheme: () => ({dark: false, toggle() {}})},
    './WorkspaceMenu': {WorkspaceProfile: 'Profile'},
    '@/hooks/useNotifications': {NotificationsPrivateContext: React.createContext({}), useNotifications: () => ({boundary: 1, controller: {}, count: 0})},
    '@/components/notifications/NotificationsPanel': {NotificationBell: 'Bell', NotificationNavigation: React.createContext({})},
  });
  return nodes(AppLayout({}));
}
const labels = tree => tree.filter(node => node.props.className?.split(' ').includes('app-nav-label')).map(node => node.props.children);
const menus = tree => tree.filter(node => node.type === 'Menu');
test('authorized navigation presents the accepted three task groups and exact route order', () => {
  const tree = layout();
  assert.deepEqual(labels(tree), ['Контроль фонда', 'Проверки и история', 'Управление']);
  assert.deepEqual(menus(tree).map(menu => menu.props.items.map(item => item.label.props.children)), [
    ['Обзор фонда', 'Скважины', 'Тревоги', 'Суточный недобор', 'Аналитика'],
    ['Проверка файла', 'История расчётов', 'История событий'],
    ['Источники данных', 'Сотрудники', 'Система'],
  ]);
});
test('history entries use distinct audit and calculation icons while retaining their existing routes', () => {
  const items = menus(layout()).flatMap(menu => menu.props.items);
  assert.equal(items.find(item => item.key === '/events').icon.type, AuditOutlined);
  assert.equal(items.find(item => item.key === '/calculation-runs').icon.type, CalculatorOutlined);
});
test('empty permission groups disappear and directory session access remains independent of management permissions', () => {
  const directory = layout('/users', modern([]));
  assert.deepEqual(labels(directory), ['Управление']);
  assert.deepEqual(menus(directory).flatMap(menu => menu.props.items.map(item => item.key)), ['/users']);
  const shared = layout('/', {...modern([]), mechanism: 'shared-key'});
  assert.deepEqual(labels(shared), []);
  assert.deepEqual(menus(shared), []);
  const roles = layout('/system/access', modern(['roles.read']));
  assert.deepEqual(labels(roles), ['Управление']);
  assert.deepEqual(menus(roles).flatMap(menu => menu.props.items.map(item => item.key)), ['/users', '/system/access']);
});
test('breadcrumb follows the displayed group and preserves special selected routes for wells, events and notifications', () => {
  for (const [path, expected, selected] of [
    ['/analytics', 'Контроль фонда / Аналитика', '/analytics'],
    ['/calculation-runs', 'Проверки и история / История расчётов', '/calculation-runs'],
    ['/upload-check', 'Проверки и история / Проверка файла', '/upload-check'],
    ['/events/23', 'Проверки и история / История событий', '/events'],
    ['/wells/9007199254740993?event=23', 'Проверки и история / История событий', '/events'],
    ['/wells/23?tab=telemetry', 'Контроль фонда / Карточка скважины', '/structure'],
    ['/telemetry/23', 'Контроль фонда / Телеметрия', '/structure'],
    ['/notifications', 'Контроль фонда / Уведомления', '/'],
    ['/users/23', 'Управление / Сотрудники', '/users'],
    ['/integrations', 'Управление / Источники данных', '/integrations'],
    ['/system/access', 'Управление / Управление доступом', '/system/access'],
  ]) {
    const tree = layout(path);
    assert.equal(tree.find(node => node.props.className === 'app-breadcrumb').props.children.join(''), expected, path);
    assert.ok(menus(tree).every(menu => menu.props.selectedKeys[0] === selected), path);
  }
});
test('denied route metadata remains available even when its navigation group is hidden', () => {
  const tree = layout('/analytics', modern([]));
  assert.deepEqual(labels(tree), ['Управление']);
  assert.equal(tree.find(node => node.props.className === 'app-breadcrumb').props.children.join(''), 'Контроль фонда / Аналитика');
  assert.equal(tree.find(node => node.type === 'Result').props.status, '403');
});

test('UA navigation uses current capabilities and employee work does not follow personal grant',()=>{
 const on={enabled:true,reason:'enabled'},off={enabled:false,reason:'permission_required'};
 const caps={tasks:on,self_history:off,self_usage:off,manager_work:off,manager_usage:off};
 const items=menus(layout('/work',modern(['ua.tasks.self']),caps)).flatMap(menu=>menu.props.items.map(item=>item.key));
 assert.ok(items.includes('/work'));assert.ok(!items.includes('/work/team'));
 const granted=menus(layout('/work/team',modern(['ua.work.employee.read']),{...caps,manager_work:on})).flatMap(menu=>menu.props.items.map(item=>item.key));assert.ok(granted.includes('/work/team'));
});

test('shortfall navigation remains independently reachable without operating reports grant',()=>{const p=modern(['wells.read','telemetry.read']);const tree=layout('/operating-reports?view=shortfall',p);const item=menus(tree).flatMap(menu=>menu.props.items).find(item=>item.key==='/operating-reports');assert.equal(item.label.props.to,'/operating-reports?view=shortfall');assert.equal(tree.some(node=>node.type==='Result'),false);assert.equal(layout('/operating-reports',p).some(node=>node.type==='Result'),true);});
