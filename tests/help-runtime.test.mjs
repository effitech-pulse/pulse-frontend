import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/index.ts',import.meta.url).pathname;
function nodes(tree){const out=[];React.Children.forEach(tree,n=>{if(React.isValidElement(n))out.push(n,...nodes(n.props.children));});return out;}
function layout(capabilities){const {AppLayout}=loadDependency('@/components/layout/AppLayout',parent,{react:{...React,useState:v=>[typeof v==='function'?v():v,()=>{}],useRef:v=>({current:v}),useEffect(){}},antd:{Button:'Button',Layout:Object.assign(()=>null,{Header:'Header',Content:'Content'}),Menu:'Menu',Space:'Space',Spin:'Spin',Tooltip:'Tooltip',Result:'Result'},'react-router-dom':{Link:'Link',Outlet:'Outlet',useLocation:()=>({pathname:'/help/user-guide/getting-started',search:'',key:'help'}),useNavigate:()=>()=>{}},'@/hooks/useUA':{useUA:()=>({capabilities})},'@/auth/AuthProvider':{useAuth:()=>({principal:{authenticated:true,mechanism:'session',account_id:'1',access_model:'rbac_v1',permission_keys:[],role:'viewer'}})},'@/theme/ThemeProvider':{useTheme:()=>({dark:false,toggle(){}})},'./WorkspaceMenu':{WorkspaceProfile:'Profile'},'@/hooks/useNotifications':{NotificationsPrivateContext:React.createContext({}),useNotifications:()=>({boundary:1,controller:{},count:0})},'@/components/notifications/NotificationsPanel':{NotificationBell:'Bell',NotificationNavigation:React.createContext({})}});return nodes(AppLayout({}));}
test('help header has honest breadcrumb, no fund selection, and no wells permission barrier',()=>{
 const tree=layout(null),crumb=tree.find(n=>n.props.className==='app-breadcrumb');assert.equal(React.Children.toArray(crumb.props.children).join(''),'Справка');
 assert.ok(!tree.some(n=>n.type==='Result'));assert.ok(tree.filter(n=>n.type==='Menu').every(n=>!n.props.selectedKeys.includes('/')));
});
test('help app-link predicate follows live UA capabilities without hiding guide content',()=>{
 const off={enabled:false},on={enabled:true},caps={tasks:off,self_history:off,self_usage:off,manager_work:off,manager_usage:off,product:off};
 const denied=layout(caps).find(n=>n.type==='Outlet').props.context.helpRouteEnabled;assert.equal(denied('/work'),false);assert.equal(denied('/work/team'),false);assert.equal(denied('/product/usage'),false);
 const allowed=layout({...caps,self_history:on,manager_usage:on,product:on}).find(n=>n.type==='Outlet').props.context.helpRouteEnabled;assert.equal(allowed('/work'),true);assert.equal(allowed('/work/team'),true);assert.equal(allowed('/product/usage'),true);
});
