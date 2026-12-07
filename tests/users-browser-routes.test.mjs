import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {loadDependency} from './load-dependency.mjs';
import {routeAccess} from '../src/auth/authorization.ts';
const parent=new URL('../src/index.ts',import.meta.url).pathname,require=createRequire(import.meta.url);
const local={authenticated:true,mechanism:'session',account_id:23,access_model:'rbac_v1',permission_keys:[],role:'viewer'};
test('canonical user directory stays private and management routes retain the existing read barrier',()=>{
 for(const path of ['/users','/users/','/users/9007199254740993','/people/23','/people/new','/people/23/edit'])assert.equal(routeAccess(local,path),true,path);
 for(const path of ['/users/new','/users/23/edit','/users/new//','/users/%6Eew','/%75sers/23/%65dit','/system/access/users/23/edit'])assert.equal(routeAccess(local,path),false,path);
 for(const path of ['/users','/users/23'])for(const principal of [null,{...local,authenticated:false},{...local,mechanism:'shared-key'},{...local,account_id:null}])assert.equal(routeAccess(principal,path),false);
 const manager={...local,permission_keys:['users.read']};assert.equal(routeAccess(manager,'/users/new'),true);assert.equal(routeAccess(manager,'/users/23/edit'),true);
});
test('legacy browser aliases preserve exact suffix, query, hash and history state while canonical reload targets are direct',()=>{
 let location;
 const {router,LegacyUsersRedirect}=loadDependency('@/router',parent,{'@/components/layout/AppLayout':{AppLayout:()=>null},'react-router-dom':{...require('react-router-dom'),createBrowserRouter:routes=>routes,useLocation:()=>location}});
 assert.equal(typeof LegacyUsersRedirect,'function');const routes=router[0].children;
 for(const path of ['users','users/:id','users/new','users/:id/edit'])assert.ok(routes.some(r=>r.path===path),path);
 assert.equal(routes.find(r=>r.path==='users/new').element.type,routes.find(r=>r.path==='users/:id/edit').element.type);
 for(const [pathname,want] of [['/people','/users'],['/people/','/users/'],['/people/9007199254740993','/users/9007199254740993'],['/people/23/edit','/users/23/edit'],['/people/new','/users/new'],['/system/access/users/23/edit','/users/23/edit'],['/system/access/users/new','/users/new'],['/pe%6fple/23','/users/23'],['/%70eople/23','/users/23'],['/system/access/%75sers/23/edit','/users/23/edit'],['/pe%6fple/%39%30%30%37/edit','/users/%39%30%30%37/edit']]){
  location={pathname,search:'?table.people=%7B%22pageSize%22%3A25%7D&search=%25_%20Цех',hash:'#profile',state:{returnTo:'/users'}};
  const leaf=require('react-router-dom').matchRoutes(router,pathname).at(-1).route;assert.equal(leaf.element.type,LegacyUsersRedirect,pathname);
  const redirect=LegacyUsersRedirect();assert.deepEqual(redirect.props.to,{pathname:want,search:location.search,hash:'#profile'});assert.equal(redirect.props.replace,true);assert.equal(redirect.props.state,location.state);
 }
});
