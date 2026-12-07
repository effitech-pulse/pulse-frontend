import {recordUAUse,uaIntentHeaders,type UAIntentHandle} from '../lib/uaIntents';
import {uaExportAction} from '../lib/uaCatalog';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useAuth} from '../auth/AuthProvider';
import {createTableExportController} from '../lib/tableExport';
import type {ExportFormat,TableExportSpec} from '../lib/tableExport';
import {tableExportColumns,tableExportTitle} from '../lib/tableExportRegistry';
import type {TableQuery,TableSchema} from '../lib/tableQuery';
import {requestTableExport} from '../api/tableExport';
import {toApiError} from '../api/client';
export function useTableExport<T>({spec,schema,query,scopeKey=''}:{spec?:TableExportSpec<T>;schema:TableSchema<T>;query:TableQuery;scopeKey?:string}){
 const auth=useAuth(),[busy,setBusy]=useState(false),[error,setError]=useState<string>(),[status,setStatus]=useState('');
 const running=useRef(false);const generation=useRef(0);
 const intent=useRef<UAIntentHandle|null>(null);
 const controller=useMemo(()=>createTableExportController({server:(key,request,signal)=>requestTableExport(key,request,signal,uaIntentHeaders(intent.current))}),[]);
 const context=JSON.stringify([query,spec?.reportKey,spec?.view,scopeKey,spec?.source.context??{},spec?.source.kind==='server'?spec.source.graphRevision:undefined]);
 const latestContext=useRef(context);latestContext.current=context;
 useEffect(()=>{setBusy(false);setStatus('');return()=>{generation.current++;running.current=false;controller.cancel();};},[controller,auth.privateEpoch,context]);
 const cancel=()=>{generation.current++;running.current=false;controller.cancel();setBusy(false);setStatus('Экспорт отменён');};
 const start=async(format:ExportFormat)=>{
  if(!spec?.enabled||running.current||auth.privateBlocked)return;
  const action=uaExportAction(spec.reportKey);intent.current=action?recordUAUse(action):null;
  const session=auth.capturePrivate(),capturedContext=context;
  const ticket={current:()=>session.current()&&latestContext.current===capturedContext},version=generation.current;running.current=true;setBusy(true);setError(undefined);setStatus('Подготовка файла…');
  try{const result=await controller.start({spec,schema,query:{...query,sort:query.sort.length?query.sort:schema.defaultSort},columns:tableExportColumns(spec),ticket,format,title:tableExportTitle(spec)});if(ticket.current()&&version===generation.current)setStatus(result==='empty'?'Нет данных для экспорта':'Файл скачан');}
  catch(problem){if(ticket.current()&&version===generation.current){const code=toApiError(problem).code;setError(({table_export_limit_exceeded:'Слишком большая выборка. Сузьте фильтры и повторите экспорт.',table_export_source_changed:'Данные или права изменились. Обновите таблицу и повторите экспорт.',table_export_timeout:'Подготовка файла заняла слишком много времени. Сузьте выборку.',table_export_unavailable:'Полная выборка сейчас недоступна. Повторите позже.'} as Record<string,string>)[code]??toApiError(problem).message);setStatus('');}}
  finally{if(ticket.current()&&version===generation.current){running.current=false;setBusy(false);}}
 };
 return {busy,error,status,start,cancel,clearError:()=>setError(undefined)};
}
