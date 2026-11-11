import {applyTableQuery} from './tableQuery';
import type {TableQuery, TableSchema} from './tableQuery';
export type ExportFormat = 'xlsx' | 'csv';
export type ExportValue = string | number | boolean | null;
export type ExportKind = 'text' | 'number' | 'boolean' | 'int64' | 'date' | 'datetime';
export type TableExportColumn<T> = {key:string;read:(row:T)=>ExportValue};
export type TableExportContext = Record<string, string | string[] | undefined>;
export type TableExportSource<T> = {kind:'local';complete:true;rows:readonly T[];context?:TableExportContext} | {kind:'server';context:TableExportContext;graphRevision?:string};
export type TableExportSpec<T> = {reportKey:string;view:string;schemaVersion:1;columns:TableExportColumn<T>[];source:TableExportSource<T>;enabled:boolean;loadXlsx?:(signal:AbortSignal)=>Promise<{blob:Blob;filename:string}>};
export type ExportColumn = {key:string;header:string;kind:ExportKind};
export type ExportDocument = {columns:readonly ExportColumn[];rows:ExportValue[][];metadata:Record<string,unknown>};
export type ExportRequest = {format:ExportFormat;schema_version:1;view:string;table_query:TableQuery;columns:string[];context:TableExportContext};
export function safeExportFilename(value:string):string {return value.replace(/[\\/\x00-\x1f\x7f]/g,'_').replace(/^\.+/,'').slice(0,180)||'Таблица';}
export function downloadTableBlob(blob:Blob,filename:string){const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download=safeExportFilename(filename);anchor.click();setTimeout(()=>URL.revokeObjectURL(url),0);}
function cellValue(value:ExportValue,column:ExportColumn):ExportValue {
 if(value===null)return null;
 if(column.kind==='number'){if(typeof value!=='number'||!Number.isFinite(value))throw new Error(`Некорректное число: ${column.header}`);return value;}
 if(column.kind==='boolean'){if(typeof value!=='boolean')throw new Error(`Некорректное логическое значение: ${column.header}`);return value?'Да':'Нет';}
 if(typeof value!=='string')throw new Error(`Требуется текст: ${column.header}`);
 if(value.length>32767)throw new Error('Ячейка превышает 32767 символов UTF-16');
 if(column.kind==='int64'&&(!/^-?(0|[1-9]\d*)$/.test(value)||BigInt(value)<-9223372036854775808n||BigInt(value)>9223372036854775807n))throw new Error('Некорректный точный int64');
 return value;
}
export async function encodeTableExport(document:ExportDocument,format:ExportFormat,signal?:AbortSignal):Promise<Blob>{
 if(document.columns.length>64)throw new Error('Не более 64 колонок');
 if(document.rows.length>50000)throw new Error('Не более 50000 строк');
 let payload=0;const bytes=new TextEncoder();
 const values=document.rows.map(row=>{signal?.throwIfAborted();if(row.length!==document.columns.length)throw new Error('Неполная строка экспорта');return row.map((value,i)=>{const cell=cellValue(value,document.columns[i]);payload+=cell===null?0:bytes.encode(String(cell)).byteLength;if(payload>64*1024*1024)throw new Error('Объём данных превышает 64 МиБ');return cell;});});
 if(format==='csv'){
  const quote=(value:ExportValue,kind:ExportKind='text')=>{let text=value===null?'':String(value);if(kind==='number')text=text.replace('.',',');else if(kind!=='int64'&&(/^[\t\r\n]/.test(text)||/^[\s\x00-\x1f]*[=+\-@]/.test(text)))text=`'${text}`;return /[;"\r\n]/.test(text)?`"${text.replaceAll('"','""')}"`:text;};
  const lines=[document.columns.map(column=>quote(column.header)).join(';'),...values.map(row=>row.map((value,i)=>quote(value,document.columns[i].kind)).join(';'))];
  const blob=new Blob(['\ufeff',lines.join('\r\n'),'\r\n'],{type:'text/csv;charset=utf-8'});if(blob.size>20*1024*1024)throw new Error('Файл превышает 20 МиБ');return blob;
 }
 const XLSX=await import('xlsx');signal?.throwIfAborted();const workbook=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([document.columns.map(column=>column.header),...values]),'Данные');
 XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet(Object.entries(document.metadata).map(([key,value])=>[key,typeof value==='string'?value:JSON.stringify(value)])),'Параметры');
 const blob=new Blob([XLSX.write(workbook,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});if(blob.size>20*1024*1024)throw new Error('Файл превышает 20 МиБ');signal?.throwIfAborted();return blob;
}
type ControllerOptions={encode?:(document:ExportDocument,format:ExportFormat,signal?:AbortSignal)=>Promise<Blob>;download?:(blob:Blob,filename:string)=>void;server?:(reportKey:string,request:ExportRequest,signal:AbortSignal)=>Promise<{blob:Blob;filename:string}|null>};
export function createTableExportController(dependencies:ControllerOptions={}){
 let active:AbortController|undefined;
 return {cancel(){active?.abort();active=undefined;},async start<T>({spec,schema,query,columns,ticket,format,title}:{spec:TableExportSpec<T>;schema:TableSchema<T>;query:TableQuery;columns:readonly ExportColumn[];ticket:{current:()=>boolean};format:ExportFormat;title?:string}){
  active?.abort();const controller=new AbortController();active=controller;
  if(!spec.enabled||!ticket.current())return;
  const timer=setTimeout(()=>controller.abort(new Error('Подготовка файла заняла слишком много времени')),30000);
  try{
  const captured=structuredClone(query);const capturedColumns=columns.map(column=>({...column}));
  const filename=`${safeExportFilename(title??spec.reportKey)}_${new Date().toISOString().slice(0,19).replace('T','_').replaceAll(':','-')}.${format}`;
  let result:{blob:Blob;filename:string}|null;
  if(format==='xlsx' && spec.loadXlsx){
   result=await spec.loadXlsx(controller.signal);
  }else if(spec.source.kind==='local'){
   if(spec.source.complete!==true)throw new Error('Полнота выборки не подтверждена');
   const selected=applyTableQuery([...spec.source.rows],schema,captured);
   if(!selected.length)return 'empty' as const;
   const readers=capturedColumns.map(column=>{const descriptor=spec.columns.find(item=>item.key===column.key);if(!descriptor)throw new Error(`Нет описания колонки ${column.key}`);return descriptor.read;});
   const rows=selected.map(row=>readers.map(read=>read(row)));
   if(rows.length>50000||columns.length>64)throw new Error('Сузьте выборку для экспорта');
   result={blob:await (dependencies.encode??encodeTableExport)({columns:capturedColumns,rows,metadata:{reportKey:spec.reportKey,view:spec.view,schemaVersion:1,generatedAt:new Date().toISOString(),query:captured,context:structuredClone(spec.source.context??{})}},format,controller.signal),filename};
  }else{
   if(!dependencies.server)throw new Error('Серверный экспорт не подключён');
   const context=structuredClone(spec.source.context);if(spec.source.graphRevision)context.graph_revision=spec.source.graphRevision;
   result=await dependencies.server(spec.reportKey,{format,schema_version:1,view:spec.view,table_query:captured,columns:capturedColumns.map(column=>column.key),context},controller.signal);
  }
  if(result===null)return 'empty' as const;
  if(result.blob.size>20*1024*1024)throw new Error('Файл превышает 20 МиБ');
  if(!controller.signal.aborted&&ticket.current()&&active===controller)(dependencies.download??downloadTableBlob)(result.blob,result.filename);
  }finally{clearTimeout(timer);if(active===controller)active=undefined;}
 }};
}
