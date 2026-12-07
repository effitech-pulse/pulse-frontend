import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
const parent = new URL('../src/index.ts', import.meta.url).pathname;
function profile(auth, errors = [], hooks = {}) {
  const {WorkspaceProfile} = loadDependency('@/components/layout/WorkspaceMenu', parent, {
    react: {...React, useState: () => [false, () => {}], useId: () => 'account-menu-test', ...hooks},
    '@/auth/AuthProvider': {useAuth: () => auth},
    antd: {App: {useApp: () => ({message: {error: error => errors.push(error)}})}, Button: 'Button', Dropdown: 'Dropdown'},
    'react-router-dom': {Link: 'Link'},
  });
  return WorkspaceProfile({});
}
function nodes(value, result = []) {
  if (Array.isArray(value)) value.forEach(child => nodes(child, result));
  else if (value?.props) { result.push(value); nodes(value.props.children, result); }
  return result;
}
test('the entire named account control opens the menu rather than navigating directly', () => {
  const tree = profile({mode: 'local', principal: {access_id: '9007199254740993', name: 'Технолог'}, logout() {}});
  const dropdown = nodes(tree).find(node => node.type === 'Dropdown');
  const trigger = dropdown.props.children;
  assert.ok(nodes(trigger).some(node => node.props.children === 'Технолог'));
  assert.equal(nodes(tree).some(node => node.type === 'Link'), false);
  const item = dropdown.props.menu.items.find(item => item.key === 'profile');
  assert.equal(item.label.props.to, '/users/9007199254740993');
});
test('shared sessions expose no local account actions and malformed modern IDs cannot open another profile', () => {
  const shared = profile({mode: 'shared', principal: {access_id: '23', name: 'Общий'}, logout() {throw Error('forbidden');}});
  assert.equal(nodes(shared).some(node => node.type === 'Dropdown' || node.type === 'Link'), false);
  const invalid = profile({mode: 'local', principal: {access_id: 'invalid', account_id: 23}, logout() {}});
  const dropdown = nodes(invalid).find(node => node.type === 'Dropdown');
  assert.equal(dropdown.props.menu.items.some(item => item.key === 'profile'), false);
  assert.equal(dropdown.props.menu.items.some(item => item.key === 'logout'), true);
});
test('logout uses the auth boundary and reports rejection without unhandled promise failure', async () => {
  let calls = 0;
  const errors = [];
  const tree = profile({mode: 'local', principal: {access_id: '23'}, logout: async () => {calls++; throw Error('Сеанс не завершён');}}, errors);
  nodes(tree).find(node => node.type === 'Dropdown').props.menu.items.find(item => item.key === 'logout').onClick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  assert.equal(errors.length, 1);
});
test('the account popup belongs to the mobile dialog rather than the inert main content', () => {
  const tree = profile({mode: 'local', principal: {access_id: '23'}, logout() {}});
  const dropdown = nodes(tree).find(node => node.type === 'Dropdown');
  const aside = {role: 'dialog'};
  const trigger = {closest: selector => selector === '.app-sidebar' ? aside : null, ownerDocument: {body: {}}};
  assert.equal(typeof dropdown.props.getPopupContainer, 'function', 'popup must remain in its owning dialog');
  assert.equal(dropdown.props.getPopupContainer(trigger), aside);
  trigger.closest = () => null;
  assert.equal(dropdown.props.getPopupContainer(trigger), trigger.ownerDocument.body);
});
test('adding a noninteractive account header preserves the native dropdown focus entry into its menu', () => {
  let focused = 0;
  const menu = {focus() {focused++;}};
  const tree = profile({mode: 'local', principal: {access_id: '23'}, logout() {}}, [], {
    useRef: () => ({current: null}),
    useImperativeHandle: (ref, create) => {ref.current = create();},
  });
  const popup = nodes(tree).find(node => node.type === 'Dropdown').props.popupRender(React.createElement('Menu'));
  const ref = {current: null};
  assert.equal(typeof popup.type.render, 'function', 'popup must forward the native dropdown focus handle');
  const rendered = popup.type.render(popup.props, ref);
  const nativeMenu = nodes(rendered).find(node => node.type === 'Menu');
  assert.ok(nativeMenu.ref, 'native menu must receive the forwarded focus reference');
  nativeMenu.ref.current = menu;
  ref.current.focus();
  assert.equal(focused, 1);
});
test('an expanded account button identifies the actual menu for assistive navigation', () => {
  const tree = profile({mode: 'local', principal: {access_id: '23'}, logout() {}}, [], {useState: () => [true, () => {}]});
  const dropdown = nodes(tree).find(node => node.type === 'Dropdown');
  assert.equal(dropdown.props.children.props['aria-expanded'], true);
  assert.equal(dropdown.props.children.props['aria-controls'], dropdown.props.menu.id);
  assert.ok(dropdown.props.menu.id);
});
test('Tab cannot move focus into the outgoing popup after the native dropdown restores its trigger', () => {
  const tree = profile({mode: 'local', principal: {access_id: '23'}, logout() {}}, [], {
    useRef: () => ({current: null}), useImperativeHandle() {},
  });
  const popup = nodes(tree).find(node => node.type === 'Dropdown').props.popupRender(React.createElement('Menu'));
  const rendered = popup.type.render(popup.props, {current: null});
  assert.equal(typeof rendered.props.onKeyDown, 'function', 'outgoing portal must guard the browser Tab default');
  for (const shiftKey of [false, true]) {
    let prevented = false;
    rendered.props.onKeyDown({key: 'Tab', shiftKey, preventDefault() {prevented = true;}, stopPropagation() {throw Error('native dropdown must receive Tab');}});
    assert.equal(prevented, true);
  }
  rendered.props.onKeyDown({key: 'Escape', preventDefault() {throw Error('Escape belongs to the native dropdown');}});
});
