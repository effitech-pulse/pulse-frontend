import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import * as routing from 'react-router-dom';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/index.ts',import.meta.url).pathname;

// Runs the actual page, arrival effects and MemoryRouter navigation. The harness
// queues page effects after SSR; it does not claim browser DOM/focus coverage.
for(const pathname of ['/users/1/edit','/system/access/%75sers/1/edit'])test(`editor arrival retains opaque query, hash and state: ${pathname}`,async()=>{
 let effects=[];
 const Empty=()=>null;
 const {AccountsPage}=loadDependency('@/pages/AccountsPage',parent,{
  react:{...React,useEffect:fn=>effects.push(fn)},
  antd:{App:{useApp:()=>({message:{info(){}},modal:{}})},Alert:Empty,Button:Empty,Drawer:Empty,Skeleton:Empty,Space:Empty},
  '@tanstack/react-query':{useQuery:()=>({data:[],isPending:false,isError:false}),useQueryClient:()=>({})},
  'react-router-dom':{...routing,useBlocker:()=>({state:'unblocked'})},
  '@/auth/AuthProvider':{useAuth:()=>({mode:'local',principal:{access_model:'rbac_v1',graph_revision:'1'},privateEpoch:0,can:()=>true,capturePrivate:()=>({current:()=>true})})},
  '@/api/access':{managementApi:{permissions:async()=>[],user:async()=>new Promise(()=>{})}},
  '@/components/access/UserAccessDrawer':{UserAccessDrawer:Empty},
  '@/components/access/GroupsPanel':{GroupsPanel:Empty},'@/components/access/RolesPanel':{RolesPanel:Empty},
 });
 function NavigateEffect({to,...options}){const navigate=routing.useNavigate();effects.push(()=>navigate(to,options));return null;}
 const {LegacyUsersRedirect}=loadDependency('@/router',parent,{'@/components/layout/AppLayout':{AppLayout:Empty},'react-router-dom':{...routing,createBrowserRouter:routes=>routes,Navigate:NavigateEffect}});
 const state={returnTo:'/users?tag=a',opaque:{run:'9007199254740993'}};
 const router=routing.createMemoryRouter([{path:'/users/:id/edit',element:React.createElement(AccountsPage,{userEditorID:'1'})},{path:'/system/access/users/*',element:React.createElement(LegacyUsersRedirect)}],{initialEntries:[{pathname,search:'?origin=manual&x=%2F&tag=a&tag=b',hash:'#edit',state}]});
 const originalLayoutEffect=React.useLayoutEffect,originalDocument=globalThis.document,originalWindow=globalThis.window;
 React.useLayoutEffect=fn=>{fn();};globalThis.document={getElementById:()=>null};globalThis.window={addEventListener(){},removeEventListener(){}};
 try{
  for(let n=0;n<3;n++){
   effects=[];renderToStaticMarkup(React.createElement(routing.RouterProvider,{router}));
   for(const effect of effects)effect();
   await Promise.resolve();
  }
  const location=router.state.location,params=new URLSearchParams(location.search);
  assert.equal(location.pathname,'/users/1/edit');assert.equal(params.get('tab'),'groups');
  assert.equal(params.get('origin'),'manual');assert.equal(params.get('x'),'/');assert.deepEqual(params.getAll('tag'),['a','b']);
  assert.equal(location.hash,'#edit');assert.deepEqual(location.state,state);assert.equal(router.state.historyAction,'REPLACE');
 }finally{router.dispose();React.useLayoutEffect=originalLayoutEffect;globalThis.document=originalDocument;globalThis.window=originalWindow;}
});
