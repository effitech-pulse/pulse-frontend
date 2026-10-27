import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
import {legacyAuth} from './auth-fixture.mjs';
const parent=fileURLToPath(import.meta.url),require=createRequire(import.meta.url);
test('full page destinations replace notification drawer and audit feature routes',()=>{
 const {router}=loadDependency('@/router',parent,{'@/components/layout/AppLayout':{AppLayout:()=>null},'react-router-dom':{...require('react-router-dom'),createBrowserRouter:r=>r}});
 const routes=router[0].children;
 assert.ok(routes.some(r=>r.path==='notifications'));
 assert.ok(routes.some(r=>r.path==='calculation-runs'));
 assert.equal(routes.some(r=>r.path==='audit'),false);
 assert.equal(routes.find(r=>r.path==='accounts').element.props.to,'/people');
});
test('notification route needs a private session but no unrelated wells permission; run route respects history grants',()=>{
 const {routeAccess}=loadDependency('@/auth/authorization',parent,{});
 const principal={...legacyAuth('viewer').principal,mechanism:'session',access_model:'rbac_v1',permission_keys:[]};
 assert.equal(routeAccess(principal,'/notifications'),true);
 assert.equal(routeAccess({...principal,mechanism:'api_key'},'/notifications'),false);
 assert.equal(routeAccess(principal,'/calculation-runs'),false);
 assert.equal(routeAccess({...principal,permission_keys:['cohort.runs.read','risks.read','wells.read']},'/calculation-runs'),true);
});
test('retired Connector tabs and unknown bookmarks open ordinary source list, preserving valid tools',()=>{
 const {integrationTab}=loadDependency('@/lib/integrationNavigation',parent,{});
 for(const value of ['connector','emulator','unknown','',null])assert.equal(integrationTab(value),'sources');
 for(const value of ['sources','mapping','logs','wells'])assert.equal(integrationTab(value),value);
});
