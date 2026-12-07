import { apiClient } from "./client";
import type { OperatingSelection } from "./operatingReports";
import { parseUATask, parseUADeviationResponse, type UATask } from "./ua";
import type { DeviationCreate } from "../lib/deviationAssignment";
export interface DeviationPair {
  pair_id: string;
  source_id: string;
  measurement_field_id: string;
  setpoint_field_id: string;
  measurement_channel: string;
  setpoint_channel: string;
  unit: string;
  absolute_unit: string;
  direction: "above" | "below";
  relative_allowed: boolean;
  demo: boolean;
  setpoint_unit: string;
  max_age_seconds: number;
  running_field: string;
  running_threshold: number;
  mapping_version: string;
}
export interface DeviationQuery {
  as_of: string;
  selection: OperatingSelection;
  pair_id: string;
  direction: "above" | "below";
  mode: "absolute" | "percent";
  threshold: number;
  view: "deviations" | "all" | "checks";
  sort?: string;
}
export interface DeviationContext {
  measurement_unit: string;
  difference_unit: string;
  well_id: string;
  pair_id: string;
  source_id: string;
  measurement_field_id: string;
  setpoint_field_id: string;
  measurement_channel: string;
  setpoint_channel: string;
  measurement_id: string;
  setpoint_id: string;
  measured_at: string;
  setpoint_valid_from: string;
  setpoint_valid_to: string | null;
  quality: string;
  fact: number;
  setpoint: number;
  difference: number;
  unit: string;
  query: DeviationQuery;
  view_id: string;
  captured_at: string;
  graph_from: string;
  graph_to: string;
  demo: boolean;
}
export type DeviationTaskSummary = Pick<
  UATask,
  | "task_id"
  | "revision"
  | "status"
  | "assignee"
  | "due_date"
  | "terminal_at"
  | "completion"
  | "observations"
  | "deviation_context"
>;
export interface DeviationRow {
  results?: {
    open: DeviationTaskSummary | null;
    latest_completed: DeviationTaskSummary | null;
  };
  well_id: string;
  well_number: string | null;
  status: "deviation" | "normal" | "unavailable";
  reason?: string;
  difference: number | null;
  context_token?: string;
  context?: DeviationContext;
}
export interface DeviationReport {
  view_id: string;
  captured_at: string;
  normalized_query: DeviationQuery;
  items: DeviationRow[];
  next_cursor: string | null;
}
export interface Observation {
  observation_id: string;
  well_id: string;
  source_id: string;
  channels: string[];
  from: string;
  to: string;
  comment: string;
  author_id: string;
  recorded_at: string;
  label?: string;
  confidence?: "sure" | "tentative";
  supersedes_id?: string;
  superseded_by?: string;
  withdrawn_at?: string;
}
export type ObservationInput = Omit<Observation, "observation_id" | "author_id" | "recorded_at" | "superseded_by" | "withdrawn_at"> & {
  request_id: string;
};
const root = "/api/v1/operating-reports/deviations";
export const deviationApi = {
  savePair: async (input: DeviationPair) =>
    (
      await apiClient.put<DeviationPair>(
        root + "/pairs/" + encodeURIComponent(input.pair_id),
        input,
      )
    ).data,
  exportReport: async (input: DeviationQuery & { expected_view_id: string }) =>
    (await apiClient.post<DeviationReport>(root + "/export", input)).data,

  results: async (
    well_id: string,
    measurement_field_id: string,
    setpoint_field_id: string,
    signal?: AbortSignal,
  ) => {
    const data = (
      await apiClient.get("/api/v1/ua/deviation-tasks/results", {
        params: { well_id, measurement_field_id, setpoint_field_id },
        signal,
      })
    ).data;
    return {
      open: data.open ? parseUATask(data.open) : null,
      latest_completed: data.latest_completed
        ? parseUATask(data.latest_completed)
        : null,
    };
  },
  catalog: async (signal?: AbortSignal) =>
    (
      await apiClient.get<{ items: DeviationPair[] }>(root + "/catalog", {
        signal,
      })
    ).data,
  query: async (
    input: DeviationQuery & {
      page_size?: number;
      cursor?: string;
      expected_view_id?: string;
    },
    signal?: AbortSignal,
  ) =>
    (await apiClient.post<DeviationReport>(root + "/query", input, { signal }))
      .data,
  assign: async (input: DeviationCreate, signal?: AbortSignal) => {
    const data = (
      await apiClient.post("/api/v1/ua/deviation-tasks", input, { signal })
    ).data;
    return parseUADeviationResponse(data, input.request_id);
  },
  observations: async (
    well_id: string,
    source_id: string,
    signal?: AbortSignal,
  ) =>
    (
      await apiClient.get<{ items: Observation[] }>(
        "/api/v1/telemetry/observations",
        { params: { well_id, ...(source_id ? {source_id} : {}) }, signal },
      )
    ).data,
  observe: async (
    input: ObservationInput,
    signal?: AbortSignal,
  ) =>
    (
      await apiClient.post<Observation>(
        "/api/v1/telemetry/observations",
        input,
        { signal },
      )
    ).data,
  withdrawObservation: async (observation_id: string) =>
    (
      await apiClient.post<Observation>(
        "/api/v1/telemetry/observations/" + encodeURIComponent(observation_id) + "/withdraw",
      )
    ).data,
  linkObservation: async (
    task: UATask,
    observation_id: string,
    request_id: string,
    signal?: AbortSignal,
  ) => {
    const data = (
      await apiClient.post(
        "/api/v1/ua/deviation-tasks/" +
          encodeURIComponent(task.task_id) +
          "/commands",
        {
          request_id,
          expected_revision: task.revision,
          action: "link_observation",
          observation_id,
        },
        { signal },
      )
    ).data;
    return parseUATask(data.task);
  },
  exportObservations: async (
    well_id: string,
    source_id: string,
    signal?: AbortSignal,
  ) =>
    (
      await apiClient.get("/api/v1/telemetry/observations/export", {
        params: { well_id, ...(source_id ? {source_id} : {}) },
        signal,
      })
    ).data,
};
