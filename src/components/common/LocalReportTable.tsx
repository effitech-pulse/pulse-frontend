import {useState} from 'react';
import type {TableProps} from 'antd';
import {PulseTable} from './PulseTable';
import {reportColumns,localReport} from '../../lib/tableReport';
import type {TableExportColumn,TableExportContext} from '../../lib/tableExport';
import {useAuth} from '../../auth/AuthProvider';
import type {PermissionKey} from '../../auth/authorization';
/** Полный массив сохранённого результата; его владелец задаёт точную read-политику. */
export function LocalReportTable<T extends object>({reportKey,readPermission,descriptors,context={},dataSource=[],columns=[],...props}:Omit<TableProps<T>,'columns'> & {columns:NonNullable<TableProps<T>['columns']>;reportKey:string;readPermission:PermissionKey;context?:TableExportContext;descriptors:TableExportColumn<T>[]}){
 const auth=useAuth(),[pagination,setPagination]=useState({page:props.pagination&&props.pagination.current||props.pagination&&props.pagination.defaultCurrent||1,pageSize:props.pagination&&props.pagination.pageSize||props.pagination&&props.pagination.defaultPageSize||25});
 const rows=[...dataSource];const rowId=(row:T)=>typeof props.rowKey==='function'?String(props.rowKey(row)):String((row as Record<string,unknown>)[typeof props.rowKey==='string'?props.rowKey:'id']);
 return <PulseTable key={JSON.stringify(context)} mode="static" rows={rows} columns={reportColumns(columns,descriptors)} rowKey={rowId} pagination={props.pagination===false?false:{...pagination,showSizeChanger:props.pagination?props.pagination.showSizeChanger!==false:undefined,onPageChange:(page,pageSize)=>{setPagination({page,pageSize});if(props.pagination)props.pagination.onChange?.(page,pageSize);}}} exportSpec={localReport(reportKey,rows,auth.can(readPermission)&&!auth.privateBlocked,'default',context)} scroll={props.scroll} locale={props.locale} size={props.size} loading={typeof props.loading==='boolean'?props.loading:props.loading?.spinning} className={props.className} onRow={props.onRow} rowClassName={props.rowClassName} components={props.components} sticky={props.sticky} tableLayout={props.tableLayout}/>;
}
