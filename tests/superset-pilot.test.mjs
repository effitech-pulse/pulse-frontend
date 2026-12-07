import test from 'node:test';
import assert from 'node:assert/strict';
import {can} from '../src/auth/authorization.ts';
import {canUseSupersetPilot, prepareSupersetTheme} from '../src/lib/supersetPilot.ts';

const session = {mode:'local', principal:{account_id:12, authenticated:true, mechanism:'session', role:'technologist'}, can:(...keys)=>keys.every(key=>key==='analytics.read'), privateBlocked:false};
test('pilot only accepts genuine current local operator sessions', () => {
  assert.equal(canUseSupersetPilot(session), true);
  assert.equal(canUseSupersetPilot({...session, principal:{...session.principal, role:'admin'}}), true);
  for (const change of [{mode:'legacy'}, {principal:{...session.principal,mechanism:'api_key'}}, {privateBlocked:true}, {can:()=>false}, {principal:null}, {principal:{...session.principal,account_id:null}}, {principal:{...session.principal,account_id:0}}, {principal:{...session.principal,account_id:-1}}, {principal:{...session.principal,authenticated:false}}, {principal:{...session.principal,role:'viewer'}}]) {
    assert.equal(canUseSupersetPilot({...session,...change}), false);
  }
});
test('native theme follows the iframe color scheme instead of a saved explicit mode', () => {
  const values=new Map([['superset-theme-mode','dark']]);
  const storage={setItem:(key,value)=>values.set(key,value)};
  assert.equal(prepareSupersetTheme(storage),true);
  assert.equal(values.get('superset-theme-mode'),'system');
  values.set('superset-theme-mode','default');
  assert.equal(prepareSupersetTheme(storage),true);
  assert.equal(values.get('superset-theme-mode'),'system');
  assert.equal(prepareSupersetTheme({setItem:()=>{throw new Error('blocked')}}),false);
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
test('PREP validation preserves server-scoped zero and the exclusive UTC window', async () => {
  const {parseSupersetContext}=await import('../src/lib/supersetPilot.ts');
  const parsed=parseSupersetContext(prep);
  assert.equal(parsed.kind,'prep');
  assert.equal(parsed.metadata.catalog_wells,73);
  assert.equal(parsed.metadata.telemetry_wells,0);
  assert.equal(parsed.metadata.start,'2026-10-17T00:00:00Z');
  assert.equal(parsed.metadata.end,'2026-10-24T00:00:00+00:00');
  assert.equal(parseSupersetContext({...prep,catalog_wells:0}).metadata.catalog_wells,0);
});
test('legacy sessions have no PREP context and incomplete provenance fails closed', async () => {
  const {parseSupersetContext}=await import('../src/lib/supersetPilot.ts');
  assert.deepEqual(parseSupersetContext({allowed:true,account_id:12,role:'technologist'}),{kind:'legacy'});
  for(const value of [{...prep,data_mode:'archive'}, {...prep,data_mode:null}, {...prep,origin:'clickhouse_archive'}, {...prep,aggregation:'last_in_hour'}, {allowed:true,account_id:12,role:'technologist',start:prep.start}, {...prep,snapshot_id:'invalid'}]) assert.equal(parseSupersetContext(value).kind,'invalid');
  const partial={...prep}; delete partial.end;
  assert.equal(parseSupersetContext(partial).kind,'invalid');
});
test('missing metadata remains unavailable while malformed intervals and counts are rejected', async () => {
  const {parseSupersetContext}=await import('../src/lib/supersetPilot.ts');
  const unknown=parseSupersetContext({...prep,start:null,end:null,as_of_date:null,catalog_wells:null,telemetry_wells:null});
  assert.equal(unknown.kind,'prep');
  assert.deepEqual(unknown.metadata,{snapshot_id:prep.snapshot_id,start:null,end:null,as_of_date:null,catalog_wells:null,telemetry_wells:null});
  for(const change of [
    {catalog_wells:-1}, {catalog_wells:101}, {catalog_wells:0,telemetry_wells:1},
    {catalog_wells:1.5}, {catalog_wells:'73'}, {telemetry_wells:false}, {telemetry_wells:NaN},
    {start:'2026-02-30T00:00:00Z'}, {start:'2026-10-17'}, {start:'2026-10-17T00:00:00+03:00'},
    {end:'2026-10-17T00:00:00Z'}, {end:'2026-10-25T00:00:00Z'},
    {start:'2026-10-17T01:00:00Z'}, {as_of_date:'2026-02-30'}, {as_of_date:0},
  ]) assert.equal(parseSupersetContext({...prep,...change}).kind,'invalid',JSON.stringify(change));
});

const dev = {...prep, data_mode:'dev_test', origin:'dev_seed_v2', catalog_wells:100, telemetry_wells:100};
test('dev metadata accepts only the distinct exact dev tuple and seven UTC days', async () => {
  const {parseSupersetContext}=await import('../src/lib/supersetPilot.ts');
  const result=parseSupersetContext(dev);
  assert.equal(result.kind,'dev');
  assert.equal(result.metadata.catalog_wells,100);
  assert.equal(parseSupersetContext({...dev,catalog_wells:0,telemetry_wells:0}).kind,'dev');
  for(const change of [{origin:'prep_telemetry_emulator'},{data_mode:'prep_test'},{aggregation:'hourly'},
    {start:null},{end:null},{as_of_date:null},{catalog_wells:null},{telemetry_wells:null},
    {catalog_wells:101},{telemetry_wells:101},{catalog_wells:0,telemetry_wells:1},
    {end:'2026-10-25T00:00:00Z'},{as_of_date:'2026-10-23'}, {snapshot_id:'bad'}]) {
    assert.equal(parseSupersetContext({...dev,...change}).kind,'invalid',JSON.stringify(change));
  }
  for(const key of Object.keys(prep).filter(key=>!['allowed','account_id','role'].includes(key))) {
    const partial={...dev}; delete partial[key];
    assert.equal(parseSupersetContext(partial).kind,'invalid',key);
  }
});


const modernPrincipal={...session.principal,role:'viewer',access_model:'rbac_v1',permission_keys:['analytics.read']};
const modernSession=principal=>({...session,principal,can:(...keys)=>can(principal,...keys)});
test('modern multi-role viewer projection is admitted by actual analytics capability without role translation',()=>{
  assert.equal(canUseSupersetPilot(modernSession(modernPrincipal)),true);
  assert.equal(modernPrincipal.role,'viewer');
  for(const role of ['admin','technologist','custom-projection']) {
    assert.equal(canUseSupersetPilot(modernSession({...modernPrincipal,role})),true,role);
    assert.equal(canUseSupersetPilot(modernSession({...modernPrincipal,role,permission_keys:[]})),false,role);
  }
});
test('actual permission parsing denies missing, malformed, unknown or unrelated modern grants',()=>{
  for(const permission_keys of [undefined,null,'analytics.read',{'analytics.read':true},[],['wells.read'],['analytics.read',42],['analytics.read',null],['analytics.read','unknown.permission']]) {
    assert.equal(canUseSupersetPilot(modernSession({...modernPrincipal,permission_keys})),false,JSON.stringify(permission_keys));
  }
});
test('model selection fails closed independently of a permissive capability callback',()=>{
  for(const access_model of [null,'','unknown',false,0,{},[]]) {
    assert.equal(canUseSupersetPilot({...session,principal:{...modernPrincipal,role:'admin',access_model}}),false,JSON.stringify(access_model));
  }
  for(const access_model of [undefined,'legacy']) {
    assert.equal(canUseSupersetPilot({...session,principal:{...modernPrincipal,role:'admin',access_model}}),true);
    assert.equal(canUseSupersetPilot({...session,principal:{...modernPrincipal,role:'technologist',access_model}}),true);
    assert.equal(canUseSupersetPilot({...session,principal:{...modernPrincipal,access_model}}),false);
  }
});
test('modern capabilities cannot bypass personal local session and nonempty identity guards',()=>{
  const valid=modernSession(modernPrincipal);
  for(const change of [{mode:'legacy'},{privateBlocked:true},{principal:null},
    ...[null,0,-1,1.5,Number.MAX_SAFE_INTEGER+1].map(account_id=>({principal:{...modernPrincipal,account_id}})),
    ...['api_key',undefined].map(mechanism=>({principal:{...modernPrincipal,mechanism}})),
    ...['',null,false,undefined].map(role=>({principal:{...modernPrincipal,role}})),
    {principal:{...modernPrincipal,authenticated:false}}]) assert.equal(canUseSupersetPilot({...valid,...change}),false,JSON.stringify(change));
});
test('modern viewer gateway session still requires exact account and unchanged role',async()=>{
  const {matchesSupersetSession}=await import('../src/lib/supersetPilot.ts');
  assert.equal(matchesSupersetSession({allowed:true,account_id:12,role:'viewer'},modernPrincipal),true);
  assert.equal(matchesSupersetSession({allowed:true,account_id:12,role:'admin'},modernPrincipal),false);
  assert.equal(matchesSupersetSession({allowed:true,account_id:13,role:'viewer'},modernPrincipal),false);
});
