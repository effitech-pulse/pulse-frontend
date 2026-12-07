import {useTableState} from '../../hooks/useTableState';
import type {TableProps} from 'antd';
import {PulseTable} from './PulseTable';
import {reportColumns,localReport} from '../../lib/tableReport';
import type {TableExportColumn,TableExportContext} from '../../lib/tableExport';
import {useAuth} from '../../auth/AuthProvider';
import type {PermissionKey} from '../../auth/authorization';
/** Полный массив сохранённого результата; его владелец задаёт точную read-политику. */
export function LocalReportTable<T extends object>({reportKey,readPermission,descriptors,context={},dataSource=[],columns=[],...props}:Omit<TableProps<T>,'columns'> & {columns:NonNullable<TableProps<T>['columns']>;reportKey:string;readPermission:PermissionKey;context?:TableExportContext;descriptors:TableExportColumn<T>[]}){
 const auth=useAuth(),state=useTableState(reportKey,[],undefined,props.pagination&&props.pagination.pageSize||props.pagination&&props.pagination.defaultPageSize||25);
 const pagination={page:state.page,pageSize:state.pageSize};
 const selectionLink=()=>{
  const url=new URL(state.selectionLink());
  if(context.event_id!=null)url.pathname=`/events/${encodeURIComponent(String(context.event_id))}`;
  else if(context.well_id!=null){url.pathname=`/wells/${encodeURIComponent(String(context.well_id))}`;url.searchParams.set('tab','checks');if(context.job_id!=null)url.searchParams.set('check',`q1_${context.job_id}`);else if(context.check_id!=null)url.searchParams.set('check',String(context.check_id));}
  return url.href;
 };

 const rows=[...dataSource];const rowId=(row:T)=>typeof props.rowKey==='function'?String(props.rowKey(row)):String((row as Record<string,unknown>)[typeof props.rowKey==='string'?props.rowKey:'id']);
 return <PulseTable key={JSON.stringify(context)} selectionLink={auth.can(readPermission)?selectionLink:undefined} mode="static" rows={rows} columns={reportColumns(columns,descriptors)} rowKey={rowId} pagination={props.pagination===false?false:{...pagination,hideOnSinglePage:props.pagination?.hideOnSinglePage,showSizeChanger:props.pagination?props.pagination.showSizeChanger!==false:undefined,onPageChange:(page,pageSize)=>{state.setPage(page,pageSize);if(props.pagination)props.pagination.onChange?.(page,pageSize);}}} exportSpec={localReport(reportKey,rows,auth.can(readPermission)&&!auth.privateBlocked,'default',context)} scroll={props.scroll} locale={props.locale} size={props.size} loading={typeof props.loading==='boolean'?props.loading:props.loading?.spinning} className={props.className} onRow={props.onRow} rowClassName={props.rowClassName} components={props.components} sticky={props.sticky} tableLayout={props.tableLayout}/>;
}
