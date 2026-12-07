import {useEffect,useState} from 'react';
import {Alert,Button,Select} from 'antd';
import {useAuth} from '@/auth/AuthProvider';
import {wellsApi,ngduApi,departmentsApi} from '@/api/wells';
import type {Well} from '@/api/types';
import type {OperatingSelection} from '@/api/operatingReports';
import {deviationFundOptions} from '@/lib/deviationSelection';
export function DeviationFundControls({value,onChange}:{value:OperatingSelection;onChange:(selection:OperatingSelection)=>void}){
 const [open,setOpen]=useState<string|null>(null);
 const auth=useAuth(),[revision,setRevision]=useState(0),[catalog,setCatalog]=useState<{epoch:number;wells:Well[];ngdus:{id:number;name:string}[];departments:{id:number;name:string}[]}|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const canRead=auth.can('wells.read')&&!auth.privateBlocked;
 useEffect(()=>{
  const abort=new AbortController(),ticket=auth.capturePrivate();setCatalog(null);setError('');setLoading(canRead);
  if(!canRead)return;
  void Promise.allSettled([wellsApi.list(false,undefined,value.include_archived?'all':'current',abort.signal),auth.can('references.read')?ngduApi.list():Promise.resolve([]),auth.can('references.read')?departmentsApi.list():Promise.resolve([])]).then(([wells,ngdus,departments])=>{
   if(!ticket.current()||abort.signal.aborted)return;
   if(wells.status==='rejected')setError('Каталог фонда недоступен. Выбор сохранён; можно использовать поиск скважины.');
   else setCatalog({epoch:auth.privateEpoch,wells:wells.value,ngdus:ngdus.status==='fulfilled'?ngdus.value:[],departments:departments.status==='fulfilled'?departments.value:[]});
   setLoading(false);
  });
  return ()=>abort.abort();
 },[auth.privateEpoch,canRead,value.include_archived,revision]);
 const current=catalog?.epoch===auth.privateEpoch?catalog:null;
 const options=deviationFundOptions(current?.wells??[],current?.ngdus??[],current?.departments??[],value);
 return <>
  {(['ngdu_ids','department_ids','well_ids'] as const).map((key,index)=><label className="operating-field" key={key} onKeyDownCapture={event=>{if(event.key==="Tab"){setOpen(null);event.stopPropagation();}}}>{['НГДУ','Цех','Скважины'][index]}<Select open={open===key} onOpenChange={visible=>setOpen(visible?key:null)} mode="multiple" maxCount={10000} maxTagCount={2} allowClear showSearch optionFilterProp="label" aria-label={['НГДУ фонда','Цеха фонда','Скважины фонда'][index]} placeholder="Все доступные" value={value[key]} options={[options.ngdus,options.departments,options.wells][index]} loading={loading} onChange={(ids:string[])=>{setOpen(null);onChange({...value,[key]:ids});}} notFoundContent={loading?'Загрузка…':'Нет доступных значений'}/></label>)}
  {!canRead?<p role="status">Каталог фонда недоступен по правам. Поиск и сохранённый выбор применяются сервером.</p>:error?<Alert type="warning" message={error} action={<Button onClick={()=>setRevision(n=>n+1)}>Повторить каталог</Button>}/>:!loading&&!current?.wells.length?<p role="status">В доступном каталоге нет скважин.</p>:null}
 </>;
}
