import {OPERATING_SELECTION_MAX_CHARS} from './operatingSelectionLimits.ts';
import type { OperatingReport, OperatingSelection, OperatingState } from '../api/operatingReports.ts';
import type { TableQuery } from './tableQuery.ts';
export const operatingStates: OperatingState[] = ['operating', 'repair', 'idle', 'unknown'];
export const operatingStateLabels: Record<OperatingState, string> = { operating: 'Работает', repair: 'Ремонт', idle: 'Простой', unknown: 'Неизвестно' };
export const displayDecimal = (value: string | null | undefined) => value == null ? '—' : value.replace('.', ',');
export const emptyOperatingSelection = (): OperatingSelection => ({ well_ids: [], ngdu_ids: [], department_ids: [], search: '', include_archived: false });
/** Calendar validation and exact epoch microseconds; fractional digits never enter Date. */
export function operatingTimeKey(value: string): bigint {
    const m = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.(\d{1,6}))?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
    if (!m)
        throw new Error('Укажите точное время RFC3339 с часовым поясом (до 6 знаков)');
    const year = +m[1], month = +m[2], day = +m[3], leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1])
        throw new Error('Проверьте дату');
    const seconds = Date.parse(`${value.slice(0, 19)}${m[8]}`);
    if (!Number.isFinite(seconds))
        throw new Error('Проверьте дату');
    return BigInt(seconds) * 1000n + BigInt((m[7] ?? '').padEnd(6, '0'));
}
export function validateOperatingRange(from: string, to: string) { if (!from && !to)
    return; if (!from || !to)
    throw new Error('Укажите обе границы периода'); const duration = operatingTimeKey(to) - operatingTimeKey(from); if (duration <= 0n || duration > 31622400000000n)
    throw new Error('Период: от 1 микросекунды до 366 суток'); }
export function reportExport(report: Pick<OperatingReport, 'normalized_query' | 'view_id'>) { return { ...report.normalized_query, expected_view_id: report.view_id }; }
export function reportContinuation(report: Pick<OperatingReport, 'normalized_query' | 'view_id'>, cursor: string, page_size = 50) { return { ...reportExport(report), cursor, page_size }; }
/** UI-only selection columns cannot leak unsupported TableQuery filters to the API. */
export function splitOperatingTableQuery(input: TableQuery) {
    const selection = emptyOperatingSelection();
    for (const filter of input.filters) {
        if (filter.field === 'well_id' && filter.op === 'contains' && filter.value)
            selection.well_ids = [filter.value];
        if (filter.field === 'well_number' && filter.op === 'contains')
            selection.search = filter.value;
        if(filter.field==='ngdu_id'&&filter.op==='contains'&&filter.value)selection.ngdu_ids=[filter.value];
        if(filter.field==='department_id'&&filter.op==='contains'&&filter.value)selection.department_ids=[filter.value];
        if (filter.field === 'ngdu_id' && filter.op === 'in')
            selection.ngdu_ids = filter.values.filter((v): v is string => typeof v === 'string');
        if (filter.field === 'department_id' && filter.op === 'in')
            selection.department_ids = filter.values.filter((v): v is string => typeof v === 'string');
    }
    const ids = input.sort.find(s => s.field === 'well_id');
    const nonID=input.sort.filter(s=>s.field!=='well_id');
    if(nonID.length>2)throw new Error('Не более двух полей сортировки: сначала отключите одну из текущих сортировок.');
    const sort = [...nonID, ids ?? { field: 'well_id', direction: 'asc' as const }];
    return { selection, query: { version: 1 as const, filters: input.filters.filter(f => f.field === 'state'||f.field==='archived'), sort } };
}
/** Empty range means current; partial/invalid controls cannot silently select another report. */
export function operatingFilterQuery(from:string,to:string,table:TableQuery):import('../api/operatingReports.ts').OperatingQuery {
    validateOperatingRange(from,to);
    const split=splitOperatingTableQuery(table);
    return {mode:from&&to?'period':'current',timezone:'Europe/Moscow',...(from&&to?{from,to}:{}),selection:{...split.selection,include_archived:true},query:split.query};
}
export function operatingProblem(error: unknown) { const e = error as {
    response?: {
        status?: number;
        data?: {
            code?: string;
            detail?: {
                issues?: {
                    path: string;
                    message: string;
                }[];
            };
        };
    };
}; return { status: e?.response?.status, code: e?.response?.data?.code, issues: e?.response?.data?.detail?.issues ?? [] }; }
export function operatingErrorText(error: unknown) { const { status, code } = operatingProblem(error); if ([401, 403, 404].includes(status ?? 0))
    return 'Эксплуатация недоступна. Проверьте сеанс и права доступа.'; if(code==='source_field_not_allowed')return 'Настройки полей изменились или операция недоступна. Обновите словарь и проверьте условия.'; if (code === 'report_changed' || code === 'source_changed')
    return 'Данные отчёта изменились. Обновите отчёт.'; if (code === 'cursor_restart_required')
    return 'Страница устарела. Повторите запрос.'; if (code === 'report_too_large')
    return 'Сузьте период или выборку: превышен лимит отчёта.'; if (status === 409)
    return 'Конфликт: черновик сохранён. Перечитайте интервалы и сравните изменения.'; if (status === 422)
    return 'Проверьте поля и точные границы интервала.'; return 'Эксплуатация временно недоступна. Повторите запрос.'; }
