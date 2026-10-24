import test from 'node:test';
import assert from 'node:assert/strict';
import {canUseSupersetPilot, navigateSupersetFrame, prepareSupersetTheme} from '../src/lib/supersetPilot.ts';

const session = {mode:'local', principal:{account_id:12, authenticated:true, role:'technologist'}, canOperate:true, privateBlocked:false};
test('pilot only accepts genuine current local operator sessions', () => {
  assert.equal(canUseSupersetPilot(session), true);
  assert.equal(canUseSupersetPilot({...session, principal:{...session.principal, role:'admin'}}), true);
  for (const change of [{mode:'legacy'}, {privateBlocked:true}, {canOperate:false}, {principal:null}, {principal:{...session.principal,account_id:null}}, {principal:{...session.principal,account_id:0}}, {principal:{...session.principal,account_id:-1}}, {principal:{...session.principal,authenticated:false}}, {principal:{...session.principal,role:'viewer'}}]) {
    assert.equal(canUseSupersetPilot({...session,...change}), false);
  }
});
test('toolbar navigation uses existing browsing context and rejects escaping URLs', () => {
  const visits=[];
  const frame={contentWindow:{location:{assign: url => visits.push(url)}}};
  assert.equal(navigateSupersetFrame(frame,'/bi/dashboard/list/'),true);
  assert.deepEqual(visits,['/bi/dashboard/list/']);
  for(const url of ['https://example.com/bi/', '//example.com/bi/', '/bi/../admin/', '/bi/login/', '/api/v1/wells']) assert.equal(navigateSupersetFrame(frame,url),false);
  assert.equal(navigateSupersetFrame(null,'/bi/dashboard/list/'),false);
  assert.equal(visits.length,1);
});
test('native theme is initialized before boot without mounting or reloading vendor editor', () => {
  const values=new Map();
  const storage={setItem:(key,value)=>values.set(key,value)};
  assert.equal(prepareSupersetTheme(storage,false),true);
  assert.equal(values.get('superset-theme-mode'),'default');
  assert.equal(prepareSupersetTheme(storage,true),true);
  assert.equal(values.get('superset-theme-mode'),'dark');
  assert.equal(prepareSupersetTheme({setItem:()=>{throw new Error('blocked')}},true),false);
});

test('health cannot admit HTML, disallowed, malformed or another account/role', async () => {
  const {matchesSupersetSession}=await import('../src/lib/supersetPilot.ts');
  assert.equal(matchesSupersetSession({allowed:true,account_id:12,role:'technologist'},session.principal),true);
  for(const body of [null, '<html>login</html>', {}, {allowed:false,account_id:12,role:'technologist'}, {allowed:true,account_id:13,role:'technologist'}, {allowed:true,account_id:12,role:'admin'}, {allowed:true,account_id:'12',role:'technologist'}]) assert.equal(matchesSupersetSession(body,session.principal),false);
});

test('frame readiness requires native app bootstrap rather than a matching error-page URL', async () => {
  const {isSupersetBootDocument}=await import('../src/lib/supersetPilot.ts');
  assert.equal(isSupersetBootDocument('text/html','{"user":{"userId":12},"common":{}}'),true);
  for(const [contentType,bootstrap] of [['text/html',null],['text/html',''],['text/plain',null],['application/json','{"error":"unavailable"}'],['text/html','not json'],['text/html','null'],['text/html','[]']]) assert.equal(isSupersetBootDocument(contentType,bootstrap),false);
});
