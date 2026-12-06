import {useEffect, useId, useState} from 'react';
import {Alert, Button, Empty, Input, Select, Space} from 'antd';
import {apiClient, toApiError} from '@/api/client';
import {deviationApi, type Observation} from '@/api/deviations';
import {useAuth} from '@/auth/AuthProvider';
import {observationRangeError} from '@/lib/deviationGraph';
import {DeviationGraph, type ObservationArchive} from './DeviationGraph';

interface ArchiveSource {
  source_id: string;
  name: string;
  channels: {channel: string; label: string; unit: string}[];
  from: string;
  to: string;
}
/** Independent well observations: source permissions and note permissions remain separate. */
export function WellObservations({wellId}: {wellId: string}) {
  const auth = useAuth(), id = useId();
  const [sources, setSources] = useState<ArchiveSource[]>([]);
  const [notes, setNotes] = useState<Observation[]>([]);
  const [sourceId, setSourceId] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [pickerOpen, setPickerOpen] = useState<'source' | 'channels' | 'filter' | null>(null);
  const [channels, setChannels] = useState<string[]>([]);
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [catalogError, setCatalogError] = useState('');
  const [generation, setGeneration] = useState(0);
  const [opened, setOpened] = useState<{archive: ObservationArchive; observation?: Observation} | null>(null);
  const read = auth.can('telemetry.observations.read');
  const telemetry = auth.can('telemetry.read') && auth.can('integrations.read');
  useEffect(() => {
    const ticket = auth.capturePrivate(), abort = new AbortController();
    setLoading(true); setError(''); setCatalogError('');
    void Promise.allSettled([
      telemetry ? apiClient.get<{items: ArchiveSource[]}>(`/api/v1/wells/${encodeURIComponent(wellId)}/telemetry/sources`, {signal: abort.signal}).then(r => r.data.items) : Promise.resolve([]),
      read ? deviationApi.observations(wellId, filterSource, abort.signal).then(r => r.items) : Promise.resolve([]),
    ]).then(([catalog, observations]) => {
      if (!ticket.current() || abort.signal.aborted) return;
      if (catalog.status === 'fulfilled') setSources(catalog.value);
      else {setSources([]); setCatalogError('Источники телеметрии недоступны. Повторите загрузку.');}
      if (observations.status === 'fulfilled') setNotes(observations.value);
      else {setNotes([]); setError(toApiError(observations.reason).code === 'observation_export_limit' ? 'Более 1000 наблюдений. Ограничьте список по источнику.' : 'Наблюдения недоступны. Повторите загрузку.');}
      setLoading(false);
    });
    return () => abort.abort();
  }, [wellId, auth.privateEpoch, telemetry, read, generation, filterSource]);
  const source = sources.find(s => s.source_id === sourceId);
  const rangeError = source ? observationRangeError(from, to, {graph_from: source.from, graph_to: source.to}) : '';
  function archiveFor(s: ArchiveSource, selected: string[], start: string, end: string): ObservationArchive {
    return {well_id: wellId, source_id: s.source_id, channels: selected, graph_from: start, graph_to: end,
      metadata: Object.fromEntries(s.channels.map(c => [c.channel, {label: c.label, unit: c.unit}]))};
  }
  async function download() {
    const ticket = auth.capturePrivate();
    try {
      const data = await deviationApi.exportObservations(wellId, filterSource);
      if (!ticket.current()) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}));
      const link = document.createElement('a'); link.href = url; link.download = `observations-${wellId}.json`; link.click(); URL.revokeObjectURL(url);
    } catch (error) {if(ticket.current()) setError(toApiError(error).code === 'observation_export_limit' ? 'Более 1000 наблюдений. Ограничьте выгрузку по источнику.' : 'Выгрузка наблюдений недоступна.');}
  }
  if (!read && !auth.can('telemetry.observations.create') && !auth.can('telemetry.observations.export')) return null;
  return <section className="operating-page operating-panel">
    <h3>Наблюдения технологов</h3>
    <p>Выберите источник, каналы и архивный период. На графике выделите участок и опишите наблюдение. Диагноз не требуется.</p>
    {loading ? <p role="status">Загрузка источников и наблюдений…</p> : null}
    {error ? <Alert type="warning" message={error}/> : null}
    {catalogError ? <Alert type="warning" message={catalogError}/> : null}
    {telemetry ? <div className="operating-controls"><label className="operating-field" htmlFor={id+'-filter'} onKeyDownCapture={e=>{if(e.key==='Tab'){setPickerOpen(null);e.stopPropagation();}}}>Источник наблюдений
      <Select id={id+'-filter'} style={{minWidth:200,maxWidth:'100%'}} value={filterSource} open={pickerOpen==='filter'} onOpenChange={v=>setPickerOpen(v?'filter':null)}
        options={[{value:'',label:'Все доступные источники'},...sources.map(s=>({value:s.source_id,label:`${s.name} · ${s.source_id}`}))]}
        onChange={v=>{setFilterSource(v);setPickerOpen(null);}}/>
    </label></div> : null}
    <Space wrap>
      <Button disabled={loading} onClick={() => setGeneration(g => g + 1)}>Обновить наблюдения</Button>
      {auth.can('telemetry.observations.export') ? <Button onClick={() => void download()}>Выгрузить наблюдения скважины</Button> : null}
    </Space>
    {telemetry ? <>
      <div className="operating-controls">
        <label className="operating-field" htmlFor={id+'-source'} onKeyDownCapture={e=>{if(e.key==='Tab'){setPickerOpen(null);e.stopPropagation();}}}>Источник телеметрии
          <Select id={id+'-source'} style={{minWidth:200, maxWidth:'100%'}} open={pickerOpen==='source'} onOpenChange={v=>setPickerOpen(v?'source':null)} value={sourceId || undefined} placeholder="Выберите источник" loading={loading}
            options={sources.map(s => ({value:s.source_id, label:`${s.name} · ${s.source_id}`}))}
            onChange={value => {setPickerOpen(null);const s=sources.find(item => item.source_id===value)!; setSourceId(value); setChannels(s.channels.slice(0,3).map(c=>c.channel)); setTo(s.to); setFrom(Date.parse(s.to)-Date.parse(s.from)>15*86400000 ? new Date(Date.parse(s.to)-15*86400000).toISOString() : s.from);}}/>
        </label>
        <label className="operating-field" htmlFor={id+'-channels'} onKeyDownCapture={e=>{if(e.key==='Tab'){setPickerOpen(null);e.stopPropagation();}}}>Каналы
          <Select id={id+'-channels'} mode="multiple" maxTagCount={2} style={{minWidth:200,maxWidth:'100%'}} open={pickerOpen==='channels'} onOpenChange={v=>setPickerOpen(v?'channels':null)} disabled={!source} value={channels} onChange={v=>{setChannels(v);setPickerOpen(null);}}
            options={source?.channels.map(c=>({value:c.channel,label:`${c.label} · ${c.unit || 'единица недоступна'}`}))}/>
        </label>
        <label className="operating-field" htmlFor={id+'-from'}>Начало архива · RFC3339
          <Input id={id+'-from'} disabled={!source} value={from} onChange={e=>setFrom(e.target.value)}/>
        </label>
        <label className="operating-field" htmlFor={id+'-to'}>Конец архива · не включительно
          <Input id={id+'-to'} disabled={!source} value={to} onChange={e=>setTo(e.target.value)}/>
        </label>
      </div>
      {source ? <p>Доступный архив: {source.from} — {source.to}. Часовой пояс указан в каждой границе.</p> : !loading && !catalogError ? <Empty description="Выберите доступный источник. Если список пуст, архивные измерения отсутствуют."/> : null}
      {rangeError ? <p role="alert">{rangeError}</p> : null}
      <Button disabled={loading || !source || !channels.length || !!rangeError} onClick={()=>{if(source)setOpened({archive:archiveFor(source,channels,from,to)});}}>Открыть график для наблюдения</Button>
    </> : <p>Для открытия графика нужны права чтения телеметрии и источников.</p>}
    {read ? <>
      <h3>Сохранённые наблюдения скважины</h3>
      {!loading && !error && !notes.length ? <Empty description="Наблюдений пока нет"/> : null}
      {notes.map(note => {
        const savedSource=sources.find(s=>s.source_id===note.source_id);
        return <article className="operating-event" key={note.observation_id}>
          <h3>Наблюдение № {note.observation_id}</h3>
          <p>{note.source_id} · {note.channels.join(', ')} · {note.from} — {note.to}</p>
          <p>{note.comment}</p><p>Автор ID {note.author_id} · Зарегистрировано: {note.recorded_at}</p>
          <Button disabled={loading || !telemetry} onClick={()=>setOpened({archive:savedSource ? archiveFor(savedSource,note.channels,note.from,note.to) : {well_id:note.well_id,source_id:note.source_id,channels:note.channels,graph_from:note.from,graph_to:note.to,metadata:{}},observation:note})}>Открыть сохранённый интервал</Button>
          {!loading && !savedSource ? <p>Источник отсутствует в каталоге для новых наблюдений. Доступность сохранённого интервала проверяется при открытии.</p> : null}
        </article>;
      })}
    </> : null}
    {opened ? <DeviationGraph key={opened.observation?.observation_id ?? 'draft'} archive={opened.archive} observation={opened.observation} onClose={()=>{setOpened(null);setGeneration(g=>g+1);}}/> : null}
  </section>;
}
