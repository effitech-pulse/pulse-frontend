import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Input, Select } from 'antd';
import type { OperatingDraft } from '../../lib/operatingStateDraft';
import { operatingStateLabels, operatingStates } from '../../lib/operatingReports';
import { readWorkRecord } from '../../api/workRecords';
const titles = { create: 'Внести подтверждённый интервал', transition: 'Сменить состояние', close: 'Закрыть подтверждение', correct: 'Исправить запись', void: 'Признать запись ошибочной' };
interface Props {
    draft: OperatingDraft;
    onChange: (value: OperatingDraft) => void;
    onSubmit: () => void;
    onCancel: () => void;
    onReread: () => void;
    canReadWork: boolean;
    pending: boolean;
    unknown: boolean;
    conflict: boolean;
    issues?: {
        path: string;
        message: string;
    }[];
    validation?: string;
}
export function OperatingStateEditor({ draft, onChange, onSubmit, onCancel, onReread, canReadWork, pending, unknown, conflict, issues = [], validation }: Props) {
    const summary = useRef<HTMLDivElement>(null), heading = useRef<HTMLHeadingElement>(null);
    const [workStatus, setWorkStatus] = useState('');
    const workAbort = useRef<AbortController>();
    useEffect(() => { heading.current?.focus(); return () => workAbort.current?.abort(); }, []);
    useEffect(() => { if (validation || issues.length)
        summary.current?.focus(); }, [validation, issues]);
    const blocked = pending || unknown || conflict;
    const patch = (value: Partial<OperatingDraft['patch']>) => { workAbort.current?.abort(); setWorkStatus(''); onChange({ ...draft, patch: { ...draft.patch, ...value }, confirm_continuing: false }); };
    const value = (key: keyof OperatingDraft['patch']) => Object.hasOwn(draft.patch, key) ? draft.patch[key] : draft.action === 'correct' && draft.target && key !== 'confirm_continuing' ? draft.target[key] : undefined;
    const currentEnd = value('effective_to');
    const open = draft.action === 'transition' || ['create', 'correct'].includes(draft.action) && currentEnd === null;
    const fieldIssue = (key: string) => issues.find(issue => issue.path === key || issue.path === `data.${key}`)?.message;
    const field = (key: 'effective_from' | 'effective_to', label: string) => <label className="operating-field" htmlFor={`operating-${key}`}>{label}<Input id={`operating-${key}`} value={String(value(key) ?? '')} disabled={blocked || key === 'effective_to' && currentEnd === null} status={fieldIssue(key) ? 'error' : undefined} aria-describedby={fieldIssue(key) ? `operating-${key}-error` : undefined} placeholder="2026-11-04T12:00:00.000001+03:00" onChange={e => patch({ [key]: e.target.value })}/>{fieldIssue(key) ? <span id={`operating-${key}-error`} role="alert">{fieldIssue(key)}</span> : null}</label>;
    return <section className="operating-panel operating-editor">
  <h2 ref={heading} tabIndex={-1}>{titles[draft.action]}</h2><p>Скважина · ID Pulse {draft.well_id} · ревизия линии {draft.timeline_revision}</p>
  {draft.action==='transition'?<aside className="operating-notice"><strong>{draft.current_interval?`Сейчас подтверждено: ${operatingStateLabels[draft.current_interval.state]}`:'Сейчас нет подтверждённого интервала'}</strong>{draft.current_interval?<p>Начало: {draft.current_interval.effective_from}. Последнее подтверждение: {draft.current_interval.last_confirmed_at}. Переход атомарно закроет текущий интервал и откроет новое состояние на одной границе.</p>:<p>Переход откроет новое состояние; прошлый неподтверждённый участок останется неизвестным.</p>}</aside>:null}
  {draft.target ? <p>Запись {draft.target.id} · ревизия {draft.target.revision}. Полные границы: {draft.target.effective_from} — {draft.target.effective_to ?? 'Продолжается'}</p> : null}
  {draft.action === 'close' ? <Alert type="info" message="После конца — неизвестно" description="Закрытие не означает запуск, ремонт или простой. Для нового состояния используйте «Сменить состояние»."/> : null}
  {draft.action === 'void' ? <Alert type="warning" message="Факт перестанет участвовать в отчёте" description="Участок станет неизвестным. История и причина сохранятся; соседние записи не изменятся."/> : null}
  {validation || issues.length ? <div className="operating-validation" role="alert" tabIndex={-1} ref={summary}><strong>Проверьте поля</strong>{validation ? <p>{validation}</p> : null}{issues.map((issue, index) => <p key={index}><a href={`#operating-${['state', 'effective_from', 'effective_to', 'effective_at', 'reason', 'work_ref'].includes(issue.path.replace(/^data\./, '')) ? issue.path.replace(/^data\./, '') : 'reason'}`}>{issue.message}</a></p>)}</div> : null}
  {conflict ? <Alert type="warning" message="Конфликт: черновик сохранён" description="Перечитайте интервалы и сравните изменения перед новым сохранением." action={<Button onClick={onReread} disabled={pending}>Перечитать интервалы</Button>}/> : null}
  {unknown ? <Alert type="warning" message="Ответ на сохранение потерян" description="Проверить повтором отправляет ту же операцию с прежним request_id."/> : null}
  <form onSubmit={event => { event.preventDefault(); onSubmit(); }}>
   {['create', 'transition', 'correct'].includes(draft.action) ? <label className="operating-field" htmlFor="operating-state">Состояние *<Select id="operating-state" value={value('state') as import('../../api/operatingReports').OperatingState | undefined} disabled={blocked} options={operatingStates.map(state => ({ value: state, label: operatingStateLabels[state] }))} onChange={state => patch({ state })}/></label> : null}
   {['create', 'correct'].includes(draft.action) ? <>{field('effective_from', 'Начало * · Europe/Moscow')}<Checkbox checked={currentEnd === null} disabled={blocked} onChange={e => patch({ effective_to: e.target.checked ? null : '' })}>Продолжается сейчас</Checkbox>{field('effective_to', 'Конец * · Europe/Moscow')}</> : null}
   {['transition', 'close'].includes(draft.action) ? <label className="operating-field" htmlFor="operating-effective_at">Момент {draft.action === 'close' ? 'закрытия' : 'смены'} * · Europe/Moscow<Input id="operating-effective_at" value={draft.effective_at} disabled={blocked} onChange={e => onChange({ ...draft, effective_at: e.target.value, confirm_continuing: false })}/></label> : null}
   {!['void'].includes(draft.action) ? <small>Точное время с часовым поясом, до 6 знаков после секунды. Будущий момент недопустим. Если известна только дата, оставьте участок неизвестным.</small> : null}
   {open ? <Checkbox checked={draft.confirm_continuing} disabled={blocked} onChange={e => onChange({ ...draft, confirm_continuing: e.target.checked })}>Подтверждаю, что состояние продолжается сейчас</Checkbox> : null}
   <label className="operating-field" htmlFor="operating-reason">Причина подтверждения *<Input.TextArea id="operating-reason" value={draft.reason} disabled={blocked} autoSize={{ minRows: 2, maxRows: 8 }} status={fieldIssue('reason') ? 'error' : undefined} onChange={e => onChange({ ...draft, reason: e.target.value })}/>{fieldIssue('reason') ? <span role="alert">{fieldIssue('reason')}</span> : null}</label>
   {canReadWork && ['create', 'correct', 'transition'].includes(draft.action) ? <><div className="operating-controls"><label className="operating-field" htmlFor="operating-work_ref">Работа · ID, необязательно<Input id="operating-work_ref" value={String(value('work_ref') ?? '')} disabled={blocked} onChange={e => patch({ work_ref: e.target.value })}/></label><Button disabled={blocked || !value('work_ref')} onClick={async () => { const id = String(value('work_ref') ?? ''); const aborter = new AbortController(); workAbort.current?.abort(); workAbort.current = aborter; setWorkStatus('Проверяем…'); try {
        const work = await readWorkRecord(id, aborter.signal);
        if (!aborter.signal.aborted)
            setWorkStatus(work.well_id === draft.well_id ? 'Работа доступна для этой скважины' : 'Работа недоступна');
    }
    catch {
        if (!aborter.signal.aborted)
            setWorkStatus('Работа недоступна');
    } }}>Проверить ID</Button>{draft.action === 'correct' ? <Button disabled={blocked} onClick={() => patch({ work_ref: null })}>Снять связь</Button> : null}</div><p role="status">{workStatus}</p><small>Даты и длительность работы не переносятся в интервал.</small></> : null}
   <div className="operating-controls"><Button disabled={pending || unknown} onClick={onCancel}>Отмена</Button><Button type="primary" htmlType="submit" disabled={pending || conflict} loading={pending}>{unknown ? 'Проверить повтором' : 'Сохранить подтверждение'}</Button></div>
  </form><small>Время внесения назначит сервер после сохранения. Незавершённый ввод хранится в памяти текущего сеанса.</small>
 </section>;
}
