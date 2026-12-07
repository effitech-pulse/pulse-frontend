import {uaHeadersOptions} from '../lib/uaIntents';
import {apiClient} from './client';
import type {ExportRequest} from '../lib/tableExport';
import {safeExportFilename} from '../lib/tableExport';
export async function requestTableExport(reportKey:string,request:ExportRequest,signal:AbortSignal,headers?:Record<string,string>){
 try{
  const response=await apiClient.post(`/api/v1/table-exports/${encodeURIComponent(reportKey)}`,request,{signal,...uaHeadersOptions(headers),responseType:'blob'});
  if(response.status===204)return null;
  const mime=String(response.headers['content-type']??'');
  if(!mime.includes(request.format==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))throw new Error('Сервер не вернул файл экспорта');
  const disposition=String(response.headers['content-disposition']??'');
  const encoded=disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];const plain=disposition.match(/filename="([^"]+)"/i)?.[1];
  let filename=`${reportKey}.${request.format}`;try{filename=encoded?decodeURIComponent(encoded):plain??filename;}catch{/* Безопасное резервное имя. */}
  return {blob:response.data as Blob,filename:safeExportFilename(filename)};
 }catch(error){
  const failure=error as {response?:{data?:unknown}};
  if(failure.response?.data instanceof Blob){try{failure.response.data=JSON.parse(await failure.response.data.text());}catch{/* Существующий error handler. */}}
  throw error;
 }
}
