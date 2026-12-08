import {useState} from 'react';
import {Alert, App, Button, Card, Checkbox, Empty, Popconfirm, Space, Tag, Typography} from 'antd';
import {toApiError} from '@/api/client';
import {deviationApi, type Observation} from '@/api/deviations';
import {useAuth} from '@/auth/AuthProvider';
import {isActiveObservation, observationLabelText, observationTime} from '@/lib/observationLabels';

interface Props {
  wellId: string;
  notes: Observation[];
  loading: boolean;
  error: unknown;
  onShow: (note: Observation, edit: boolean) => void;
  onChanged: () => void;
}

export function ObservationList({wellId, notes, loading, error, onShow, onChanged}: Props) {
  const auth = useAuth(), {message} = App.useApp();
  const [history, setHistory] = useState(false), [busy, setBusy] = useState('');
  const read = auth.can('telemetry.observations.read'), create = auth.can('telemetry.observations.create');
  const telemetry = auth.can('telemetry.read') && auth.can('integrations.read');
  if (!read && !auth.can('telemetry.observations.export')) return null;
  const shown = history ? notes : notes.filter(isActiveObservation);
  async function withdraw(note: Observation) {
    const ticket = auth.capturePrivate();
    setBusy(note.observation_id);
    try {
      await deviationApi.withdrawObservation(note.observation_id);
      if (ticket.current()) {message.success('Наблюдение отозвано'); onChanged();}
    } catch (e) {if (ticket.current()) message.error(toApiError(e).message);}
    finally {if (ticket.current()) setBusy('');}
  }
  async function download() {
    const ticket = auth.capturePrivate();
    try {
      const data = await deviationApi.exportObservations(wellId, '');
      if (!ticket.current()) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
      const link = document.createElement('a'); link.href = url; link.download = `observations-${wellId}.json`; link.click(); URL.revokeObjectURL(url);
    } catch (e) {if (ticket.current()) message.error(toApiError(e).code === 'observation_export_limit' ? 'Более 1000 наблюдений — выгрузка недоступна' : 'Выгрузка наблюдений недоступна');}
  }
  return <Card title="Наблюдения технологов" extra={auth.can('telemetry.observations.export') ? <Button onClick={() => void download()}>Выгрузить</Button> : null}>
    <div className="pulse-stack">
      {error ? <Alert type="warning" message="Наблюдения недоступны" action={<Button onClick={onChanged}>Повторить</Button>} /> : null}
      {notes.some(note => !isActiveObservation(note)) ? <Checkbox checked={history} onChange={e => setHistory(e.target.checked)}>Показывать исправленные и отозванные</Checkbox> : null}
      {loading ? <Typography.Text type="secondary">Загрузка наблюдений…</Typography.Text> : null}
      {read && !loading && !error && !shown.length ? <Empty description="Наблюдений пока нет" /> : null}
      {shown.map(note => {
        const own = String(auth.principal?.account_id) === note.author_id && isActiveObservation(note);
        return <article className="observation-item" key={note.observation_id}>
          <Space wrap>
            <Typography.Text strong>{observationLabelText(note)}</Typography.Text>
            {note.confidence === 'tentative' ? <Tag>предположительно</Tag> : null}
            {note.superseded_by ? <Tag>исправлено записью № {note.superseded_by}</Tag> : null}
            {note.withdrawn_at ? <Tag>отозвано</Tag> : null}
          </Space>
          <div>{observationTime(note.from)} — {observationTime(note.to)} МСК</div>
          {note.comment ? <div>{note.comment}</div> : null}
          <Typography.Text type="secondary">№ {note.observation_id} · источник {note.source_id} · автор ID {note.author_id} · записано {observationTime(note.recorded_at)}</Typography.Text>
          <Space wrap>
            <Button size="small" disabled={!telemetry} onClick={() => onShow(note, false)}>Показать на графике</Button>
            {own && create && telemetry ? <>
              <Button size="small" onClick={() => onShow(note, true)}>Исправить</Button>
              <Popconfirm title="Отозвать наблюдение?" description="Запись останется в истории с отметкой об отзыве." okText="Отозвать" cancelText="Отмена" onConfirm={() => withdraw(note)}>
                <Button size="small" danger loading={busy === note.observation_id}>Отозвать</Button>
              </Popconfirm>
            </> : null}
          </Space>
        </article>;
      })}
    </div>
  </Card>;
}
