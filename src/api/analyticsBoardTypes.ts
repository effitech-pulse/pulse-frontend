/** Public ANA-01 wire contract. IDs, revisions and signed tokens never become numbers. */
export type ID = string;
export type DatasetID = 'wells' | 'incidents' | 'manual_checks' | 'cohort_outcomes' | 'telemetry';
export type Namespace = 'account' | 'legacy_workspace';
export type Scalar = string | number | boolean | null;
export interface Target { kind: 'field' | 'metric'; id: string }
export type TimeRange = {kind:'absolute'; from:string; to:string} | {kind:'relative_days'|'latest_available_days'; days:number};
export type FilterOp = 'eq'|'in'|'gt'|'gte'|'lt'|'lte'|'between'|'prefix'|'is_null'|'is_not_null'|'range';
export interface Filter {op:FilterOp; values?:Scalar[]; range?:TimeRange}
export interface Predicate {target:Target; filter:Filter}
export interface Sort {target:Target; direction:'asc'|'desc'}
export type Aggregation = 'count_rows'|'count'|'count_distinct'|'sum'|'avg'|'min'|'max';
export interface Metric {id:string; op:Aggregation; field_id?:string}
export type Bucket = 'hour'|'day'|'week'|'month';
export interface QueryDefinition {dataset_id:DatasetID; read_profile?:string; mode:'rows'|'aggregate'|'histogram'; columns:string[]; group_by:{field_id:string; bucket?:Bucket}[]; metrics:Metric[]; where:Predicate[]; having:Predicate[]; histogram?:{field_id:string; bin_count:number}}
export interface Interaction {target:Target; can_filter:boolean; can_sort:boolean; default_filter?:Filter|null}
export interface WidgetDefinition {id:ID; title:string; kind:'line'|'category_bar'|'histogram'|'table'|'kpi'; query:QueryDefinition; interactions:Interaction[]; default_sort:Sort[]}
export type RunRef = {kind:'latest'} | {kind:'selected'; run_id:ID};
export interface GridItem {widget_id:ID; x:number; y:number; w:number; h:number}
export interface DashboardDefinition {schema_version:1; title:string; description:string; timezone:string; cohort_run:RunRef; widgets:WidgetDefinition[]; layouts:{lg:GridItem[]; md:GridItem[]; sm:GridItem[]}}
/** An editor may start empty; server DashboardDefinition validation still requires 1–20 widgets. */
export type NewAnalyticsDashboard = DashboardDefinition;
export interface Runtime {filters:{target:Target; filter:Filter|null}[]; sorts?:Sort[]}
export interface Page {size:number; cursor?:string}
export interface ExecutionContext {token:string; evaluated_at:string; expires_at:string; cohort_run_id:ID|null; cohort_as_of:string|null; definition_revision:ID; scope_revision:string}
export interface Board {id:ID; revision:ID; namespace:Namespace; definition:DashboardDefinition; created_at:string; updated_at:string}
export interface BoardResponse {board:Board; execution_context:ExecutionContext}
export interface BoardSummary {id:ID; title:string; updated_at:string; revision:ID; widget_count:number}
export interface BoardList {items:BoardSummary[]; next_cursor:string|null}
export interface MutationReceipt {board_id:ID; revision:ID; created_at:string; updated_at:string; deleted:boolean}
export interface CreateRequest {request_id:string; definition:DashboardDefinition}
export interface UpdateRequest extends CreateRequest {expected_revision:ID}
export interface DeleteRequest {request_id:string; expected_revision:ID}
export interface PreviewRequest {widget:WidgetDefinition; timezone:string; cohort_run:RunRef}
export interface SavedQueryRequest {definition_revision:ID; context_token:string; runtime:Runtime; page:Page}
export interface ResultColumn {id:string; label:string; type:string; unit:string; nullable:boolean; semantic_role:string; wire_encoding:'json_scalar'|'decimal_string'}
export interface QualityCounts {channel:string; valid_count:number; null_count:number; absent_count:number; marker_count:number}
export interface QueryMeta {generated_at:string; dataset_id:DatasetID; read_profile:string; catalog_revision:string; definition_revision:ID|null; scope_revision:string; source_version:string; input_resolution:string; aggregation_basis:string; lineage:string; input_count:number; valid_count:number; null_count:number; absent_count:number; marker_count:number; completeness:string; warnings:string[]; cohort_run_id:ID|null; cohort_as_of:string|null; metadata_temporal_semantics:string; channels:QualityCounts[]}
export interface QueryResult {columns:ResultColumn[]; rows:Scalar[][]; next_cursor:string|null; meta:QueryMeta}
export interface FieldDescriptor {id:string; label:string; type:string; unit:string; nullable:boolean; role:string; allowed_aggregations:Aggregation[]; filter_ops:FilterOp[]; groupable:boolean; sortable:boolean; time_semantics:string; is_set:boolean; buckets?:Bucket[]}
export interface ReadProfile {id:string; label:string; input_resolution:string; aggregation_basis:string; lineage:string; availability:string}
export interface DatasetDescriptor {id:DatasetID; label:string; grain:string[]; availability:string; reason:string; fields:FieldDescriptor[]; read_profiles:ReadProfile[]; mandatory_constraints:{max_days:number; single_well:boolean; min_channels:number; max_channels:number; time_field:string}}
export interface AnalyticsLimits {boards:number; widgets:number; title:number; description:number; definition_bytes:number; columns:number; dimensions:number; metrics:number; predicates:number; in_values:number; sorts:number; candidate_rows:number; input_bytes:number; archive_bytes:number; output_bytes:number; page_default:number; page_max:number; board_page_default:number; board_page_max:number; line_points:number; groups:number; categories:number; histogram_min:number; histogram_max:number; histogram_default:number; query_timeout:number; pg_timeout:number; archive_timeout:number; lock_timeout:number; actor_concurrency:number; process_concurrency:number; retry_after:number; preview_debounce_ms:number}
export interface Capabilities {enabled:boolean; namespace:Namespace; scope_revision:string; can_create:boolean; can_read:boolean; can_edit:boolean; can_delete:boolean; can_preview:boolean; can_query:boolean; disabled_reasons:string[]; datasets:DatasetDescriptor[]; limits:AnalyticsLimits}
export interface Catalog {catalog_revision:string; datasets:DatasetDescriptor[]; limits:AnalyticsLimits}
/** Values resolution excludes search/cursor; cohort options cannot carry field selectors. */
type OptionPage = {limit?:number} & ({values:ID[]; search?:never; cursor?:never} | {values?:never; search?:string; cursor?:string});
export type OptionRequest = ({kind:'field'; dataset_id:DatasetID; field_id:'well.id'|'well.ngdu_id'|'well.department_id'} & OptionPage) | ({kind:'cohort_run'; limit?:number; search?:never} & ({values:ID[]; cursor?:never} | {values?:never; cursor?:string}));
export interface Option {value:ID; label:string}
export interface RunOption extends Option {as_of:string}
export type OptionResponse = {next_cursor:string|null; scope_revision:string; catalog_revision:string} & ({kind:'field'; items:Option[]} | {kind:'cohort_run'; items:RunOption[]});
export interface AnalyticsScope {epoch:number; namespace:Namespace; scope_revision:string; catalog_revision:string}
export interface AnalyticsProblem {code:string; message:string; revision?:ID; violations?:{field:string; code:string; message?:string}[]}
