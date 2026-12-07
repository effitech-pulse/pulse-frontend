import type {Observation} from '@/api/deviations';
import {telemetryTimeKey} from './telemetryTime.ts';

/** Метки технолога — мнение о участке, а не подтверждённый отказ. #2/#8/#9 объединены. */
export const observationLabels = [
  {value: 'normal', label: 'Норма'},
  {value: 'unknown_anomaly', label: 'Отклонение, причина неясна'},
  {value: 'failure_1', label: 'Парафин в НКТ'},
  {value: 'deposits_clogging', label: 'Отложения / механическое засорение'},
  {value: 'failure_3', label: 'Утечка НКТ, верхний интервал'},
  {value: 'failure_4', label: 'Утечка НКТ, нижний интервал'},
  {value: 'failure_5', label: 'Водонефтяная эмульсия'},
  {value: 'failure_6', label: 'Слом вала'},
  {value: 'failure_7', label: 'Смена условий пласта'},
  {value: 'failure_10', label: 'Износ рабочих колёс'},
  {value: 'failure_11', label: 'Деградация изоляции'},
  {value: 'failure_12', label: 'ЧРЭП, сеть или перегрев СУ'},
  {value: 'failure_13', label: 'Потеря связи'},
] as const;

export function observationLabelText(note: {label?: string}) {
  return observationLabels.find(item => item.value === note.label)?.label ?? 'Без метки';
}
export function observationColor(note: {label?: string}) {
  if (note.label === 'normal') return 'var(--series-green)';
  if (!note.label) return 'var(--series-blue)';
  return note.label === 'unknown_anomaly' ? 'var(--series-amber)' : '#d4380d';
}
export function isActiveObservation(note: Observation) {
  return !note.superseded_by && !note.withdrawn_at;
}
export function observationTime(value: string) {
  return new Date(value).toLocaleString('ru', {timeZone: 'Europe/Moscow'});
}

export interface ChartBand {id: string; range: [number, number]; color: string; label: string; tentative: boolean}

/** Полосы действующих записей, обрезанные по границам оси графика. */
export function observationBands(notes: Observation[], from?: string, to?: string): ChartBand[] {
  if (!from || !to) return [];
  const start = telemetryTimeKey(from), duration = telemetryTimeKey(to) - start;
  if (duration <= 0n) return [];
  const at = (value: string) => Number(telemetryTimeKey(value) - start) / Number(duration);
  return notes.filter(isActiveObservation).flatMap(note => {
    const a = Math.max(0, at(note.from)), b = Math.min(1, at(note.to));
    return b > a ? [{id: note.observation_id, range: [a, b] as [number, number], color: observationColor(note), label: observationLabelText(note), tentative: note.confidence === 'tentative'}] : [];
  });
}

/** Период графика вокруг записи: по длительности участка с каждой стороны, не меньше часа. */
export function periodAround(note: {from: string; to: string}): [string, string] {
  const from = Date.parse(note.from), to = Date.parse(note.to), pad = Math.max(to - from, 3_600_000);
  return [new Date(from - pad).toISOString(), new Date(to + pad).toISOString()];
}
