import {sourceFieldLabel} from '../../lib/sourceFields';
import {SourceFieldCell} from './SourceFieldCell';
import { Button, Tooltip } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { PulseTable } from '../common/PulseTable';
import type { PulseColumn } from '../common/PulseTable';
import { CopyTableSelectionButton } from '../common/CopyTableSelectionButton';
import type { OperatingReport, ReportRow } from '../../api/operatingReports';
import type { TableQuery, TableSchema } from '../../lib/tableQuery';
import { displayDecimal, operatingPaginationTotal, operatingStateLabels, operatingStates } from '../../lib/operatingReports';
interface Props {
    report: OperatingReport|null;
    mode?:'current'|'period';
    orgIDControls?:boolean;
    fresh?:boolean;
    query: TableQuery;
    onQueryChange: (query: TableQuery) => void;
    onOpen: (row: ReportRow) => void;
    onExport: () => void;
    canExport: boolean;
    pending: boolean;
    page?:number;
    pageSize?:number;
    onPageChange?:(page:number,pageSize:number)=>void;
    onRefresh?:()=>void;
    refreshDisabled?:boolean;
    selectionLink: () => string;
}
export function OperatingReportTable(props: Props) {
    const { report } = props, fresh=report!==null&&props.fresh!==false, period = (report?.normalized_query.mode??props.mode??'current') === 'period';
    const orgUsesID=(field:string)=>{
        const filter=props.query.filters.find(filter=>filter.field===field);
        return filter?.op==='contains'||filter?.op!=='in'&&props.orgIDControls===true;
    };
    const ngduUsesID=orgUsesID('ngdu_id'),departmentUsesID=orgUsesID('department_id');
    const schema: TableSchema<ReportRow> = { rowId: r => r.well_id, defaultSort: [], fields: [
            { key: 'well_id', label: 'ID Pulse', kind: 'pulseId', read: r => r.well_id },
            { key: 'well_number', label: '№ скважины', kind: 'text', read: r => r.well_number },
            { key: 'ngdu_id', label: ngduUsesID?'НГДУ · ID':'НГДУ', kind: ngduUsesID?'pulseId':'enum', read: r => r.ngdu?.id, options: (report?.groups??[]).flatMap(g => g.ngdu ? [{ value: g.ngdu.id, label: g.ngdu.name }] : []) },
            { key: 'department_id', label: departmentUsesID?'ЦДНГ · ID':'ЦДНГ', kind: departmentUsesID?'pulseId':'enum', read: r => r.department?.id, options: Array.from(new Map((report?.groups??[]).flatMap(g => g.departments.flatMap(d => d.department ? [[d.department.id, { value: d.department.id, label: d.department.name }] as const] : []))).values()) },
            {key:'archived',label:'Архив',kind:'boolean',read:r=>r.archived_at!=null,options:[{value:true,label:'Да'},{value:false,label:'Нет'}]},
            { key: 'ngdu_name', label: 'НГДУ', kind: 'text', read: r => r.ngdu?.name },
            { key: 'department_name', label: 'ЦДНГ', kind: 'text', read: r => r.department?.name },
            { key: 'state', label: 'Состояние', kind: 'enum', read: r => r.state, options: operatingStates.map(value => ({ value, label: operatingStateLabels[value] })) }
        ] };
    const columns: PulseColumn<ReportRow>[] = [
        { key: 'well_id', title: 'ID Pulse', width: 170, render: (_, r) => <span>{r.well_id}</span> },
        { key: 'well_number', title: '№ скважины', width: 150, render: (_, r) => r.well_number ?? '—' },
        { key: 'ngdu_name', title: 'НГДУ', filterKey: 'ngdu_id', width: 160, render: (_, r) => r.ngdu?.name ?? 'Не указано' },
        { key: 'department_name', title: 'ЦДНГ', filterKey: 'department_id', width: 150, render: (_, r) => r.department?.name ?? 'Не указано' },
        {key:'archived',title:'Архив',width:120,sortKey:false,render:(_,r)=>r.archived_at!=null?'Да':'Нет'},
        ...(period ? operatingStates.map(state => ({ key: `hours-${state}`, title: `${operatingStateLabels[state]}, ч / %`, width: 150, filterKey: false as const, sortKey: false as const, render: (_: unknown, r: ReportRow) => `${displayDecimal(r.period?.hours[state])} / ${displayDecimal(r.period?.percent[state])}` })) : []),
        ...(period ? [{ key: 'coverage', title: 'Покрытие, %', width: 130, filterKey: false as const, sortKey: false as const, render: (_: unknown, r: ReportRow) => displayDecimal(r.period?.coverage_percent) }] : []),
        { key: 'state', title: period ? 'Перед концом' : 'Состояние', width: 170, render: (_, r) => operatingStateLabels[r.state] },
        ...(!period ? [{ key: 'basis', title: 'Основание', width: 180, filterKey: false as const, sortKey: false as const, render: (_: unknown, r: ReportRow) => r.state_basis.kind === 'gap' ? 'Нет записи' : r.state_basis.effective_to === null ? 'Ручное · продолжается' : 'Ручное подтверждение' },
            { key: 'confirmed', title: 'Подтверждено · UTC', width: 224, filterKey: false as const, sortKey: false as const, render: (_: unknown, r: ReportRow) => r.state_basis.last_confirmed_at ?? '—' }] : [])
    ];
    for(const field of (fresh?report?.source_columns??[]:[]))columns.push({key:'source:'+field.field_id,title:sourceFieldLabel(field),width:240,filterKey:false,sortKey:false,render:(_,row)=><SourceFieldCell field={field} cell={row.source_values?.[field.field_id]}/>});
    const total=report?operatingPaginationTotal(report.totals.well_count):0;
    if(total===null)return <p role="alert">Количество скважин вне поддерживаемого диапазона</p>;
    if (report&&report.schema_version !== 'operating-report-v1')
        return <p role="alert">Версия отчёта не поддерживается</p>;
    return <section className="operating-panel operating-table-panel"><PulseTable<ReportRow> mode="server" onRefresh={props.onRefresh} refreshing={props.pending} refreshDisabled={props.refreshDisabled} ariaLabel="Эксплуатация скважин" schema={schema} query={props.query} onQueryChange={props.onQueryChange} columns={columns} page={{ items: fresh?report!.items:[], next_cursor: fresh?report!.next_cursor:null }} loading={props.pending && fresh} emptyText={fresh?undefined:''} rowKey="well_id" scroll={{ x: (period ? 1800 : 1424)+(report?.source_columns?.length??0)*240 }} serviceHeaderActions={<div className="pulse-table-selection-actions"><Tooltip title="Экспорт всего отчёта в Excel"><Button type="text" aria-label="Экспорт всего отчёта в Excel" icon={<DownloadOutlined />} disabled={!props.canExport || props.pending || !fresh} onClick={props.onExport}/></Tooltip><CopyTableSelectionButton getLink={props.selectionLink} disabled={props.pending}/></div>} rowActions={row => [{ key: 'open', label: 'Открыть интервалы', onClick: () => props.onOpen(row) }]} rowActionLabel={row => `Действия со скважиной ${row.well_id}`} pagination={{kind:'numbered',page:props.page??1,pageSize:props.pageSize??50,total,onPageChange:props.onPageChange??(()=>{}),disabled:props.pending||!fresh}}/>

 </section>;
}