/** Display-only integer formatting; these values never replace a server metric or wire timestamp. */
export function operatingSummaryMetrics(summary: import('../api/operatingReports.ts').ReportSummary) {
    const fixed = (hundredths: bigint) => `${hundredths / 100n}.${String(hundredths % 100n).padStart(2, '0')}`;
    if (summary.period)
        return { coverage: summary.period.coverage_percent, percent: summary.period.percent, hours: fixed((BigInt(summary.period.denominator_us) * 100n + 1800000000n) / 3600000000n) };
    const n = BigInt(summary.well_count), percent = {} as Record<OperatingState, string | null>;
    for (const s of operatingStates)
        percent[s] = n ? fixed((BigInt(summary.state_counts[s]) * 10000n + n / 2n) / n) : null;
    return { percent, coverage: n ? fixed(((n - BigInt(summary.state_counts.unknown)) * 10000n + n / 2n) / n) : null, hours: null };
}
export const defaultOperatingTableQuery=():TableQuery=>({version:1,filters:[{field:'archived',op:'in',values:[false]}],sort:[{field:'ngdu_name',direction:'asc'},{field:'department_name',direction:'asc'},{field:'well_id',direction:'asc'}]});
/** Shared links are untrusted controls, never a capability or a stored report. */
export function readOperatingSelection(search:string):{mode:'current'|'period';from:string;to:string;archive:boolean;pageSize:number;table:TableQuery}{
 const fallback={mode:'current' as const,from:'',to:'',archive:false,pageSize:50,table:defaultOperatingTableQuery()};
 try{
  const raw=new URLSearchParams(search).get('selection');if(!raw||raw.length>OPERATING_SELECTION_MAX_CHARS)return fallback;
  const value=JSON.parse(raw);if(!value||typeof value!=='object')return fallback;
  const table:TableQuery={version:1,filters:[],sort:[]};
  if(value.table?.version===1&&Array.isArray(value.table.filters)&&Array.isArray(value.table.sort)){
   for(const f of value.table.filters.slice(0,6)){
    if(!f||typeof f!=='object')continue;
    if(f.op==='contains'&&['well_id','ngdu_id','department_id'].includes(f.field)&&typeof f.value==='string'&&/^[1-9]\d*$/.test(f.value)&&BigInt(f.value)<=9223372036854775807n)table.filters.push({field:f.field,op:'contains',value:f.value});
    if(f.op==='contains'&&f.field==='well_number'&&typeof f.value==='string'&&Array.from(f.value).length<=200)table.filters.push({field:f.field,op:'contains',value:f.value});
    if(f.op==='in'&&f.field==='archived'&&Array.isArray(f.values)){const values=[...new Set<boolean>(f.values.filter((v:unknown):v is boolean=>typeof v==='boolean'))];if(values.length)table.filters.push({field:'archived',op:'in',values});}
    if(f.op==='in'&&['ngdu_id','department_id','state'].includes(f.field)&&Array.isArray(f.values)&&f.values.length<=10000){
     const values=[...new Set<string>(f.values.filter((v:unknown):v is string=>typeof v==='string'&&(f.field==='state'?operatingStates.includes(v as OperatingState):/^[1-9]\d*$/.test(v)&&BigInt(v)<=9223372036854775807n)))];
     if(values.length)table.filters.push({field:f.field,op:'in',values});
    }
   }
   for(const s of value.table.sort.slice(0,3))if(s&&['well_id','well_number','ngdu_name','department_name','state'].includes(s.field)&&['asc','desc'].includes(s.direction)&&!table.sort.some(x=>x.field===s.field))table.sort.push({field:s.field,direction:s.direction});
  }
  if(table.sort.filter(s=>s.field!=='well_id').length>2)table.sort=defaultOperatingTableQuery().sort;
  if(!table.filters.some(f=>f.field==='archived')&&value.archive!==true)table.filters.push({field:'archived',op:'in',values:[false]});
  return {pageSize:[10,20,50,100].includes(value.pageSize)?value.pageSize:50,mode:value.mode==='period'?'period':'current',from:typeof value.from==='string'&&value.from.length<64?value.from:'',to:typeof value.to==='string'&&value.to.length<64?value.to:'',archive:value.archive===true,table};
 }catch{return fallback;}
}

/** Only the Ant pager receives this bounded display projection; the server count stays a string. */
export function operatingPaginationTotal(value:string):number|null {
    if(!/^\d+$/.test(value))return null;
    const count=BigInt(value);
    return count<=10000n?Number(count):null;
}
