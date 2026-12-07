import {useAuth} from '@/auth/AuthProvider';
import {localReport} from '@/lib/tableReport';
import {PulseTable,type PulseColumn} from '@/components/common/PulseTable';
import {dailyDate,dailyNumber,dailyStatus,type DailyFlowView,type DailyRow} from '@/lib/dailyFlow';
export function DailyValue({row,field,signed=false}:{row:DailyRow;field:'actual'|'expected'|'delta'|'delta_percent';signed?:boolean}) {const value=row[field];const reason=field==='actual'?'Нет факта':field==='expected'?'Нет ожидания':dailyStatus(row);return <span aria-label={value===null?`Нет данных: ${reason}`:undefined} title={value===null?reason:undefined}>{dailyNumber(value,signed)}</span>;}
export function DailyFlowTable({view,exportDisabled=false}:{view:DailyFlowView;exportDisabled?:boolean}) {
 const auth=useAuth();const spec={...localReport('daily-flow',view.rows,auth.can('telemetry.read')&&!exportDisabled,'default',{well_id:view.well_id,start_date:view.start_date,end_date:view.end_date,dataset_version:view.dataset_version,view_id:view.view_id}),columns:[{key:'date',read:(r:DailyRow)=>dailyDate(r.date)},{key:'actual',read:(r:DailyRow)=>r.actual},{key:'expected',read:(r:DailyRow)=>r.expected},{key:'delta',read:(r:DailyRow)=>r.delta},{key:'delta_percent',read:(r:DailyRow)=>r.delta_percent},{key:'status',read:dailyStatus}]};
 const columns:PulseColumn<DailyRow>[]=[
  {key:'date',title:'Дата',rowScope:'row',render:(_,row)=>dailyDate(row.date),export:spec.columns[0]},
  ...(['actual','expected','delta','delta_percent'] as const).map((field,index)=>({key:field,title:['Факт, м³/сут','Ожидание, м³/сут','Откл., м³/сут','Откл., %'][index],align:'right' as const,render:(_:unknown,row:DailyRow)=><DailyValue row={row} field={field} signed={index>1}/>,export:spec.columns[index+1]})),
  {key:'status',title:'Состояние',render:(_,row)=>dailyStatus(row),export:spec.columns[5]},
 ];
 return <section className="daily-days"><h3>По дням</h3><p className="daily-small">{view.rows.length} строк · по возрастанию даты · экспортирует все строки выбранного периода</p><p className="daily-scroll-hint daily-small">Прокрутите таблицу вправо. Стрелки прокручивают область.</p>
 <div className="daily-table-region" tabIndex={0} role="region" aria-label={`Суточный дебит: ${view.rows.length} дат. Прокручивайте таблицу стрелками.`} onKeyDown={event=>{if(event.target!==event.currentTarget)return;const direction={ArrowRight:[80,0],ArrowLeft:[-80,0],ArrowDown:[0,46],ArrowUp:[0,-46]}[event.key];if(!direction)return;const scrollport=event.currentTarget.querySelector<HTMLElement>('.ant-table-body');if(scrollport){event.preventDefault();scrollport.scrollBy({left:direction[0],top:direction[1]});}}}>
  <PulseTable mode="static" rows={view.rows} rowKey="date" columns={columns} exportSpec={spec} exportDisabledReason={exportDisabled?'Дождитесь загрузки актуальных данных':undefined} pagination={false} scroll={{x:780,y:266}} ariaLabel="Суточный дебит по дням" onRow={row=>({'data-daily-date':row.date,'aria-label':dailyDate(row.date)})}/>
 </div></section>;}
