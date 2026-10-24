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

const prep = {
  allowed:true, account_id:12, role:'technologist', data_mode:'prep_test',
  snapshot_id:'238fc383-2b3d-4d0b-b54e-10afc376bf51',
  start:'2026-10-17T00:00:00Z', end:'2026-10-24T00:00:00+00:00',
  as_of_date:'2026-10-24', origin:'prep_telemetry_emulator', aggregation:'sampled_hourly',
  catalog_wells:73, telemetry_wells:0,
};
test('PREP context preserves server-scoped zero and displays the exclusive UTC window', async () => {
  const {parseSupersetContext, supersetContextLabels}=await import('../src/lib/supersetPilot.ts');
  const parsed=parseSupersetContext(prep);
  assert.equal(parsed.kind,'prep');
  assert.equal(parsed.metadata.catalog_wells,73);
  assert.equal(parsed.metadata.telemetry_wells,0);
  assert.deepEqual(supersetContextLabels(parsed.metadata),[
    'Период: [17.10.2026, 24.10.2026) UTC',
    'Телеметрия: 0 из 73 доступных скважин',
    'Журнал по 24.10.2026',
  ]);
  assert.equal(supersetContextLabels(parseSupersetContext({...prep,catalog_wells:0}).metadata)[1], 'В наборе нет доступных вам скважин');
});
test('legacy sessions have no PREP context and incomplete provenance fails closed', async () => {
  const {parseSupersetContext}=await import('../src/lib/supersetPilot.ts');
  assert.deepEqual(parseSupersetContext({allowed:true,account_id:12,role:'technologist'}),{kind:'legacy'});
  for(const value of [{...prep,data_mode:'archive'}, {...prep,data_mode:null}, {...prep,origin:'clickhouse_archive'}, {...prep,aggregation:'last_in_hour'}, {allowed:true,account_id:12,role:'technologist',start:prep.start}, {...prep,snapshot_id:'invalid'}]) assert.equal(parseSupersetContext(value).kind,'invalid');
  const partial={...prep}; delete partial.end;
  assert.equal(parseSupersetContext(partial).kind,'invalid');
});
test('missing metadata remains unavailable while malformed intervals and counts are rejected', async () => {
  const {parseSupersetContext,supersetContextLabels}=await import('../src/lib/supersetPilot.ts');
  const unknown=parseSupersetContext({...prep,start:null,end:null,as_of_date:null,catalog_wells:null,telemetry_wells:null});
  assert.equal(unknown.kind,'prep');
  assert.deepEqual(supersetContextLabels(unknown.metadata),['Период недоступен','Покрытие недоступно','Дата журнала недоступна']);
  for(const change of [
    {catalog_wells:-1}, {catalog_wells:101}, {catalog_wells:0,telemetry_wells:1},
    {catalog_wells:1.5}, {catalog_wells:'73'}, {telemetry_wells:false}, {telemetry_wells:NaN},
    {start:'2026-02-30T00:00:00Z'}, {start:'2026-10-17'}, {start:'2026-10-17T00:00:00+03:00'},
    {end:'2026-10-17T00:00:00Z'}, {end:'2026-10-25T00:00:00Z'},
    {start:'2026-10-17T01:00:00Z'}, {as_of_date:'2026-02-30'}, {as_of_date:0},
  ]) assert.equal(parseSupersetContext({...prep,...change}).kind,'invalid',JSON.stringify(change));
});
