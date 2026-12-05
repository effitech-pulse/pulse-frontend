import { apiClient } from "./client";
import type { Scalar, TableQuery, TableFilter } from "../lib/tableQuery";
export interface SourceFieldDefinition {
  source_name?: string;
  field_id: string;
  source_id: string;
  key: string;
  entity: "well";
  binding: string;
  entity_key: string;
  name: string;
  type: "number" | "string" | "boolean" | "datetime";
  unit: string;
  purpose: "measurement" | "setpoint" | "attribute";
  column_enabled: boolean;
  filter_enabled: boolean;
  sort_enabled: boolean;
  operators: string[];
  revision: number;
}
export interface SourceFieldPatch {
  key: string;
  name: string;
  type: SourceFieldDefinition["type"];
  purpose: SourceFieldDefinition["purpose"];
  column_enabled: boolean;
  filter_enabled: boolean;
  sort_enabled: boolean;
}
export interface SourceFieldDictionary {
  source_id: string;
  revision: number;
  fields: SourceFieldDefinition[];
}
export type SourceFieldFilter =
  TableFilter | { field: string; op: "gt" | "lt"; values: Scalar[] };
export interface SourceFieldSelection {
  columns: string[];
  presence: string[];
  query: Omit<TableQuery, "filters"> & { filters: SourceFieldFilter[] };
}
export interface SourceFieldValue {
  value: Scalar;
  status: string;
  reason?: string;
  observed_at?: string;
  valid_from?: string;
  valid_to?: string | null;
}
const root = (source: string) =>
  "/api/v1/integrations/" + encodeURIComponent(source) + "/fields";
export const sourceFieldsApi = {
  dictionary: async (source: string, signal?: AbortSignal) =>
    (await apiClient.get<SourceFieldDictionary>(root(source), { signal })).data,
  save: async (
    source: string,
    input: { expected_revision: number; fields: SourceFieldPatch[] },
    signal?: AbortSignal,
  ) =>
    (
      await apiClient.put<SourceFieldDictionary>(root(source), input, {
        signal,
      })
    ).data,
  catalog: async (signal?: AbortSignal) =>
    (
      await apiClient.get<{ items: SourceFieldDefinition[] }>(
        "/api/v1/operating-reports/source-fields/catalog",
        { signal },
      )
    ).data,
};
