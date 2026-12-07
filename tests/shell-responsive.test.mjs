import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/index.ts',import.meta.url).pathname;
function nodes(v,out=[]){if(Array.isArray(v))v.forEach(x=>nodes(x,out));else if(v?.props){out.push(v);nodes(v.props.children,out);}return out;}
function shell(width){
 const saved={window:globalThis.window,document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame};
 let pathname='/',active=null,focuses=0;const frames=[],media=[],states=[],deps=[],cleanups=[],effects=[];let cursor=0,effectCursor=0;
 const main={inert:false},body={style:{overflow:'auto'},dataset:{}};
 const trigger={classList:{contains:()=>false},focus(){if(!main.inert){active=trigger;focuses++;}}},close={classList:{contains:key=>key==='app-nav-close'},focus(){active=close;}},first={classList:{contains:()=>false},closest(){return null;},focus(){active=first;},contains(){return false;}},footer={classList:{contains:()=>false},closest:()=>({}),focus(){active=footer;}},outside={focus(){if(!main.inert)active=outside;}},panel={contains:node=>[close,first,footer].includes(node)};
 globalThis.window={matchMedia:query=>{const m={query,get matches(){return width<=Number(query.match(/\d+/)[0]);},addEventListener(_,fn){m.fn=fn;},removeEventListener(){}};media.push(m);return m;},scrollY:0};
 globalThis.document={body,get activeElement(){return active;},querySelector:s=>s==='.app-main'?main:s==='.app-nav-toggle'?trigger:s==='.app-nav-close'?close:first,getElementById:()=>null};globalThis.requestAnimationFrame=fn=>{frames.push(fn);return frames.length;};
 const react={...React,useState(initial){const i=cursor++;if(!states[i])states[i]={v:typeof initial==='function'?initial():initial};return[states[i].v,v=>{states[i].v=typeof v==='function'?v(states[i].v):v;}];},useRef(v){const i=cursor++;return states[i]??={current:v};},useEffect(fn,next){const i=effectCursor++;if(!deps[i]||next.some((v,j)=>!Object.is(v,deps[i][j]))){deps[i]=next;effects.push(()=>{cleanups[i]?.();cleanups[i]=fn();});}}};
 const {AppLayout,NavigationToggle}=loadDependency('@/components/layout/AppLayout',parent,{'@/components/ua/UAHelp':{UAHelpProvider:'UAHelpProvider',UAHelpMenu:'UAHelpMenu',UARequiredNotice:'UARequiredNotice'},'@/hooks/useUA':{useUA:()=>({capabilities:null})},'react':react,'antd':{Button:'Button',Layout:Object.assign(function Layout(){return null;},{Header:'Header',Content:'Content'}),Menu:'Menu',Space:'Space',Tooltip:'Tooltip',Result:'Result',Spin:'Spin'},'react-router-dom':{Link:'Link',Outlet:'Outlet',useLocation:()=>({pathname,search:''}),useNavigate:()=>()=>{}},'@/theme/ThemeProvider':{useTheme:()=>({dark:false,toggle(){}})},'./WorkspaceMenu':{WorkspaceProfile:'Profile'},'@/hooks/useNotifications':{NotificationsPrivateContext:React.createContext({}),useNotifications:()=>({boundary:1,controller:{},count:0})},'@/components/notifications/NotificationsPanel':{NotificationBell:'Bell',NotificationNavigation:React.createContext({})}});
 function render(afterCommit){cursor=0;effectCursor=0;const tree=AppLayout({});const aside=nodes(tree).find(n=>n.type==='aside');if(aside?.ref)aside.ref.current=panel;main.inert=Object.hasOwn(nodes(tree).find(n=>n.props.className==='app-main').props,'inert');afterCommit?.();for(const fn of effects.splice(0))fn();const button=nodes(tree).find(n=>n.type===NavigationToggle);if(button?.props.buttonRef)button.props.buttonRef.current=trigger;for(const fn of frames.splice(0))fn();return tree;}
 return{render,toggle(tree){nodes(tree).find(n=>n.type===NavigationToggle).props.onToggle();},resize(value){width=value;media.forEach(m=>m.fn?.());},route(value){pathname=value;},main,body,trigger,first,close,footer,outside,get focuses(){return focuses;},get active(){return active;},setActive(v){active=v;},restore(){cleanups.forEach(fn=>fn?.());for(const[k,v]of Object.entries(saved))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}};
}
test('900px starts as a left compact rail and toggle expands without mobile overlay; desktop defaults expanded',()=>{
 for(const [width,compact] of [[900,true],[768,true],[1024,false],[1440,false]]){const h=shell(width);try{let tree=h.render(),root=nodes(tree).find(n=>n.props.hasSider);assert.equal(root.props.className.includes('app-navigation-compact'),compact);assert.equal(nodes(tree).some(n=>n.props['aria-modal']),false);h.toggle(tree);tree=h.render();assert.equal(nodes(tree).find(n=>n.props.hasSider).props.className.includes('app-navigation-compact'),!compact);assert.equal(h.main.inert,false);h.route('/structure');tree=h.render();assert.equal(nodes(tree).find(n=>n.props.hasSider).props.className.includes('app-navigation-compact'),!compact,'desktop/rail navigation preserves chosen expansion on route changes');}finally{h.restore();}}
});
test('mobile overlay closes through Escape/backdrop/route, traps Tab, restores focus and releases body width lock',()=>{
 const h=shell(390);try{let tree=h.render();assert.equal(nodes(tree).some(n=>n.props['aria-modal']),false);h.toggle(tree);tree=h.render();let dialog=nodes(tree).find(n=>n.props['aria-modal']);assert.ok(dialog);assert.equal(h.main.inert,true);assert.equal(h.body.style.overflow,'hidden');
 let prevented=false;h.setActive(h.first);dialog.props.onKeyDown({key:'Tab',shiftKey:true,currentTarget:{querySelectorAll:()=>[h.first,h.close]},preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(h.active,h.close);prevented=false;dialog.props.onKeyDown({key:'Tab',shiftKey:false,currentTarget:{querySelectorAll:()=>[h.first,h.close]},preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(h.active,h.first);
 dialog.props.onKeyDown({key:'Escape',preventDefault(){},stopPropagation(){}});tree=h.render();assert.equal(nodes(tree).some(n=>n.props['aria-modal']),false);assert.equal(h.main.inert,false);assert.equal(h.body.style.overflow,'auto');assert.ok(h.focuses>0);assert.equal(h.active,h.trigger);
 h.toggle(tree);tree=h.render();nodes(tree).find(n=>n.props.className==='app-nav-backdrop').props.onClick();h.render();assert.equal(h.main.inert,false);
 tree=h.render();h.toggle(tree);h.render();h.route('/structure');h.render();tree=h.render();assert.equal(nodes(tree).some(n=>n.props['aria-modal']),false);assert.equal(h.main.inert,false);
 tree=h.render();h.toggle(tree);tree=h.render();nodes(tree).find(n=>n.props.className==='app-nav-close app-icon-button').props.onClick();h.render();assert.equal(h.main.inert,false);
 h.resize(900);tree=h.render();assert.ok(nodes(tree).find(n=>n.props.hasSider).props.className.includes('app-navigation-compact'));
 h.resize(390);tree=h.render();h.toggle(tree);h.render();assert.equal(h.main.inert,true);h.resize(900);h.render();assert.equal(h.main.inert,false);assert.equal(h.active,h.trigger,'breakpoint change restores focus after main is no longer inert');
 }finally{h.restore();}
});

test('breakpoint changes restore any hidden sidebar focus and route close preserves destination heading focus',()=>{
 const h=shell(390);try{let tree=h.render();h.toggle(tree);h.render();h.setActive(h.footer);h.resize(900);h.render();assert.equal(h.main.inert,false);assert.equal(h.active,h.trigger,'hidden mobile footer focus returns to trigger');
 h.setActive(h.first);h.resize(390);h.render();assert.equal(h.active,h.trigger,'compact rail link cannot remain focused in hidden mobile sidebar');
 tree=h.render();h.toggle(tree);h.render();h.setActive(h.footer);h.resize(900);h.setActive(h.outside);h.render();assert.equal(h.active,h.outside,'deliberate focus outside the sidebar wins over pending resize restoration');
 h.resize(390);tree=h.render();h.toggle(tree);h.render();h.route('/notifications');h.render(()=>h.outside.focus());h.render();assert.equal(h.active,h.outside,'destination route heading wins over modal invoker restoration');assert.equal(h.main.inert,false);
 }finally{h.restore();}
});

test('mobile account popup keeps Escape and Tab available to the dropdown before closing the drawer',()=>{
 const h=shell(390);try{
  let tree=h.render();h.toggle(tree);tree=h.render();
  const dialog=nodes(tree).find(n=>n.props['aria-modal']);
  for(const key of ['Escape','Tab']){
   let prevented=false,stopped=false;
   dialog.props.onKeyDown({key,target:{closest:selector=>selector.includes('data-account-menu')?{}:null},currentTarget:{querySelectorAll(){throw Error('account popup must own its keyboard events');}},preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
   tree=h.render();assert.equal(prevented,false);assert.equal(stopped,false);
   assert.equal(nodes(tree).some(n=>n.props['aria-modal']),true,'popup Escape does not close its parent navigation');
  }
 }finally{h.restore();}
});
