import {HistoryActorName} from '@/components/common/HistoryActorName';
import {formatRecordTime} from '@/lib/displayTime';
import {serverColumns,serverReport} from '@/lib/tableReport';
import {useCallback,useState} from 'react';
import {Button,Card} from 'antd';
import {useAuth} from '../../auth/AuthProvider';
import {readWorkHistory} from '../../api/workRecords';
import type {WorkEvent} from '../../api/workRecords';
import type {TablePageRequest} from '../../lib/tableTransport';
import type {TableQuery} from '../../lib/tableQuery';
import type {EntityField} from '../common/LocalEntityTable';
import {entityColumns} from '../common/LocalEntityTable';
import {useServerTable} from '../../hooks/useServerTable';
import {PulseTable} from '../common/PulseTable';
import {WorkFullDiff} from './WorkRecordPreview';
const fields:EntityField<WorkEvent>[]=[{key:'recorded_at',label:'Время записи',kind:'datetime',read:r=>r.recorded_at},{key:'actor_name',label:'Автор',kind:'text',read:r=>r.actor.name},{key:'action',label:'Действие',kind:'text',read:r=>r.action},{key:'reason',label:'Причина',kind:'text',read:r=>r.reason}];
export function WorkRecordHistory({workId,wellId,canExport,busy,onExport,onBack,onFailure}:{workId:string;wellId:string;canExport:boolean;busy:boolean;onExport:(query:TableQuery)=>void;onBack:()=>void;onFailure:(error:unknown)=>void}){
 const auth=useAuth();const [selected,setSelected]=useState<WorkEvent>();
 const read=useCallback(async(request:TablePageRequest,signal:AbortSignal)=>{try{return await readWorkHistory(workId,request,signal);}catch(error){if(!signal.aborted)onFailure(error);throw error;}},[workId,onFailure]);
 const table=useServerTable(`work-record-history.${wellId}.${workId}`,fields,read,auth.can('work_records.history.read'));
 return <><Card className="passport-surface" title="История изменений работы"><Button disabled={busy} onClick={onBack}>К записи работы</Button>{canExport?<Button disabled={busy} onClick={()=>onExport(table.state.query)}>Экспорт истории скважины</Button>:null}<p>Экспорт охватывает всю разрешённую историю скважины с этими фильтрами, до 1000 событий. Время записи — МСК (UTC+03:00). История только для чтения. Фильтр по автору использует имя в записи.</p>
 <PulseTable exportSpec={serverReport<WorkEvent>('workhistory',{well_id:wellId,record_id:workId},canExport)} rowActions={r=>[{key:'open',label:'Открыть',onClick:()=>setSelected(r)}]} selectionLink={auth.can('work_records.history.read')?table.state.selectionLink:undefined} mode="server" showCursorPage schema={{fields,defaultSort:[],rowId:r=>r.id}} query={table.state.query} onQueryChange={table.state.setQuery} page={table.data??{items:[],next_cursor:null}} pagination={table.pagination} loading={table.isFetching} error={table.isError?'Не удалось загрузить историю':undefined} onRefresh={table.refresh} refreshing={table.isFetching} refreshDisabled={table.refreshDisabled} columns={entityColumns<WorkEvent>(serverColumns<WorkEvent>([{key:'recorded_at',title:'Время записи',dataIndex:'recorded_at',render:formatRecordTime},{key:'actor_name',title:'Автор',render:(_,r)=><HistoryActorName accountId={r.actor.account_id} name={r.actor.name}/>},{key:'action',title:'Действие',dataIndex:'action'},{key:'reason',title:'Причина',dataIndex:'reason'},{key:'open',title:'Редакция',render:(_,r)=>r.revision}],['recorded_at', 'actor_name', 'action', 'reason', 'revision']),fields)}/>
 </Card>{selected?<Card className="passport-surface" title={`Событие ${selected.id}`}><p>Автор: <HistoryActorName accountId={selected.actor.account_id} name={selected.actor.name}/> · {selected.actor.account_id}</p><p>Время записи: {selected.recorded_at}</p><p>Причина: {selected.reason||'Не указана'}</p><p>Квитанция: {selected.receipt_id??'Не указана'}</p><p>Способ внесения: {selected.provenance.source}</p><details><summary>Сведения источника</summary><p>SHA-256: {selected.provenance.source_file_sha256??'Не указан'}</p><p>Шаблон: {selected.provenance.template_version??'Не указан'}</p><p>Строки источника операции: {selected.provenance.rows?.length?selected.provenance.rows.map(row=>`${row.sheet} · ${row.index} · ${row.row_key}`).join('; '):'Не указаны'}</p></details><WorkFullDiff diff={{row_key:selected.id,before:selected.before,after:selected.after}}/></Card>:null}</>;
}
