import {useState} from 'react';
import type {TableProps} from 'antd';
import {PulseTable} from './PulseTable';
import {reportColumns,localReport} from '../../lib/tableReport';
import type {TableExportColumn,TableExportContext} from '../../lib/tableExport';
import {useAuth} from '../../auth/AuthProvider';
import type {PermissionKey} from '../../auth/authorization';
import type {TableQuery} from '../../lib/tableQuery';
/** Полный массив сохранённого результата; его владелец задаёт точную read-политику. */
export function LocalReportTable<T extends object>({reportKey,readPermission,descriptors,context={},dataSource=[],columns=[],...props}:Omit<TableProps<T>,'columns'> & {columns:NonNullable<TableProps<T>['columns']>;reportKey:string;readPermission:PermissionKey;context?:TableExportContext;descriptors:TableExportColumn<T>[]}){
 const auth=useAuth(),[query,setQuery]=useState<TableQuery>({version:1,filters:[],sort:[]}),[pagination,setPagination]=useState({page:1,pageSize:25});
 const rows=[...dataSource];const inputOrder=new Map(rows.map((row,index)=>[row,String(index).padStart(8,'0')]));const rowId=(row:T)=>typeof props.rowKey==='function'?String(props.rowKey(row)):String((row as Record<string,unknown>)[typeof props.rowKey==='string'?props.rowKey:'id']);
 return <PulseTable key={JSON.stringify(context)} mode="local" rows={rows} columns={reportColumns(columns,descriptors)} schema={{fields:[],defaultSort:[],rowId:row=>inputOrder.get(row)!}} query={query} onQueryChange={setQuery} rowKey={rowId} pagination={{...pagination,pageSize:props.pagination===false?Math.max(1,rows.length):pagination.pageSize,onPageChange:(page,pageSize)=>setPagination({page,pageSize})}} exportSpec={localReport(reportKey,rows,auth.can(readPermission)&&!auth.privateBlocked,'default',context)} scroll={props.scroll} locale={props.locale} size={props.size}/>;
}
