import {Fragment,createElement,createContext,useContext,useEffect,useMemo,useRef,useSyncExternalStore,type ReactNode} from 'react';
import {uaApi} from '@/api/ua';
import {useAuth} from '@/auth/AuthProvider';
import {UAController} from '@/lib/uaController';
const unavailable=new UAController({api:uaApi,capturePrivate:()=>({current:()=>false}),refreshSessionVerified:async()=>false});
const UAContext=createContext<UAController>(unavailable);
export function UAProvider({children}:{children:ReactNode}){const auth=useAuth(),latest=useRef(auth);latest.current=auth;
 const personal=auth.mode==='local'&&auth.principal?.authenticated===true&&auth.principal.mechanism==='session'&&!auth.privateBlocked;
 const controller=useMemo(()=>new UAController({api:uaApi,capturePrivate:()=>latest.current.capturePrivate(),refreshSessionVerified:()=>latest.current.refreshSessionVerified()}),[auth.privateEpoch,personal]);
 useEffect(()=>{if(!personal)return;const wake=()=>{if(navigator.onLine&&document.visibilityState!=='hidden')void controller.refreshCapabilities();};wake();window.addEventListener('focus',wake);window.addEventListener('online',wake);document.addEventListener('visibilitychange',wake);return()=>{controller.dispose();window.removeEventListener('focus',wake);window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake);};},[controller,personal]);
 const snapshot=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);
 return createElement(UAContext.Provider,{value:controller},createElement(Fragment,{key:snapshot.capabilities?.generation??'unverified'},children));
}
export function useUA(){const controller=useContext(UAContext);const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);return {...state,controller};}
