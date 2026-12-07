import {useEffect,type ReactNode} from 'react';
import {Alert} from 'antd';
import type {TableProps} from 'antd';
import {PulseTable} from './PulseTable';
import type {PulseTableProps} from './PulseTable';
import {entityColumns} from './LocalEntityTable';
import type {EntityField,EntityColumn} from './LocalEntityTable';
import {useServerTable} from '../../hooks/useServerTable';
import type {TablePage,TablePageRequest} from '../../lib/tableTransport';
import type {TableQuery} from '../../lib/tableQuery';
import {toApiError} from '../../api/client';
function TableReadiness({ready,onChange}:{ready:boolean;onChange:(ready:boolean)=>void}){useEffect(()=>()=>onChange(false),[onChange]);useEffect(()=>{onChange(ready);},[ready,onChange]);return null;}
export function ServerEntityTable<T extends object>({tableKey,fields,read,enabled=true,initialQuery,renderError,onReadyChange,shareSelection=false,showCursorPage=false,...props}:Omit<TableProps<T>,'pagination'|'dataSource'|'columns'> & Pick<PulseTableProps<T>,'rowActions'|'rowActionLabel'|'exportSpec'> & {columns?:EntityColumn<T>[]} & {shareSelection?:boolean;showCursorPage?:boolean;tableKey:string;fields:EntityField<T>[];read:(request:TablePageRequest,signal:AbortSignal)=>Promise<TablePage<T>>;enabled?:boolean;initialQuery?:TableQuery;renderError?:(error:unknown,retry:()=>void)=>ReactNode;onReadyChange?:(ready:boolean)=>void}){
 const table=useServerTable(tableKey,fields,read,enabled,initialQuery);
 const ready=enabled&&!table.refreshDisabled&&table.data!==undefined&&!table.isError&&!table.isLoading;
 const exportSpec=props.exportSpec?.source.kind==='server'?{...props.exportSpec,source:{...props.exportSpec.source,graphRevision:table.data?.graph_revision??props.exportSpec.source.graphRevision}}:props.exportSpec;
 const rowId=(row:T)=>typeof props.rowKey==='function'?String(props.rowKey(row)):String((row as Record<string,unknown>)[typeof props.rowKey==='string'?props.rowKey:'id']);
 return <>{onReadyChange&&<TableReadiness ready={ready} onChange={onReadyChange}/>} {table.isError&&renderError?renderError(table.error,()=>void table.refetch()):null}{table.notice?<Alert type="info" message={table.notice}/>:null}<PulseTable mode="server" showCursorPage={showCursorPage} schema={{fields,defaultSort:[],rowId}} columns={entityColumns(props.columns??[],fields)} query={table.state.query} onQueryChange={table.state.setQuery} selectionLink={shareSelection?table.state.selectionLink:undefined}
  rowActions={props.rowActions} rowActionLabel={props.rowActionLabel} exportSpec={exportSpec} onRefresh={table.refresh} refreshing={table.isFetching} refreshDisabled={table.refreshDisabled} headerActions={table.data?.total_visible!==undefined?<span>Доступные записи: {table.data.total_visible}</span>:null} page={table.data??{items:[],next_cursor:null}} pagination={table.pagination} error={table.isError&&!renderError?toApiError(table.error).message:undefined} loading={table.isFetching} rowKey={props.rowKey} scroll={props.scroll} size={props.size} locale={props.locale} rowClassName={props.rowClassName} onRow={props.onRow} components={props.components} sticky={props.sticky} tableLayout={props.tableLayout} className={props.className}/></>;
}
