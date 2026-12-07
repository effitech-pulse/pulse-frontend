import {useEffect, useRef, useState} from 'react';
import {Alert, Button, Card, DatePicker, Empty, Input, Radio, Select, Slider, Space, Typography} from 'antd';
import dayjs from 'dayjs';
import {useQuery} from '@tanstack/react-query';
import {apiClient, toApiError} from '@/api/client';
import {deviationApi, type Observation, type ObservationInput} from '@/api/deviations';
import type {Measurement} from '@/api/integrations';
import {useAuth} from '@/auth/AuthProvider';
import {observationCreateError, observationRangeError, observationSelection, withinObservation} from '@/lib/deviationGraph';
import {isActiveObservation, observationBands, observationLabelText, observationLabels, observationTime} from '@/lib/observationLabels';
import {TelemetryChart, seriesColors, type ZoomRange} from './TelemetryChart';

interface ArchiveSource {source_id: string; name: string; channels: {channel: string; label: string; unit: string}[]; from: string; to: string}
export interface LabelingFocus {note: Observation; edit: boolean}
interface Props {
  wellId: string;
  period: [string, string];
  channels: string[];
  notes: Observation[];
  focus: LabelingFocus | null;
  onPeriod: (period: [string, string]) => void;
  onChanged: () => void;
}

