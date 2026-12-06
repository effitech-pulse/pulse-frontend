import { parseTaskSubmission, type TaskSubmission } from './taskReviews.ts';
import { uaID, uaOpaque } from './uaLinks.ts';
import type { UAEmployee, UACompletion } from '../api/ua';
export const TEAM_QUALITY_METRICS = ['first_accepted', 'first_returned', 'first_reviewed', 'closing_pending_reviews', 'other_review_decisions'] as const;
export type TeamQualityMetric = typeof TEAM_QUALITY_METRICS[number];
export const TEAM_METRICS = ['opening_open', 'assigned_tasks', 'completed_tasks', 'completion_events', 'closing_open', 'closing_overdue', 'actions', ...TEAM_QUALITY_METRICS] as const;
export type TeamMetric = typeof TEAM_METRICS[number];
export const TEAM_METRIC_LABELS: Record<TeamMetric, string> = { opening_open: 'На начало', assigned_tasks: 'Назначено', completed_tasks: 'Завершённые поручения', completion_events: 'Завершения', closing_open: 'На конец', closing_overdue: 'Просрочено', actions: 'Действия', first_accepted: 'Принято с первого раза', first_returned: 'Возвращено впервые', first_reviewed: 'Проверено впервые', closing_pending_reviews: 'Ждали проверки на конец периода', other_review_decisions: 'Повторные и другие проверки' };
export interface TeamMetricValue {
    value: string | null;
    reason: string | null;
}
export interface TeamWindow {
    from: string;
    to: string;
    timezone: 'Europe/Moscow';
}
export interface TeamCoverage {
    complete: boolean;
    reason: string | null;
}
export interface TeamSource {
    id: string;
    label: string;
    synthetic: boolean;
    coverage: TeamCoverage;
}
export interface TeamQuality extends Record<TeamQualityMetric, TeamMetricValue> {
    available: boolean;
    reason: string;
    coverage: TeamCoverage;
    tracking_started_at: string | null;
    first_acceptance_percent: string | null;
}
export type TeamEmployee = {
    employee: UAEmployee;
    quality: TeamQuality;
} & Record<Exclude<TeamMetric, TeamQualityMetric>, TeamMetricValue>;
export interface TeamReport {
    window: TeamWindow;
    view_id: string;
    coverage: TeamCoverage;
    sources: TeamSource[];
    employees: TeamEmployee[];
}
export interface TeamDetail {
    review: TaskSubmission | null;
    id: string;
    occurred_at: string;
    source_id: string;
    action: string;
    task_id: string | null;
    object_id: string;
    title: string;
    actor: UAEmployee | null;
    assignee: UAEmployee | null;
    status: string;
    due_date: string;
    completion: UACompletion | null;
    reason: string | null;
}
export interface TeamDetails {
    window: TeamWindow;
    view_id: string;
    items: TeamDetail[];
    next_cursor: string | null;
}
export interface TeamQuery {
    from: string;
    to: string;
    employee_id?: string;
}
export interface TeamSelection {
    from: string;
    through: string;
    employee_id?: string;
}
const invalid = (): never => { throw new Error('team_report_invalid_response'); };
function object(v: unknown): Record<string, unknown> { return v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : invalid(); }
function text(v: unknown, max = 2000): string { return typeof v === 'string' && v.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v) ? v : invalid(); }
function bool(v: unknown): boolean { return typeof v === 'boolean' ? v : invalid(); }
function nullable(v: unknown): string | null { return v === null ? null : text(v); }
function list(v: unknown): unknown[] { return Array.isArray(v) ? v : invalid(); }
function date(v: unknown): string { const s = text(v, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) !== s)
    return invalid(); return s; }
