import { parseOrganizationTree } from '../lib/organizationTree';
import { apiClient } from './client';
import type { Decimal } from './access';
export interface WorkplaceReference { ngdu_id: Decimal; department_id: Decimal | null }
export interface Workplace { organization: string | null; division: string | null; department: string | null; reference?: WorkplaceReference | null; reference_names?: { ngdu: string; department: string | null } | null }
export interface ColleagueRef { id: Decimal; name: string; job_title: string | null; active: boolean }
/** Safe directory projection; never derives from the management Account DTO. */
export interface EmployeeProfile extends ColleagueRef { workplace: Workplace; manager: ColleagueRef | null }
export interface PeoplePage { items: EmployeeProfile[]; next_cursor: string | null }
export interface PeopleQuery { search?: string; include_inactive?: boolean; limit?: number; cursor?: string }
export interface ManagedProfile { first_name?: string | null; last_name?: string | null; middle_name?: string | null; birth_date?: string | null; revision: Decimal; job_title: string | null; workplace: Workplace; manager_id: Decimal | null }
export const peopleApi = {
 organizationTree: async (query: OrganizationTreeQuery = {}, signal?: AbortSignal) => parseOrganizationTree((await apiClient.get<unknown>('/api/v1/people/organization/tree', { params: query, signal })).data),
 list: async (query: PeopleQuery = {}) => (await apiClient.get<PeoplePage>('/api/v1/people', { params: query })).data,
 get: async (id: Decimal, signal?: AbortSignal) => (await apiClient.get<EmployeeProfile>(`/api/v1/people/${encodeURIComponent(id)}`, signal ? { signal } : undefined)).data,
};
export interface OrganizationTreeQuery { search?: string; include_inactive?: boolean }
export interface OrganizationEmployee { id: string; name: string; job_title: string | null; active: boolean }
export interface DepartmentNode { reference?: WorkplaceReference | null; key: string; value: string | null; employee_count: number; employees: OrganizationEmployee[] }
export interface DivisionNode { reference?: WorkplaceReference | null; key: string; value: string | null; employee_count: number; departments: DepartmentNode[] }
export interface OrganizationNode { key: string; value: string | null; employee_count: number; divisions: DivisionNode[] }
export interface OrganizationTree { complete: true; employee_count: number; organizations: OrganizationNode[] }