/** Разметка на одном источнике: метку можно воспроизвести на тех же точках. */
export function LabelingChart({wellId, period, channels, notes, focus, onPeriod, onChanged}: Props) {
  const auth = useAuth();
  const [sourceId, setSourceId] = useState(focus?.note.source_id ?? '');
  const [range, setRange] = useState<[string, string] | null>(null);
  const [label, setLabel] = useState<string>();
  const [confidence, setConfidence] = useState<'sure' | 'tentative'>('tentative');
  const [comment, setComment] = useState('');
  const [replaced, setReplaced] = useState<Observation | null>(null);
  const [opened, setOpened] = useState<string>('');
  const [zoom, setZoom] = useState<ZoomRange>([0, 1]), [cursor, setCursor] = useState<number | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState('');
  const request = useRef<{body: string; id: string} | null>(null);

  const catalog = useQuery({
    queryKey: ['telemetry-sources', wellId, auth.privateEpoch],
    queryFn: async ({signal}) => (await apiClient.get<{items: ArchiveSource[]}>(`/api/v1/wells/${encodeURIComponent(wellId)}/telemetry/sources`, {signal})).data.items,
    retry: false,
  });
  const sources = catalog.data ?? [];
  const source = sources.find(item => item.source_id === sourceId);

  function choose(next: ArchiveSource) {
    setSourceId(next.source_id); setRange(null); setReplaced(null); setOpened(''); setSaved('');
    // Архив источника может лежать вне открытого периода: показываем его последние 15 суток.
    if (Date.parse(next.to) <= Date.parse(period[0]) || Date.parse(next.from) >= Date.parse(period[1]))
      onPeriod([new Date(Math.max(Date.parse(next.from), Date.parse(next.to) - 15 * 86_400_000)).toISOString(), next.to]);
  }
  useEffect(() => { if (!sourceId && sources.length === 1) choose(sources[0]); }, [sourceId, sources.length]);
  useEffect(() => {
    if (!focus) return;
    const {note, edit} = focus;
    setSourceId(note.source_id); setOpened(note.observation_id); setSaved(''); setError('');
    setRange(edit ? [note.from, note.to] : null); setReplaced(edit ? note : null);
    if (edit) {setLabel(note.label); setConfidence(note.confidence ?? 'tentative'); setComment(note.comment);}
  }, [focus]);
  useEffect(() => { setZoom([0, 1]); }, [period[0], period[1], sourceId]);

  const query = useQuery({
    queryKey: ['telemetry', wellId, period[0], period[1], sourceId],
    queryFn: async ({signal}) => (await apiClient.get<{points: Measurement[]; truncated: boolean}>(`/api/v1/wells/${encodeURIComponent(wellId)}/telemetry`, {params: {start: period[0], end: period[1], source_id: sourceId}, signal})).data,
    enabled: !!sourceId,
    retry: false,
  });
  const points = (query.data?.points ?? []).filter(point => withinObservation(point.timestamp, period[0], period[1]));
  const available = source?.channels.map(item => item.channel) ?? replaced?.channels ?? (focus?.note.source_id === sourceId ? focus.note.channels : []);
  const matching = channels.filter(key => available.includes(key));
  const plotted = matching.length ? matching : available.slice(0, 3);
  const metadata = Object.fromEntries((source?.channels ?? []).map(item => [item.channel, {label: item.label, unit: item.unit}]));
  const units = new Set(plotted.map(key => metadata[key]?.unit ?? key));
  const sourceNotes = notes.filter(note => note.source_id === sourceId);
  const note = sourceNotes.find(item => item.observation_id === opened);
  const state = note?.withdrawn_at ? ' · отозвано' : note && !isActiveObservation(note) ? ` · исправлено записью № ${note.superseded_by}` : '';
  const bounds = {graph_from: period[0], graph_to: period[1]};
  const rangeError = range ? observationRangeError(range[0], range[1], bounds) || observationCreateError(range[0], range[1]) : '';
  // Подсвечиваем черновик, а без него — открытую запись, включая историческую.
  const marked = range ? (rangeError ? null : range) : note ? [note.from, note.to] : null;
  const highlighted = marked ? observationBands([{from: marked[0], to: marked[1]} as Observation], period[0], period[1])[0]?.range : undefined;
  const create = auth.can('telemetry.observations.create') && !!source;

  function cancel() {setRange(null); setReplaced(null); setLabel(undefined); setComment(''); setConfidence('tentative'); setError('');}
  async function save() {
    if (!create || !range || rangeError || !label || busy) return;
    const input: Omit<ObservationInput, 'request_id'> = {well_id: wellId, source_id: sourceId, channels: plotted, from: range[0], to: range[1], comment: comment.trim(), label, confidence, ...(replaced ? {supersedes_id: replaced.observation_id} : {})};
    const body = JSON.stringify(input);
    // Повтор того же черновика идёт с тем же request_id; изменённый — новая операция.
    if (request.current?.body !== body) request.current = {body, id: crypto.randomUUID()};
    const ticket = auth.capturePrivate();
    setBusy(true); setError('');
    try {
      const result = await deviationApi.observe({...input, request_id: request.current.id});
      if (!ticket.current()) return;
      request.current = null; cancel(); setOpened(''); setSaved(result.observation_id); onChanged();
    } catch (e) {if (ticket.current()) setError(`Не сохранено: ${toApiError(e).message}`);}
    finally {if (ticket.current()) setBusy(false);}
  }

  return <Card title="Разметка интервалов">
    <div className="pulse-stack">
      <Space wrap>
        <span>Источник</span>
        <Select aria-label="Источник телеметрии" style={{minWidth: 260}} loading={catalog.isLoading} value={sourceId || undefined} placeholder="Выберите источник"
          options={sources.map(item => ({value: item.source_id, label: `${item.name} · ${item.source_id}`}))}
          onChange={value => choose(sources.find(item => item.source_id === value)!)} />
        {source ? <Typography.Text type="secondary">Архив: {observationTime(source.from)} — {observationTime(source.to)} МСК</Typography.Text> : null}
      </Space>
      {catalog.isError ? <Alert type="warning" message="Источники телеметрии недоступны" action={<Button onClick={() => void catalog.refetch()}>Повторить</Button>} /> : null}
      {!catalog.isLoading && !catalog.isError && !sources.length ? <Alert type="info" message="У скважины нет зарегистрированного источника с измерениями. Размечать нечего, пока источник не подключён в разделе «Интеграции»." /> : null}
      {query.isError ? <Alert type="warning" message="Архив источника недоступен" action={<Button onClick={() => void query.refetch()}>Повторить</Button>} /> : null}
      {query.data?.truncated ? <Alert type="warning" message="Достигнут лимит выборки. Сократите период." /> : null}
      {sourceId && plotted.length ? <>
        <Space wrap>{plotted.map((key, index) => <span key={key} style={{color: seriesColors[index % seriesColors.length]}}>━ {metadata[key]?.label ?? key}{metadata[key]?.unit ? `, ${metadata[key].unit}` : ''}</span>)}</Space>
        <TelemetryChart points={points} selected={plotted} normalized={units.size > 1} channelMetadata={metadata} timeBounds={period}
          zoom={zoom} onZoom={setZoom} cursor={cursor} onCursor={setCursor}
          highlightedRange={highlighted} bands={observationBands(sourceNotes, period[0], period[1])}
          onSelect={create ? value => {setRange(observationSelection(value, bounds)); setOpened(''); setSaved(''); setError('');} : undefined}
          onBand={id => setOpened(id)} />
        <Slider range min={0} max={1000} value={[zoom[0] * 1000, zoom[1] * 1000]} aria-label="Временной интервал графика"
          onChange={value => { if (Array.isArray(value) && value[1] - value[0] >= 2) setZoom([value[0] / 1000, value[1] / 1000]); }} />
        <Typography.Text type="secondary">{create ? 'Выделите участок мышью, чтобы поставить метку' : 'Щёлкните по полосе, чтобы открыть запись'} · колесо — масштаб · Escape — сброс</Typography.Text>
      </> : sourceId && !query.isLoading ? <Empty description="У источника нет каналов для показа" /> : null}
      {saved ? <Alert type="success" message={`Наблюдение № ${saved} сохранено`} /> : null}
      {note && !range ? <Alert type="info" message={`№ ${note.observation_id} · ${observationLabelText(note)}${note.confidence === 'tentative' ? ' · предположительно' : ''}${state}`}
        description={<>{observationTime(note.from)} — {observationTime(note.to)} МСК{note.comment ? <div>{note.comment}</div> : null}</>}
        closable onClose={() => setOpened('')} /> : null}
      {range ? <section className="observation-draft" aria-label="Метка выделенного участка">
        <Typography.Text strong>{replaced ? `Исправление записи № ${replaced.observation_id}` : 'Метка выделенного участка'}</Typography.Text>
        <div>{observationTime(range[0])} — {observationTime(range[1])} МСК</div>
        <DatePicker.RangePicker showTime format="DD.MM.YYYY HH:mm:ss" allowClear={false} disabled={busy} value={[dayjs(range[0]), dayjs(range[1])]}
          onChange={value => { if (value?.[0] && value[1]) setRange([value[0].toISOString(), value[1].toISOString()]); }} />
        <Select aria-label="Метка" placeholder="Выберите метку" showSearch optionFilterProp="label" disabled={busy} value={label} onChange={setLabel} options={[...observationLabels]} />
        <Radio.Group aria-label="Уверенность" optionType="button" disabled={busy} value={confidence} onChange={e => setConfidence(e.target.value)}
          options={[{value: 'sure', label: 'Уверен'}, {value: 'tentative', label: 'Предположительно'}]} />
        <Input.TextArea aria-label="Комментарий" placeholder="Комментарий (необязательно)" disabled={busy} maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} />
        {rangeError ? <Alert type="warning" message={rangeError} /> : null}
        {error ? <Alert type="error" message={error} /> : null}
        <Typography.Text type="secondary">Метка фиксирует ваше мнение и не подтверждает отказ.</Typography.Text>
        <Space><Button type="primary" loading={busy} disabled={!label || !!rangeError || !create} onClick={() => void save()}>Сохранить</Button><Button disabled={busy} onClick={cancel}>Отмена</Button></Space>
      </section> : null}
    </div>
  </Card>;
}