export function shiftReportDate(value: string, days: number): string { const d = new Date(date(value) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
export function reportWindow(from: string, through: string): TeamQuery { const start = date(from), to = shiftReportDate(through, 1); const days = (Date.parse(to) - Date.parse(start)) / 86400000; if (days < 1 || days > 90)
    throw new Error('team_report_invalid_period'); return { from: start, to }; }
export function reportSelection(p: URLSearchParams, now = new Date()): TeamSelection { const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); const defaults = { from: shiftReportDate(today, -7), through: shiftReportDate(today, -1) }; try {
    const from = p.get('report_from') ?? defaults.from, through = p.get('report_to') ?? defaults.through;
    reportWindow(from, through);
    const employee_id = p.get('report_employee');
    return { from, through, ...(employee_id ? { employee_id: uaID(employee_id) } : {}) };
}
catch {
    return defaults;
} }
function employee(v: unknown): UAEmployee { const o = object(v); return { account_id: uaID(o.account_id), display_name: text(o.display_name), active: bool(o.active) }; }
function coverage(v: unknown): TeamCoverage { const o = object(v); return { complete: bool(o.complete), reason: nullable(o.reason) }; }
function windowValue(v: unknown): TeamWindow { const o = object(v); if (o.timezone !== 'Europe/Moscow')
    return invalid(); return { from: date(o.from), to: date(o.to), timezone: o.timezone }; }
function metric(v: unknown): TeamMetricValue { const o = object(v), value = nullable(o.value), reason = nullable(o.reason); if (value !== null && !/^(0|[1-9]\d*)$/.test(value))
    return invalid(); if (value === null && reason === null)
    return invalid(); return { value, reason }; }
function quality(q: Record<string, unknown>): TeamQuality {
    const available = bool(q.available), reason = text(q.reason);
    if (q.coverage === undefined) {
        if (available || reason !== 'review_verdict_unavailable') return invalid();
        return { available, reason, coverage: { complete: false, reason }, tracking_started_at: null, first_acceptance_percent: null,
            ...Object.fromEntries(TEAM_QUALITY_METRICS.map(key => [key, { value: null, reason }])) } as TeamQuality;
    }
    const percent = nullable(q.first_acceptance_percent), started = nullable(q.tracking_started_at);
    if (percent !== null && !/^(?:[0-9]|[1-9][0-9])\.[0-9]$|^100\.0$/.test(percent)) return invalid();
    if (started !== null && !Number.isFinite(Date.parse(started))) return invalid();
    const reviewCoverage = coverage(q.coverage);
    if ((!reviewCoverage.complete || !available) && percent !== null) return invalid();
    return { available, reason, coverage: reviewCoverage, tracking_started_at: started, first_acceptance_percent: percent,
        ...Object.fromEntries(TEAM_QUALITY_METRICS.map(key => [key, metric(q[key])])) } as TeamQuality;
}
export function teamEmployeeMetric(row: TeamEmployee, key: TeamMetric): TeamMetricValue {
    return TEAM_QUALITY_METRICS.includes(key as TeamQualityMetric) ? row.quality[key as TeamQualityMetric] : row[key as Exclude<TeamMetric, TeamQualityMetric>];
}
export function parseTeamReport(v: unknown): TeamReport { const o = object(v); const employees = list(o.employees).map(value => { const row = object(value), q = object(row.quality); return { employee: employee(row.employee), quality: quality(q), ...Object.fromEntries(TEAM_METRICS.filter(key => !TEAM_QUALITY_METRICS.includes(key as TeamQualityMetric)).map(key => [key, metric(row[key])])) } as TeamEmployee; }); if (new Set(employees.map(r => r.employee.account_id)).size !== employees.length)
    return invalid(); return { window: windowValue(o.window), view_id: uaOpaque(o.view_id), coverage: coverage(o.coverage), employees, sources: list(o.sources).map(value => { const s = object(value); return { id: text(s.id), label: text(s.label), synthetic: bool(s.synthetic), coverage: coverage(s.coverage) }; }) }; }
function completion(v: unknown): UACompletion | null { if (v === null)
    return null; const c = object(v); if (c.kind !== 'result' && c.kind !== 'self_reported')
    return invalid(); const conclusion = c.conclusion ?? null; if (conclusion !== null && !['confirmed', 'not_confirmed', 'inconclusive'].includes(String(conclusion)))
    return invalid(); return { kind: c.kind, note: nullable(c.note), conclusion: conclusion as UACompletion['conclusion'] }; }
export function parseTeamReportDetails(v: unknown): TeamDetails { const o = object(v); return { window: windowValue(o.window), view_id: uaOpaque(o.view_id), next_cursor: o.next_cursor === null ? null : uaOpaque(o.next_cursor), items: list(o.items).map(value => { const d = object(value), at = text(d.occurred_at); if (!Number.isFinite(Date.parse(at)))
        return invalid(); const review = d.review == null ? null : parseTaskSubmission(d.review); if (review && review.task_id !== d.task_id) return invalid(); return { review, id: text(d.id), occurred_at: at, source_id: text(d.source_id), action: text(d.action), task_id: d.task_id === null ? null : uaID(d.task_id), object_id: text(d.object_id), title: text(d.title), actor: d.actor === null ? null : employee(d.actor), assignee: d.assignee === null ? null : employee(d.assignee), status: text(d.status), due_date: text(d.due_date), completion: completion(d.completion), reason: nullable(d.reason) }; }) }; }
/** Склонение использует исходную decimal-строку без преобразования в Number. */
export function teamCountLabel(value: string | null, forms: readonly [
    string,
    string,
    string
]): string {
    if (value === null)
        return forms[2];
    const end = Number(value.slice(-2)), last = end % 10;
    return end >= 11 && end <= 14 ? forms[2] : last === 1 ? forms[0] : last >= 2 && last <= 4 ? forms[1] : forms[2];
}

export interface TeamPeriodError {field:'from'|'through';message:string}
export function reportPeriodError(from:string,through:string,today:string):TeamPeriodError|undefined {
    try { date(from); } catch { return {field:'from',message:'Укажите корректную дату начала периода.'}; }
    try { date(through); } catch { return {field:'through',message:'Укажите корректную дату конца периода.'}; }
    if(through>today)return {field:'through',message:'Выберите завершённый календарный день.'};
    try { reportWindow(from,through); } catch { return {field:'from',message:'Выберите от 1 до 90 завершённых календарных дней.'}; }
    return undefined;
}
export function teamMetricUnavailableReason(reason:string|null):string {
    return reason==='external_history_expired'?'История действий внешнего источника за этот период очищена по сроку хранения.':'История неполная';
}
