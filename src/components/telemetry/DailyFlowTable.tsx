import {exportDailyFlow} from '@/api/dailyFlow';
import {useTableState} from '@/hooks/useTableState';
import {useAuth} from '@/auth/AuthProvider';
import {localReport} from '@/lib/tableReport';
import {PulseTable,type PulseColumn} from '@/components/common/PulseTable';
import {dailyDate,dailyNumber,dailyStatus,type DailyFlowView,type DailyRow,type DailyQuery,type DailyPeriod} from '@/lib/dailyFlow';
export function DailyValue({row,field,signed=false}:{row:DailyRow;field:'actual'|'expected'|'delta'|'delta_percent';signed?:boolean}) {const value=row[field];const reason=field==='actual'?'Нет факта':field==='expected'?'Нет ожидания':dailyStatus(row);return <span aria-label={value===null?`Нет данных: ${reason}`:undefined} title={value===null?reason:undefined}>{dailyNumber(value,signed)}</span>;}
export function DailyFlowTable({view,exportDisabled=false,onExportError}:{view:DailyFlowView;exportDisabled?:boolean;onExportError?:(error:unknown)=>void}) {
 const auth=useAuth();const state=useTableState(`daily-flow-${view.well_id}`,[]);const spec={...localReport('daily-flow',view.rows,auth.can('telemetry.read')&&!exportDisabled,'default',{well_id:view.well_id,start_date:view.start_date,end_date:view.end_date,dataset_version:view.dataset_version,view_id:view.view_id}),
  ...(view.source.kind==='stand_telemetry'?{loadXlsx:async(signal:AbortSignal)=>{
    const ticket=auth.capturePrivate();
    try {
      const blob=await exportDailyFlow(view,signal);
      return {blob,filename:`pulse-${view.well_id}-daily-flow-${view.start_date}-${view.end_date}-TEST.xlsx`};
    } catch(error) {
      if(!signal.aborted&&ticket.current())onExportError?.(error);
      throw error;
    }
  }}:{}),
  columns:[{key:'date',read:(r:DailyRow)=>dailyDate(r.date)},{key:'actual',read:(r:DailyRow)=>r.actual},{key:'expected',read:(r:DailyRow)=>r.expected},{key:'delta',read:(r:DailyRow)=>r.delta},{key:'delta_percent',read:(r:DailyRow)=>r.delta_percent},{key:'status',read:dailyStatus}]};
 const columns:PulseColumn<DailyRow>[]=[
  {key:'date',title:'Дата',rowScope:'row',render:(_,row)=>dailyDate(row.date),export:spec.columns[0]},
  ...(['actual','expected','delta','delta_percent'] as const).map((field,index)=>({key:field,title:['Факт, м³/сут','Ожидание, м³/сут','Откл., м³/сут','Откл., %'][index],align:'right' as const,render:(_:unknown,row:DailyRow)=><DailyValue row={row} field={field} signed={index>1}/>,export:spec.columns[index+1]})),
  {key:'status',title:'Состояние',render:(_,row)=>dailyStatus(row),export:spec.columns[5]},
 ];
 return <section className="daily-days"><h3>По дням</h3><p className="daily-small">{view.rows.length} строк · по возрастанию даты · экспортирует все строки выбранного периода</p><p className="daily-scroll-hint daily-small">Прокрутите таблицу вправо. Стрелки прокручивают область.</p>
 <div className="daily-table-region" tabIndex={0} role="region" aria-label={`Суточный дебит: ${view.rows.length} дат. Прокручивайте таблицу стрелками.`} onKeyDown={event=>{if(event.target!==event.currentTarget)return;const direction={ArrowRight:[80,0],ArrowLeft:[-80,0],ArrowDown:[0,46],ArrowUp:[0,-46]}[event.key];if(!direction)return;const scrollport=event.currentTarget.querySelector<HTMLElement>('.ant-table-body');if(scrollport){event.preventDefault();scrollport.scrollBy({left:direction[0],top:direction[1]});}}}>
  <PulseTable selectionLink={auth.can('telemetry.read')?()=>state.selectionLink({tab:'telemetry',daily_mode:'daily',daily_start:view.start_date,daily_end:view.end_date,daily_dataset:view.dataset_version}):undefined} mode="static" rows={view.rows} rowKey="date" columns={columns} exportSpec={spec} exportDisabledReason={exportDisabled?'Дождитесь загрузки актуальных данных':undefined} pagination={false} scroll={{x:780,y:266}} ariaLabel="Суточный дебит по дням" onRow={row=>({'data-daily-date':row.date,'aria-label':dailyDate(row.date)})}/>
 </div></section>;}

/** Empty read surface retains a reproducible route while its data is unavailable. */
export function DailyFlowPendingTable({wellId,period,pinned,loading,error}:{wellId:string;period:DailyPeriod;pinned?:DailyQuery;loading:boolean;error?:string}){
 const auth=useAuth(),state=useTableState(`daily-flow-${wellId}`,[]);
 return <PulseTable mode="static" rows={[]} rowKey="date" pagination={false} loading={loading} error={error} ariaLabel="Суточный дебит по дням"
  selectionLink={auth.can('telemetry.read')?()=>state.selectionLink({tab:'telemetry',daily_mode:'daily',daily_period:String(period),...(pinned?.start_date?{daily_start:pinned.start_date}:{}),...(pinned?.end_date?{daily_end:pinned.end_date}:{}),...(pinned?.dataset_version?{daily_dataset:pinned.dataset_version}:{})}):undefined}
  exportSpec={localReport('daily-flow',[],false,'default',{well_id:wellId,...pinned})}
  columns={['Дата','Факт, м³/сут','Ожидание, м³/сут','Откл., м³/сут','Откл., %','Состояние'].map((title,index)=>({key:String(index),title,export:false}))}/>;
}
