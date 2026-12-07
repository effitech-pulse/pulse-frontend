import { lazy } from 'react';
import { Navigate, createBrowserRouter, useLocation } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';

import {HelpRoute} from '@/components/help/HelpRoute';

// Lazy pages → каждый экран в своём чанке (antd/charts грузятся по требованию).
const OperatingReportsPage=lazy(()=>import('@/pages/OperatingReportsPage').then(m=>({default:m.OperatingReportsRoute})));
const ProductUsagePage=lazy(()=>import('@/pages/ProductUsagePage').then(m=>({default:m.ProductUsagePage})));
const WorkPage=lazy(()=>import('@/pages/WorkPage').then(m=>({default:m.WorkPage})));
const TeamWorkPage=lazy(()=>import('@/pages/TeamWorkPage').then(m=>({default:m.TeamWorkPage})));
const UATaskPage=lazy(()=>import('@/pages/UATaskPage').then(m=>({default:m.UATaskPage})));
const Dashboard = lazy(() => import('@/pages/Dashboard').then((m) => ({ default: m.Dashboard })));
// Список скважин теперь — вкладка внутри «Структуры добычи» (StructurePage).
const WellEventRoute = lazy(() => import('@/pages/WellEventRoute').then(m => ({default:m.WellEventRoute})));
const EventsPage = lazy(() => import('@/pages/EventsPage').then(m => ({default:m.EventsPage})));
const EventDetailPage = lazy(() => import('@/pages/EventDetailPage').then(m => ({default:m.EventDetailPage})));
const MlRiskPage = lazy(() =>
  import('@/pages/MlRiskPage').then((m) => ({ default: m.MlRiskPage })),
);
const UploadCheckPage = lazy(() =>
  import('@/pages/UploadCheckPage').then((m) => ({ default: m.UploadCheckPage })),
);
const StructurePage = lazy(() =>
  import('@/pages/StructurePage').then((m) => ({ default: m.StructurePage })),
);
const NotificationsPage=lazy(()=>import('@/pages/NotificationsPage').then(m=>({default:m.NotificationsPage})));
const CalculationRunsPage=lazy(()=>import('@/pages/CalculationRunsPage').then(m=>({default:m.CalculationRunsPage})));
const supersetPilotEnabled = import.meta.env.VITE_SUPERSET_PILOT_ENABLED === 'true';
const AnalyticsPage = lazy(() => supersetPilotEnabled
  ? import('@/pages/SupersetPilotPage').then(m => ({default: m.SupersetPilotPage}))
  : import('@/pages/AnalyticsPage').then(m => ({default: m.AnalyticsPage})),
);
const IntegrationsPage = lazy(() => import('@/pages/IntegrationsPage').then(m => ({ default: m.IntegrationsPage })));
const TelemetryPage = lazy(() => import('@/pages/TelemetryPage').then(m => ({ default: m.TelemetryPage })));

const AccountsPage=lazy(()=>import('@/pages/AccountsPage').then(m=>({default:m.AccountsPage})));
const UserEditorPage=lazy(()=>import('@/pages/UserEditorPage').then(m=>({default:m.UserEditorPage})));
const PeoplePage=lazy(()=>import('@/pages/PeoplePage').then(m=>({default:m.PeoplePage})));
const EmployeeProfilePage=lazy(()=>import('@/pages/EmployeeProfilePage').then(m=>({default:m.EmployeeProfilePage})));
const NotificationAlertPage=lazy(()=>import('@/pages/NotificationAlertPage').then(m=>({default:m.NotificationAlertPage})));
const NotificationSourcePage=lazy(()=>import('@/pages/NotificationSourcePage').then(m=>({default:m.NotificationSourcePage})));
/** Old browser bookmarks keep their full opaque table query, fragment and history state. */
export function LegacyUsersRedirect(){
  const location=useLocation();
  const segments=location.pathname.split('/');
  const staticSegment=(value:string)=>{try{return decodeURIComponent(value).toLowerCase();}catch{return value.toLowerCase();}};
  const prefix=[['people'],['system','access','users']].find(parts=>parts.every((part,index)=>staticSegment(segments[index+1]??'')===part));
  const suffix=prefix?segments.slice(prefix.length+1):[];
  // Decode only the static match; opaque suffix segments keep their original encoding.
  const pathname='/users'+(suffix.length?'/'+suffix.join('/'):'');
  return <Navigate replace to={{pathname,search:location.search,hash:location.hash}} state={location.state}/>;
}
export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout supersetPilotEnabled={supersetPilotEnabled} />,
    children: [
      { index: true, element: <Dashboard /> },
      {path:'help',element:<HelpRoute/>},
      {path:'help/:guideId',element:<HelpRoute/>},
      {path:'help/:guideId/:articleId',element:<HelpRoute/>},
      {path:'help/*',element:<HelpRoute/>},
      {path:'product/usage',element:<ProductUsagePage/>},
      {path:'work',element:<WorkPage/>},
      {path:'work/team',element:<TeamWorkPage/>},
      {path:'work/tasks/:id',element:<UATaskPage/>},
      { path: 'wells', element: <Navigate to="/structure" replace /> },
      { path:'wells/:wellId/alerts/:alertId',element:<NotificationAlertPage/> },
      { path: 'wells/:wellId', element: <WellEventRoute /> },
      { path: 'events', element: <EventsPage /> },
      { path: 'events/:eventId', element: <EventDetailPage /> },
      { path: 'structure', element: <StructurePage /> },
      { path: 'ml-risk', element: <MlRiskPage /> },
      { path: 'upload-check', element: <UploadCheckPage /> },
      { path:'accounts',element:<Navigate to="/users" replace /> },
      { path:'system/access',element:<AccountsPage /> },
      { path:'users/new',element:<UserEditorPage /> },
      { path:'users/:id/edit',element:<UserEditorPage /> },
      { path:'users',element:<PeoplePage /> },
      { path:'users/:id',element:<EmployeeProfilePage /> },
      { path:'people/*',element:<LegacyUsersRedirect /> },
      { path:'system/access/users/*',element:<LegacyUsersRedirect /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'calculation-runs', element: <CalculationRunsPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path:'operating-reports',element:<OperatingReportsPage/> },
      { path:'integrations/source-overview',element:<NotificationSourcePage/> },
      { path: 'integrations', element: <IntegrationsPage /> },
      { path: 'telemetry/:wellId', element: <TelemetryPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
