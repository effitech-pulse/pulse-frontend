import {Alert} from 'antd';
import {UAReadRetry} from './UAReadRetry';
import type {UADirectory} from '../../lib/uaController';

/** Purpose=assign controls stay inside both task dialogs, alongside their draft. */
export function UAAssigneeDirectory({directory,pending,onLoad}:{directory:UADirectory;pending:boolean;onLoad:(next:boolean)=>void}){
 const busy=pending||directory.loading;
 return <section className="ua-stack" aria-label="Справочник исполнителей">
  {directory.loading&&<p role="status">Загрузка исполнителей…</p>}
  {directory.error?<div className="ua-stack ua-assignee-error"><Alert type="warning" message={directory.error.message}/><UAReadRetry scope="employees" disabled={busy} onRetry={()=>onLoad(!directory.error!.restart&&directory.next!==null)}>{directory.error.restart?'Обновить список с начала':'Повторить загрузку исполнителей'}</UAReadRetry></div>:directory.next&&<UAReadRetry scope="employees" disabled={busy} onRetry={()=>onLoad(true)}>Загрузить ещё исполнителей</UAReadRetry>}
 </section>;
}
