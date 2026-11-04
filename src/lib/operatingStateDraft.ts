import type { OperatingAction, OperatingCommand, OperatingInterval, OperatingPatch, OperatingTimeline } from '../api/operatingReports.ts';
import { operatingTimeKey } from './operatingReports.ts';
export interface OperatingDraft {
    action: OperatingAction;
    well_id: string;
    timeline_revision: string;
    target?: OperatingInterval;
    current_interval: OperatingInterval|null;
    patch: OperatingPatch;
    effective_at: string;
    reason: string;
    confirm_continuing: boolean;
}
export function createOperatingDraft(action: OperatingAction, basis: Pick<OperatingTimeline, 'well_id' | 'timeline_revision' | 'current_interval'>, target?: OperatingInterval): OperatingDraft { return { action, well_id: basis.well_id, timeline_revision: basis.timeline_revision, current_interval:basis.current_interval, target, patch: {}, effective_at: '', reason: '', confirm_continuing: false }; }
export function toOperatingCommand(draft: OperatingDraft, request_id: string, canReadWork: boolean): OperatingCommand {
    const reason = draft.reason.trim();
    if (!reason || Array.from(reason).length > 2000 || new TextEncoder().encode(reason).length > 8000 || /[\u0000-\u0008\u000b-\u001f\u007f]/.test(reason))
        throw new Error('Причина обязательна: не более 2000 символов / 8000 байт');
    const data: OperatingCommand['data'] = {};
    const { action, patch, target } = draft;
    if (action === 'create' || action === 'correct') {
        for (const key of ['state', 'effective_from', 'effective_to'] as const)
            if (Object.hasOwn(patch, key))
                Object.assign(data, { [key]: patch[key] });
        if (action === 'create' && (!data.state || !data.effective_from || !Object.hasOwn(data, 'effective_to')))
            throw new Error('Укажите состояние, начало и конец');
        if (action === 'correct' && !Object.keys(patch).some(k => ['state', 'effective_from', 'effective_to', 'work_ref'].includes(k)))
            throw new Error('Измените хотя бы одно поле');
    }
    if (action === 'transition') {
        if (!patch.state)
            throw new Error('Укажите состояние');
        data.state = patch.state;
        data.effective_at = draft.effective_at;
    }
    if (action === 'close')
        data.effective_at = draft.effective_at;
    if ((action === 'create' || action === 'correct' || action === 'transition') && canReadWork && Object.hasOwn(patch, 'work_ref'))
        data.work_ref = patch.work_ref;
    if (data.work_ref != null && (!/^[1-9]\d*$/.test(data.work_ref) || BigInt(data.work_ref) > 9223372036854775807n))
        throw new Error('Некорректный ID работы');
    for (const key of ['effective_from', 'effective_to', 'effective_at'] as const)
        if (data[key] != null)
            operatingTimeKey(data[key]!);
    const from = data.effective_from ?? target?.effective_from, to = Object.hasOwn(data, 'effective_to') ? data.effective_to : target?.effective_to;
    if (from && to && operatingTimeKey(from) >= operatingTimeKey(to))
        throw new Error('Конец должен быть позже начала');
    const open = action === 'transition' || (action === 'create' || action === 'correct') && to === null;
    if (open) {
        if (!draft.confirm_continuing)
            throw new Error('Подтвердите явно, что состояние продолжается сейчас');
        data.confirm_continuing = true;
    }
    const command: OperatingCommand = { action, request_id, expected_timeline_revision: draft.timeline_revision, reason, data };
    if (['correct', 'close', 'void'].includes(action)) {
        if (!target)
            throw new Error('Перечитайте целевую запись');
        command.interval_id = target.id;
        command.expected_interval_revision = target.revision;
    }
    return command;
}
