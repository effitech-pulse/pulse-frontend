import { apiClient } from './client';
import { parseTeamReport, parseTeamReportDetails, type TeamQuery, type TeamMetric } from '../lib/teamReport';
import { uaID, uaURL, uaOpaque } from '../lib/uaLinks';
export const teamReportApi = {
    async summary(query: TeamQuery, signal?: AbortSignal) { const { data } = await apiClient.get(uaURL('/api/v1/ua/team-report', { ...query, employee_id: query.employee_id ? uaID(query.employee_id) : undefined }), { signal }); const parsed = parseTeamReport(data); if (parsed.window.from !== query.from || parsed.window.to !== query.to || query.employee_id && parsed.employees.some(row => row.employee.account_id !== query.employee_id))
        throw new Error('team_report_response_mismatch'); return parsed; },
    async details(query: TeamQuery & {
        employee_id: string;
        metric: TeamMetric;
        expected_view_id: string;
        cursor?: string;
    }, signal?: AbortSignal) { const { data } = await apiClient.get(uaURL('/api/v1/ua/team-report/details', { ...query, employee_id: uaID(query.employee_id), expected_view_id: uaOpaque(query.expected_view_id), limit: 50 }), { signal }); const parsed = parseTeamReportDetails(data); if (parsed.window.from !== query.from || parsed.window.to !== query.to || parsed.view_id !== query.expected_view_id)
        throw new Error('team_report_response_mismatch'); return parsed; },
};
