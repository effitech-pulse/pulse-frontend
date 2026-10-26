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
 return <><Card className="passport-surface" title="История изменений работы"><Button disabled={busy} onClick={onBack}>К записи работы</Button>{canExport?<Button disabled={busy} onClick={()=>onExport(table.state.query)}>Экспорт истории скважины</Button>:null}<p>Экспорт охватывает всю разрешённую историю скважины с этими фильтрами, до 1000 событий. История только для чтения.</p>
 <PulseTable mode="server" schema={{fields,defaultSort:[],rowId:r=>r.id}} query={table.state.query} onQueryChange={table.state.setQuery} page={table.data??{items:[],next_cursor:null}} pagination={table.pagination} loading={table.isFetching} error={table.isError?'Не удалось загрузить историю':undefined} onRefresh={table.refresh} refreshing={table.isFetching} refreshDisabled={table.refreshDisabled} columns={entityColumns<WorkEvent>([{key:'recorded_at',title:'Время записи',dataIndex:'recorded_at'},{key:'actor_name',title:'Автор',render:(_,r)=>r.actor.name},{key:'action',title:'Действие',dataIndex:'action'},{key:'reason',title:'Причина',dataIndex:'reason'},{key:'open',title:'Редакция',render:(_,r)=><Button type="link" onClick={()=>setSelected(r)}>{r.revision} · Открыть</Button>}],fields)}/>
 </Card>{selected?<Card className="passport-surface" title={`Событие ${selected.id}`}><p>Автор: {selected.actor.name} · {selected.actor.account_id}</p><p>Время записи: {selected.recorded_at}</p><p>Причина: {selected.reason||'Не указана'}</p><p>Квитанция: {selected.receipt_id??'Не указана'}</p><p>Способ внесения: {selected.provenance.source}</p><details><summary>Сведения источника</summary><p>SHA-256: {selected.provenance.source_file_sha256??'Не указан'}</p><p>Шаблон: {selected.provenance.template_version??'Не указан'}</p><p>Строка: {selected.provenance.source_row?`${selected.provenance.source_row.sheet} · ${selected.provenance.source_row.index} · ${selected.provenance.source_row.row_key}`:'Не указана'}</p></details><WorkFullDiff diff={{row_key:selected.id,before:selected.before,after:selected.after}}/></Card>:null}</>;
}
