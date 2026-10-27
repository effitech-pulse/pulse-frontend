import {useLayoutEffect,useRef} from 'react';
import {useLocation,useOutletContext} from 'react-router-dom';
import {NotificationsPanel,actionID,useNotificationNavigation} from '@/components/notifications/NotificationsPanel';
import type {useNotifications} from '@/hooks/useNotifications';
export function NotificationsPage(){
 const {notifications}=useOutletContext<{notifications:ReturnType<typeof useNotifications>}>();
 const heading=useRef<HTMLHeadingElement>(null), location=useLocation(), navigation=useNotificationNavigation();
 useLayoutEffect(()=>{const id=location.state?.notification; (typeof id==='string'?document.getElementById(actionID(id))??heading.current:heading.current)?.focus();},[location.key]);
 return <NotificationsPanel notifications={notifications} headingRef={heading} onOpen={navigation.remember}/>;
}
