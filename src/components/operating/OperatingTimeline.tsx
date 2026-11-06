import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { readWorkRecord } from '../../api/workRecords';
import type { WorkRecord } from '../../api/workRecords';
import { WorkRecordDetails } from '../work-records/WorkRecordPreview';
import { Button } from 'antd';
import { Link } from 'react-router-dom';
import { PulseTable } from '../common/PulseTable';
import type { OperatingAction, OperatingHistory, OperatingInterval, OperatingTimeline as Timeline, TimelineSegment } from '../../api/operatingReports';
import { operatingStateLabels } from '../../lib/operatingReports';
const actionLabels:Record<string,string>={create:'Создание',transition:'Смена состояния',close:'Закрытие',correct:'Исправление',void:'Признание ошибочной'};
interface Props {
    timeline: Timeline;
    selected: OperatingInterval | null;
    history: OperatingHistory | null;
    canUpdate: boolean;
    canReadWork: boolean;
    canReadTelemetry: boolean;
    pending: boolean;
    onSelect: (interval: OperatingInterval) => void;
    onCommand: (action: OperatingAction, target?: OperatingInterval) => void;
    onMore: () => void;
    onMoreHistory: () => void;
    range: {
        from: string;
        to: string;
    };
}
export function OperatingWorkReference({ well, id }: {
    well: string;
    id: string;
}) {
    const auth = useAuth(), [record, setRecord] = useState<WorkRecord | null>(null), [status, setStatus] = useState(''), aborter = useRef<AbortController>();
    useEffect(() => () => { aborter.current?.abort(); }, [auth.privateEpoch, well, id]);
    if (!auth.can('work_records.read') || auth.privateBlocked)
        return null;
    return <div><Button type="link" onClick={async () => { aborter.current?.abort(); const controller = new AbortController(); aborter.current = controller; const ticket = auth.capturePrivate(); setRecord(null); setStatus('Загружаем работу…'); try {
        const work = await readWorkRecord(id, controller.signal);
        if (!controller.signal.aborted && ticket.current()) {
            if (work.well_id === well) {
                setRecord(work);
                setStatus('');
            }
            else
                setStatus('Работа недоступна');
        }
    }
    catch {
        if (!controller.signal.aborted && ticket.current())
            setStatus('Работа недоступна');
    } }}>Работа {id} — открыть</Button><span role="status">{status}</span>{record?.well_id === well ? <section className="operating-panel"><h3>Текущая запись работы на момент открытия</h3><p>Запись работы не является частью замороженного отчёта или Excel.</p><WorkRecordDetails record={record}/><Button onClick={() => setRecord(null)}>Закрыть работу</Button></section> : null}</div>;
}
export function OperatingIntervalDetails({ interval, canReadWork = false }: {
    interval: OperatingInterval;
    canReadWork?: boolean;
}) { return <div className="operating-interval-details"><p>Запись {interval.id} · ревизия {interval.revision} · {operatingStateLabels[interval.state]} · {interval.validity === 'voided' ? 'Признана ошибочной' : 'Ручное подтверждение'}</p><p>Полные границы: {interval.effective_from} — {interval.effective_to ?? 'Продолжается'}</p><p>Внесено: {interval.recorded_at} · Подтверждено повторно: {interval.last_confirmed_at}</p><p>Причина: {interval.reason}</p>{canReadWork && interval.work_ref ? <OperatingWorkReference key={interval.work_ref} well={interval.well_id} id={interval.work_ref}/> : null}</div>; }
export function OperatingTimeline(props: Props) {
    const { timeline, selected, history } = props, update = props.canUpdate && !timeline.archived_at, current = timeline.current_interval;
    return <>
  <div className="operating-controls">{props.canReadTelemetry ? <Link to={`/wells/${encodeURIComponent(timeline.well_id)}?tab=telemetry`}>Телеметрия</Link> : null}{props.canReadWork ? <Link to={`/wells/${encodeURIComponent(timeline.well_id)}?tab=history&history_mode=works`}>Работы и замены</Link> : null}</div>
  <section className="operating-panel"><h2>Сейчас · {current ? `подтверждено: ${operatingStateLabels[current.state]}` : 'нет продолжающегося подтверждения'}</h2>{current ? <OperatingIntervalDetails interval={current} canReadWork={props.canReadWork}/> : <p>Неизвестно. Текущее утверждение отдельно от выбранного отчётного периода.</p>}
   {timeline.archived_at ? <p>Архивная скважина · только чтение</p> : null}
   {update ? <div className="operating-controls"><Button type="primary" disabled={props.pending} onClick={() => props.onCommand(current ? 'transition' : 'create')}>Подтвердить состояние</Button><Button disabled={props.pending} onClick={() => props.onCommand('create')}>Внести прошлый интервал</Button>{current?.effective_to === null ? <Button disabled={props.pending} onClick={() => props.onCommand('close', current)}>Закрыть подтверждение</Button> : null}</div> : null}
  </section>
  <h2>Интервалы · [{props.range.from}, {props.range.to})</h2>
  <section className="operating-panel"><PulseTable<TimelineSegment> mode="static" rows={timeline.items} rowKey={row => `${row.from}:${row.to}`} scroll={{ x: 1050 }} columns={[
            { key: 'open', title: 'Действия', width: 120, render: (_, r) => r.interval ? <Button type="link" disabled={props.pending} onClick={() => props.onSelect(r.interval!)}>Открыть</Button> : <span>Пробел</span> },
            { key: 'from', title: 'Начало · UTC', width: 240, dataIndex: 'from' }, { key: 'to', title: 'Конец · UTC', width: 240, dataIndex: 'to' },
            { key: 'state', title: 'Состояние', width: 150, render: (_, r) => operatingStateLabels[r.state] },
            { key: 'basis', title: 'Основание', width: 180, render: (_, r) => r.interval ? `Ручное · запись ${r.interval.id}` : 'Пробел · нет записи' },
            { key: 'reason', title: 'Причина', width: 240, render: (_, r) => r.interval?.reason ?? 'Состояние не подтверждено' }
        ]}/>{timeline.next_cursor ? <Button disabled={props.pending} onClick={props.onMore}>Загрузить ещё интервалы</Button> : null}</section>
  <aside className="operating-notice"><strong>Пробел не является записью</strong><p>Для пробела нет ID, ревизии или истории изменений. Можно внести подтверждённый интервал с точными границами.</p></aside>
  {selected ? <section className="operating-panel"><OperatingIntervalDetails interval={selected} canReadWork={props.canReadWork}/>{update ? <div className="operating-controls"><Button disabled={props.pending} onClick={() => props.onCommand('correct', selected)}>Исправить</Button><Button disabled={props.pending} onClick={() => props.onCommand('void', selected)}>Признать ошибочной</Button></div> : null}</section> : null}
  {history ? <section className="operating-panel"><h2>История записи</h2>{history.items.map(event => <article key={event.id} className="operating-event"><h3>{actionLabels[event.action]??'Изменение'} · ревизия {event.revision}</h3><p>{event.actor.display_name ?? 'Автор не указан'} · внесено {event.recorded_at}</p><p>Время факта: {event.effective_at}</p><p>Причина: {event.reason}</p>{event.before ? <><h3>До</h3><OperatingIntervalDetails interval={event.before} canReadWork={props.canReadWork}/></> : <p>До: записи не было</p>}<h3>После</h3><OperatingIntervalDetails interval={event.after} canReadWork={props.canReadWork}/></article>)}{history.next_cursor ? <Button disabled={props.pending} onClick={props.onMoreHistory}>Загрузить ещё историю</Button> : null}</section> : null}
 </>;
}
