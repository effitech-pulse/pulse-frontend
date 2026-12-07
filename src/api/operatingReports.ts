import type {SourceFieldSelection,SourceFieldDefinition,SourceFieldValue} from './sourceFields';
import { apiClient } from './client';
import type { TableQuery } from '../lib/tableQuery';
export type OperatingState = 'operating' | 'repair' | 'idle' | 'unknown';
export type StateMap<T> = Record<OperatingState, T>;
export interface OperatingCapabilities {
    enabled: boolean;
    schema_version: string;
    can_read: boolean;
    can_update: boolean;
    can_export: boolean;
    timezone: 'Europe/Moscow';
    reason?: string;
    limits: {
        max_period_days: number;
        max_wells: number;
        max_intervals: number;
        max_page_size: number;
    };
}
export interface OperatingSelection {
    well_ids: string[];
    ngdu_ids: string[];
    department_ids: string[];
    search: string;
    include_archived: boolean;
}
export interface OperatingQuery {
    source_fields?:SourceFieldSelection;
    mode: 'current' | 'period';
    timezone: 'Europe/Moscow';
    as_of?: string;
    from?: string;
    to?: string;
    selection?: OperatingSelection;
    query?: TableQuery;
}
export interface OperatingReportRequest extends OperatingQuery {
    page_number?: number;
    page_size?: number;
    cursor?: string;
    expected_view_id?: string;
}
export type OperatingExportRequest=OperatingQuery&{expected_view_id:string;page_number?:never;page_size?:never;cursor?:never};
export interface PeriodMetrics {
    denominator_us: string;
    duration_us: StateMap<string>;
    hours: StateMap<string>;
    percent: StateMap<string | null>;
    coverage_percent: string | null;
}
export interface ReportSummary {
    well_count: string;
    state_counts: StateMap<string>;
    period: PeriodMetrics | null;
}
export interface OperatingBasis {
    kind: 'interval' | 'gap';
    interval_id?: string;
    effective_from?: string;
    effective_to?: string | null;
    last_confirmed_at?: string;
    reason?: string;
    work_ref?: string | null;
    work_ref_redacted: boolean;
}
export interface OperatingOrg {
    id: string;
    name: string;
}
export interface ReportRow {
    source_values?:Record<string,SourceFieldValue>;
    well_id: string;
    well_number: string | null;
    ngdu: OperatingOrg | null;
    department: OperatingOrg | null;
    active: boolean;
    archived_at: string | null;
    state: OperatingState;
    state_basis: OperatingBasis;
    period: PeriodMetrics | null;
    timeline_revision: string;
}
export interface ReportGroup {
    ngdu: OperatingOrg | null;
    departments: {
        department: OperatingOrg | null;
        summary: ReportSummary;
    }[];
    summary: ReportSummary;
}
export interface OperatingReport {
    source_columns?:SourceFieldDefinition[];
    schema_version: string;
    view_id: string;
    captured_at: string;
    basis: 'current_membership_and_organization';
    normalized_query: OperatingQuery;
    totals: ReportSummary;
    groups: ReportGroup[];
    items: ReportRow[];
    next_cursor: string | null;
}
export interface OperatingInterval {
    id: string;
    well_id: string;
    state: OperatingState;
    effective_from: string;
    effective_to: string | null;
    revision: string;
    validity: 'recorded' | 'voided';
    recorded_at: string;
    last_confirmed_at: string;
    source: 'manual';
    reason: string;
    work_ref?: string | null;
    work_ref_redacted: boolean;
}
export interface TimelineSegment {
    from: string;
    to: string;
    state: OperatingState;
    kind: 'interval' | 'gap';
    interval?: OperatingInterval;
}
export interface OperatingTimeline {
    well_id: string;
    timeline_revision: string;
    archived_at: string | null;
    current_interval: OperatingInterval | null;
    items: TimelineSegment[];
    next_cursor: string | null;
    timeline_view_id: string;
}
export interface OperatingTimelineRequest {
    from: string;
    to: string;
    page_size?: number;
    cursor?: string;
    report_context?: {
        query: OperatingQuery;
        expected_view_id: string;
    };
}
export interface OperatingEvent {
    id: string;
    well_id: string;
    interval_id: string;
    action: string;
    revision: string;
    timeline_revision: string;
    effective_at: string;
    recorded_at: string;
    actor: {
        id: string;
        display_name: string | null;
    };
    reason: string;
    before: OperatingInterval | null;
    after: OperatingInterval;
    request_id: string;
}
export interface OperatingHistory {
    items: OperatingEvent[];
    next_cursor: string | null;
}
export type OperatingAction = 'create' | 'transition' | 'close' | 'correct' | 'void';
export interface OperatingPatch {
    state?: OperatingState;
    effective_from?: string;
    effective_to?: string | null;
    work_ref?: string | null;
    confirm_continuing?: boolean;
}
export interface OperatingCommand {
    action: OperatingAction;
    request_id: string;
    expected_timeline_revision: string;
    interval_id?: string;
    expected_interval_revision?: string;
    reason: string;
    data: OperatingPatch & {
        effective_at?: string;
    };
}
export interface OperatingReceipt {
    request_id: string;
    well_id: string;
    timeline_revision: string;
    recorded_at: string;
    changes: {
        before: OperatingInterval | null;
        after: OperatingInterval;
    }[];
    event_ids: string[];
}
const ROOT = '/api/v1/operating-reports';
const wellRoot = (well: string) => `/api/v1/wells/${encodeURIComponent(well)}/operating-states`;
export const readOperatingCapabilities = (signal?: AbortSignal) => apiClient.get<OperatingCapabilities>(`${ROOT}/capabilities`, { signal }).then(r => r.data);
export const queryOperatingReport = (input: OperatingReportRequest, signal?: AbortSignal) => apiClient.post<OperatingReport>(`${ROOT}/query`, input, { signal }).then(r => r.data);
export const queryOperatingTimeline = (well: string, input: OperatingTimelineRequest, signal?: AbortSignal) => apiClient.post<OperatingTimeline>(`${wellRoot(well)}/query`, input, { signal }).then(r => r.data);
export const readOperatingHistory = (well: string, id: string, cursor?: string, signal?: AbortSignal) => apiClient.get<OperatingHistory>(`${wellRoot(well)}/${encodeURIComponent(id)}/history`, { params: { page_size: 50, ...(cursor ? { cursor } : {}) }, signal }).then(r => r.data);
export const applyOperatingCommand = (well: string, input: OperatingCommand, signal?: AbortSignal) => apiClient.post<OperatingReceipt>(`${wellRoot(well)}/commands`, input, { signal }).then(r => r.data);
/** Axios blob errors retain status, but their Problem body must be decoded before private-state handling. */
export async function exportOperatingReport(input: OperatingExportRequest, signal?: AbortSignal): Promise<Blob> {
    try {
        const result = await apiClient.post<Blob>(`${ROOT}/export`, input, { signal, responseType: 'blob', transformResponse: [value => value] });
        if (result.data.type.includes('json'))
            throw { response: { status: 503, data: JSON.parse(await result.data.text()) } };
        return result.data;
    }
    catch (error) {
        const response = (error as {
            response?: {
                data: unknown;
            };
        })?.response;
        if (response?.data instanceof Blob) {
            try {
                response.data = JSON.parse(await response.data.text());
            }
            catch { /* Safe generic error. */ }
        }
        throw error;
    }
}
