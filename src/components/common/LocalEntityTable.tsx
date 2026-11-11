import {useAuth} from '@/auth/AuthProvider';
import type {ReactNode} from 'react';
import {applyTableQuery} from '../../lib/tableQuery';
import type {TableProps} from 'antd';
import {PulseTable} from './PulseTable';
import type {PulseColumn,PulseTableProps} from './PulseTable';
import type {FieldSchema,TableQuery,TableSort} from '../../lib/tableQuery';
import {useTableState} from '../../hooks/useTableState';
export type EntityField<T> = FieldSchema<T> & {column?:string;primary?:boolean};
export type EntityColumn<T> = NonNullable<TableProps<T>['columns']>[number] & Pick<PulseColumn<T>,'filterKey'|'sortKey'|'export'|'resizable'>;
export function entityColumns<T extends object>(columns:EntityColumn<T>[],fields:EntityField<T>[]):PulseColumn<T>[] {
 return columns.map((column,index)=>{
  const key=String(column.key??('dataIndex' in column?column.dataIndex:undefined)??`column-${index}`);
  const matches=fields.filter(field=>field.key===key||(field.column??field.label)===column.title);
  const {sorter:_sorter,filters:_filters,...rest}=column as PulseColumn<T>&{sorter?:unknown;filters?:unknown};
  if(matches.length>1&&(column.filterKey===undefined||column.sortKey===undefined))throw new Error(`Ambiguous column ${key}: ${matches.map(field=>field.key).join(', ')}`);
  return {...rest,key,filterKey:column.filterKey??matches[0]?.key,sortKey:column.sortKey??matches[0]?.key};
 });
}
export type LocalEntityTableProps<T> = Omit<TableProps<T>,'pagination'|'columns'> & Pick<PulseTableProps<T>,'rowActions'|'rowActionLabel'|'exportSpec'|'emptyText'> & {onExplicitQuery?:()=>void;shareSelection?:boolean;reportError?:string;selectionContext?:Record<string,string>;headerActions?:ReactNode;tableKey:string;fields:EntityField<T>[];columns:EntityColumn<T>[];defaultSort?:TableSort[];initialQuery?:TableQuery;pagination?:TableProps<T>['pagination'];onRefresh?:()=>void;refreshing?:boolean;refreshDisabled?:boolean;renderControls?:(context:{rows:T[];query:TableQuery})=>ReactNode};
export function LocalEntityTable<T extends object>({tableKey,fields,columns,dataSource=[],defaultSort=[],initialQuery,shareSelection=false,selectionContext,...props}:LocalEntityTableProps<T>){
 const {privateBlocked}=useAuth();
 const refreshDisabled=privateBlocked||props.refreshDisabled===true;
 const refresh=()=>{if(!refreshDisabled&&!props.refreshing)props.onRefresh?.();};
 const state=useTableState(tableKey,fields,initialQuery);const rowId=(row:T)=>typeof props.rowKey==='function'?String(props.rowKey(row)):String((row as Record<string,unknown>)[typeof props.rowKey==='string'?props.rowKey:'id']);
 const size=props.pagination===false?Math.max(1,dataSource.length):state.pageSize;
 const schema={fields,defaultSort,rowId};
 const table=<PulseTable mode="local" schema={schema} columns={entityColumns(columns,fields)} rows={[...dataSource]} error={props.reportError}
  query={state.query} onQueryChange={next=>{props.onExplicitQuery?.();state.setQuery(next);}} selectionLink={shareSelection?(selectionContext?()=>state.selectionLink(selectionContext):state.selectionLink):undefined} pagination={props.pagination===false?false:{page:Math.min(state.page,Math.max(1,Math.ceil(dataSource.length/size))),pageSize:size,onPageChange:state.setPage}}
  onRefresh={props.onRefresh?refresh:undefined} refreshing={props.refreshing} refreshDisabled={refreshDisabled} rowKey={props.rowKey} scroll={props.scroll} size={props.size} loading={typeof props.loading==='boolean'?props.loading:props.loading?.spinning}
  rowActions={props.rowActions} rowActionLabel={props.rowActionLabel} exportSpec={props.exportSpec} headerActions={props.headerActions} emptyText={props.emptyText} locale={props.locale} rowClassName={props.rowClassName} onRow={props.onRow} components={props.components} sticky={props.sticky} tableLayout={props.tableLayout} className={props.className}/>;
 return props.renderControls ? <>{props.renderControls({rows:applyTableQuery(dataSource,schema,state.query),query:{...state.query,sort:state.query.sort.length?state.query.sort:defaultSort}})}{table}</> : table;
}
