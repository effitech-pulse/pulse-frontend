import {Button,Select} from 'antd';
import type {ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {PulseTable,type PulseColumn} from '../common/PulseTable';
import type {UATask,UATaskFilters,UATaskStatus} from '../../api/ua';
import {uaTaskLink} from '../../lib/uaLinks';
export const UA_STATUS_LABELS:Record<UATaskStatus,string>={assigned:'Назначено',in_progress:'В работе',completed:'Завершено',cancelled:'Отменено'};
export function UATaskList({items,manager,filters,pending,onFilters}:{items:UATask[];manager:boolean;filters:UATaskFilters;pending:boolean;onFilters:(q:UATaskFilters)=>void}){
 const group=(key:string,label:string,control:ReactNode,render:PulseColumn<UATask>['render'],width?:number):PulseColumn<UATask>&{children:PulseColumn<UATask>[]}=>({key,title:label,width,children:[{key:key+'-value',title:<div className="pulse-table-filter-cell">{control}</div>,width,render}]});
 const columns:PulseColumn<UATask>[]=[group('actions','Действия',<Button type="text" onClick={()=>onFilters({view:filters.view,employee_id:filters.employee_id,due:'all'})} disabled={pending}>Сброс</Button>,(_,t)=><Link className="ua-open" to={uaTaskLink(t.task_id)}>Открыть</Link>,120),group('title','Задание',<small>Без фильтра</small>,(_,t)=><><div>{t.title}</div><div>{t.visibility==='personal'?'Личное':'Управляемое'}</div></>)];
 if(manager)columns.push(group('assignee','Исполнитель',<small>Выбор сотрудника выше</small>,(_,t)=>t.assignee?.display_name??'Исполнитель недоступен',200));
 columns.push(group('status','Статус',<Select<UATaskStatus|'all'> aria-label="Статус задания" value={filters.status??'all'} disabled={pending} onChange={value=>onFilters({...filters,status:value==='all'?undefined:value})} options={[{value:'all',label:'Все статусы'},...Object.entries(UA_STATUS_LABELS).map(([value,label])=>({value:value as UATaskStatus,label}))]}/>,(_,t)=>UA_STATUS_LABELS[t.status],180),group('due','Срок · МСК',<Select aria-label="Срок задания" value={filters.due??'all'} disabled={pending} onChange={value=>onFilters({...filters,due:value})} options={[{value:'all',label:'Все сроки'},{value:'overdue',label:'Просроченные'}]}/>,(_,t)=><>{t.due_date.slice(8,10)+'.'+t.due_date.slice(5,7)+'.'+t.due_date.slice(0,4)}{t.overdue&&<div>Просрочено</div>}</>,172));
 return <div role="region" aria-label="Задания · таблица с горизонтальной прокруткой" className="ua-table"><PulseTable mode="static" rows={items} columns={columns} rowKey="task_id" pagination={false} loading={pending} emptyText="Нет заданий по выбранным условиям" ariaLabel="Задания" scroll={{x:manager?980:700}}/></div>;
}
