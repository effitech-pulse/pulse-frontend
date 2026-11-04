import {Alert,Button} from 'antd';
import type {UADirectory} from '../../lib/uaController';

/** Purpose=assign controls stay inside both task dialogs, alongside their draft. */
export function UAAssigneeDirectory({directory,pending,onLoad}:{directory:UADirectory;pending:boolean;onLoad:(next:boolean)=>void}){
 const busy=pending||directory.loading;
 return <section className="ua-stack" aria-label="Справочник исполнителей">
  {directory.loading&&<p role="status">Загрузка исполнителей…</p>}
  {directory.error?<Alert type="warning" message={directory.error.message} action={<Button disabled={busy} onClick={()=>onLoad(!directory.error!.restart&&directory.next!==null)}>{directory.error.restart?'Обновить список с начала':'Повторить загрузку исполнителей'}</Button>}/>:directory.next&&<Button disabled={busy} onClick={()=>onLoad(true)}>Загрузить ещё исполнителей</Button>}
 </section>;
}
