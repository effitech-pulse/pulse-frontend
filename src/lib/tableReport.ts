import type {ColumnType} from 'antd/es/table';
import type {PulseColumn} from '../components/common/PulseTable';
import type {TableExportColumn,TableExportContext,TableExportSpec} from './tableExport';
/** Явная проекция в порядке визуальных колонок. Несовпадение — ошибка, а не потеря данных. */
export function reportColumns<T>(columns:readonly (ColumnType<T>&Pick<PulseColumn<T>,'filterKey'|'sortKey'>)[],descriptors:(TableExportColumn<T>|false)[]):PulseColumn<T>[] {
 if(columns.length!==descriptors.length)throw new Error('Описание экспорта не совпадает с визуальными колонками');
 return columns.map((column,index)=>({...column,key:String(column.key??(descriptors[index]&&descriptors[index].key)??`service-${index}`),export:descriptors[index]}));
}
export function serverReport<T>(reportKey:string,context:TableExportContext={},enabled=true,view='default'):TableExportSpec<T>{return {reportKey,view,schemaVersion:1,columns:[],source:{kind:'server',context},enabled};}
export function localReport<T>(reportKey:string,rows:readonly T[],enabled:boolean,view='default',context:TableExportContext={}):TableExportSpec<T>{return {reportKey,view,schemaVersion:1,columns:[],source:{kind:'local',complete:true,rows,context},enabled};}
/** Сервер извлекает значения по registry; браузер не может подменить их строками страницы. */
export function serverColumns<T>(columns:readonly (ColumnType<T>&Pick<PulseColumn<T>,'filterKey'|'sortKey'>)[],keys:(string|false)[]):PulseColumn<T>[]{return reportColumns(columns,keys.map(key=>key===false?false:{key,read:()=>{throw new Error('Серверная колонка требует серверного источника');}}));}
