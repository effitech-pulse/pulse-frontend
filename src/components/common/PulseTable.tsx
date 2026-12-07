import {useEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties, FocusEvent, PointerEvent, ReactNode} from 'react';
import {Alert, Button, Checkbox, Empty, Input, Pagination, Popover, Select, Space, Table, Tag, Tooltip, theme} from 'antd';
import type {TableProps} from 'antd';
import type {ColumnType, ColumnsType} from 'antd/es/table';
import {applyTableQuery, parseTableNumberBound, cycleSort, resetFilters, resetSort, validateTableFilter} from '../../lib/tableQuery';
import type {FieldOption, FieldSchema, Scalar, TableFilter, TableQuery, TableSchema} from '../../lib/tableQuery';
import {ReloadOutlined, SortAscendingOutlined, FilterOutlined, CloseOutlined, LeftOutlined, RightOutlined} from '@ant-design/icons';
import {availableFieldOptions, mergeFieldOptions, optionKey, selectedFieldOptions} from '../../lib/tableOptions';
import {useAuth} from '../../auth/AuthProvider';
import {useTableExport} from '../../hooks/useTableExport';
import {CopyTableSelectionButton} from './CopyTableSelectionButton';
import {TableExportButton,TableExportFeedback} from './TableExportButton';
import type {TableExportColumn,TableExportSpec} from '../../lib/tableExport';
import {TableActionMenu} from './TableActionMenu';
import type {RowAction} from './TableActionMenu';
import './PulseTable.css';

export type PulseColumn<T> = Omit<ColumnType<T>, 'sorter' | 'filters' | 'sortOrder' | 'defaultSortOrder' | 'filterDropdown'> & {
  key: string; filterKey?: string | false; sortKey?: string | false; export?: TableExportColumn<T> | false;
  resizable?: false;
};
export type PulseLocalPagination = {page:number; pageSize:number; onPageChange:(page:number,pageSize:number)=>void; showSizeChanger?:boolean; hideOnSinglePage?:boolean};
type PulseCursorPagination = {
  kind?:'cursor'; canPrevious:boolean; onPrevious:()=>void; onNext:()=>void;
  currentPage?:number; disabled?:boolean; canNext?:boolean;
};
export type PulseNumberedServerPagination = {kind:'numbered';page:number;pageSize:number;total:number;onPageChange:(page:number,pageSize:number)=>void;disabled?:boolean};
export type PulseTablePresentationProps<T> = Pick<TableProps<T>, 'rowKey' | 'scroll' | 'size' | 'locale' | 'rowClassName' | 'onRow' | 'components' | 'sticky' | 'tableLayout'> & {
  columns:PulseColumn<T>[]; loading?:boolean; error?:ReactNode; emptyText?:ReactNode;
  headerActions?:ReactNode; serviceHeaderActions?:ReactNode; hideRefresh?:boolean; className?:string; ariaLabel?:string;
  rowActions?:(row:T)=>RowAction[]; rowActionLabel?:(row:T)=>string; exportSpec?:TableExportSpec<T>; exportDisabledReason?:string; selectionLink?:()=>string;
};
type PulseTableRefreshProps = {onRefresh?:()=>void; refreshing?:boolean; refreshDisabled?:boolean};
type PulseTableControlledQuery<T> = {schema:TableSchema<T>; query:TableQuery; onQueryChange:(query:TableQuery)=>void};
export type PulseTableProps<T> = PulseTablePresentationProps<T> & (
  | ({mode:'local'; rows:T[]; pagination:PulseLocalPagination|false} & PulseTableControlledQuery<T> & PulseTableRefreshProps)
  | ({mode:'server'; page:{items:T[];next_cursor:string|null}; pagination:PulseCursorPagination|PulseNumberedServerPagination; showCursorPage?:boolean} & PulseTableControlledQuery<T> & PulseTableRefreshProps)
  | {mode:'static';controls?:{filters:Record<string,ReactNode>;actions:ReactNode};rows:T[];rowKey:NonNullable<TableProps<T>['rowKey']>;pagination?:PulseLocalPagination|false;
      schema?:never;query?:never;onQueryChange?:never;onRefresh?:never;refreshing?:never;refreshDisabled?:never}
);

function SelectedValuesOverflow({options, omittedCount, onRemove}: {options: FieldOption[]; omittedCount: number; onRemove: (value: Scalar) => void}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const close = () => {setOpen(false); trigger.current?.focus();};
  useEffect(() => {
    if (!open || typeof document==='undefined') return;
    const frame = requestAnimationFrame(() => popup.current?.querySelector<HTMLButtonElement>('button')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);
  return <Popover trigger="click" open={open} onOpenChange={setOpen} content={<div ref={popup} className="pulse-table-options pulse-table-selected-options"
    onKeyDown={event => {if(event.key === 'Escape') {event.stopPropagation(); close();}}}>
    {options.map(option => <Button key={optionKey(option.value)} onClick={() => {onRemove(option.value);close();}}
      aria-label={`Удалить: ${option.label}`}>{option.label}<CloseOutlined /></Button>)}
  </div>}>
    <button ref={trigger} type="button" className="pulse-table-chip-overflow" aria-expanded={open}
      aria-label={`Выбрано ${options.length}. Просмотреть и удалить значения`}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault(); event.stopPropagation(); setOpen(previous => !previous);
        } else if (event.key === 'Escape') {event.stopPropagation(); close();}
      }}
      onMouseDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>+{omittedCount}</button>
  </Popover>;
}

function FilterField<T>({field, filter, rows, onChange}: {field: FieldSchema<T>; filter?: TableFilter;
  rows: T[]; onChange: (filter?: TableFilter) => void}) {
  const {token} = theme.useToken();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const nextController=useRef<AbortController>();
  useEffect(()=>()=>nextController.current?.abort(),[]);
  const [remote,setRemote]=useState<FieldOption[]>([]),[nextOption,setNextOption]=useState<string|null>(null),[optionError,setOptionError]=useState(false),[optionLoading,setOptionLoading]=useState(false);
  useEffect(()=>{
    nextController.current?.abort();
    if(!field.loadOptions||!open)return;
    const controller=new AbortController();const timer=setTimeout(()=>{setOptionLoading(true);setOptionError(false);
      field.loadOptions!(search,undefined,controller.signal).then(result=>{if(!controller.signal.aborted){setRemote(result.items);setNextOption(result.next_cursor);}}).catch(()=>{if(!controller.signal.aborted)setOptionError(true);}).finally(()=>{if(!controller.signal.aborted)setOptionLoading(false);});
    },200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[field.loadOptions,search,open]);

  const [text, setText] = useState(filter?.op === 'contains' ? filter.value : '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || typeof document==='undefined') return;
    const frame = requestAnimationFrame(() => popup.current?.querySelector<HTMLInputElement>('input')?.focus());
    const escape = (event: KeyboardEvent) => {if (event.key === 'Escape') {setOpen(false); trigger.current?.focus();}};
    document.addEventListener('keydown', escape);
    return () => {cancelAnimationFrame(frame); document.removeEventListener('keydown', escape);};
  }, [open]);
  const [invalid, setInvalid] = useState(false);
  const appliedText = filter?.op === 'contains' ? filter.value : '';
  const range = filter && (filter.op === 'range' || filter.op === 'overlap') ? filter : undefined;
  useEffect(() => {
    setText(appliedText); setInvalid(false);
    {
      const display = (value: string | number | undefined) => {
        if (value === undefined) return '';
        if (field.kind !== 'datetime' || field.timezone === 'unspecified') return String(value);
        const time = Date.parse(String(value));
        return Number.isFinite(time) ? new Date(time + 3 * 3600000).toISOString().slice(0, 23) : '';
      };
      setFrom(display(range?.from)); setTo(display(range?.to));
    }
  }, [appliedText, range?.from, range?.to, field.kind, field.timezone]);
  const multi = field.kind === 'enum' || field.kind === 'boolean';
  const selected = filter?.op === 'in' ? filter.values : [];
  const options = useMemo(() => field.loadOptions ? remote : field.options ?? (field.kind === 'boolean'
    ? [{label: 'Да', value: true}, {label: 'Нет', value: false}, {label: 'Неизвестно', value: null}]
    : Array.from(new Set(rows.map(row => field.read(row) ?? null))).map(value => ({label: value === null ? 'Неизвестно' : String(value), value}))), [field, rows, remote]);
  // Сохраняем подписи выбранных remote options после поиска/следующей страницы.
  const optionCache = useRef<FieldOption[]>([]);
  optionCache.current = mergeFieldOptions((optionCache.current ?? []).filter(option => selected.includes(option.value)), options);
  const loadMore = async () => {
    if (!field.loadOptions || (!nextOption && !optionError)) return;
    nextController.current?.abort();
    const controller = new AbortController(); nextController.current = controller;
    setOptionLoading(true); setOptionError(false);
    try { const result = await field.loadOptions(search, nextOption ?? undefined, controller.signal);
      if (!controller.signal.aborted) {setRemote(previous => nextOption ? [...previous, ...result.items] : result.items); setNextOption(result.next_cursor);}
    } catch {if (!controller.signal.aborted) setOptionError(true);}
    finally {if (!controller.signal.aborted) setOptionLoading(false);}
  };
  const close = () => {setOpen(false); trigger.current?.focus();};
  const clear = () => {onChange(); setFrom(''); setTo(''); setText(''); setInvalid(false);};
  if (field.kind === 'text' || field.kind === 'pulseId') {
    const nullOption=field.options?.find(option=>option.value===null);
    const summary=filter?.op==='in'&&filter.values.includes(null)?nullOption?.label??'Неизвестно':appliedText||'Все';
    const editor=<div ref={popup} className="pulse-table-popover" onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();close();}}}>
      <Input aria-label={`Фильтр: ${field.label}`} placeholder="Поиск" allowClear value={text} status={invalid?'error':undefined}
        onChange={event=>{const value=event.target.value;setText(value);const next:TableFilter={field:field.key,op:'contains',value};
          const valid=validateTableFilter(field,next);setInvalid(!valid);if(valid)onChange(value?next:undefined);}} />
      {nullOption?<Checkbox checked={filter?.op==='in'&&filter.values.includes(null)} onChange={event=>{setText('');setInvalid(false);onChange(event.target.checked?{field:field.key,op:'in',values:[null]}:undefined);}}>{nullOption.label}</Checkbox>:null}
      {invalid?<span role="alert" className="pulse-table-filter-error">Введите положительный ID int64</span>:null}
    </div>;
    if(!nullOption)return <div className="pulse-table-filter-field">{editor}</div>;
    return <div className="pulse-table-filter-field"><Popover trigger="click" open={open} onOpenChange={setOpen} content={editor} placement="bottomLeft">
      <button ref={trigger} type="button" className="pulse-table-filter-trigger" aria-label={`Фильтр: ${field.label}: ${summary}`} title={summary} aria-expanded={open}
        onKeyDown={event=>{if(open&&event.key==='Escape'){event.stopPropagation();close();}}}><span>{summary}</span><span aria-hidden="true">⌄</span></button>
    </Popover>{filter?<button type="button" className="pulse-table-filter-clear" aria-label={`Очистить: ${field.label}`} onClick={clear}>×</button>:null}</div>;
  }
  if (multi) {
    const chosen = selectedFieldOptions(optionCache.current, selected);
    const remaining = availableFieldOptions(options, selected);
    const all = mergeFieldOptions(remaining, chosen);
    const remove = (value: Scalar) => {
      const values = selected.filter(item => item !== value);
      onChange(values.length ? {field: field.key, op: 'in', values} : undefined);
    };
    return <Select className="pulse-table-multiselect" aria-label={`Фильтр: ${field.label}`} mode="multiple"
      showSearch allowClear placeholder="Все" value={selected.map(optionKey)} maxTagCount="responsive"
      notFoundContent={search ? 'Нет совпадений' : !field.loadOptions && options.length > 0 && remaining.length === 0 ? 'Все варианты выбраны' : 'Нет данных'}
      searchValue={search} onSearch={setSearch} onDropdownVisibleChange={setOpen}
      options={all.map(option => ({value: optionKey(option.value), label: option.label, hidden: selected.includes(option.value)})).filter(option => !option.hidden)}
      // labelRender для Select multiple задаётся через tagRender, cache хранит исходные labels.
      tagRender={({value, label, isMaxTag, closable, onClose: removeTag}) => isMaxTag ? <>{label}</> : <Tooltip title={chosen.find(option => optionKey(option.value) === value)?.label}>
        <Tag className="pulse-table-selected-chip" closable={closable} onClose={removeTag} onMouseDown={event => {event.preventDefault(); event.stopPropagation();}}>
          <span className="pulse-table-selected-chip-label">{chosen.find(option => optionKey(option.value) === value)?.label ?? String(value)}</span>
        </Tag></Tooltip>}
      maxTagPlaceholder={omitted => <SelectedValuesOverflow options={chosen} omittedCount={omitted.length} onRemove={remove} />}
      filterOption={field.loadOptions ? false : (input, option) => String(option?.label ?? '').toLocaleLowerCase('ru').includes(input.toLocaleLowerCase('ru'))}
      onChange={(keys: string[]) => {const values = keys.map(key => all.find(option => optionKey(option.value) === key)?.value).filter((value): value is Scalar => value !== undefined); onChange(values.length ? {field: field.key, op: 'in', values} : undefined);}}
      dropdownRender={menu => <>{menu}{optionError ? <div role="alert">Не удалось загрузить варианты</div> : null}{nextOption || optionError ? <Button loading={optionLoading} onMouseDown={event=>event.preventDefault()} onClick={() => void loadMore()}>{optionError ? 'Повторить' : 'Ещё варианты'}</Button> : null}</>}
      loading={optionLoading} />;
  }
  const localValue = (value: string | number | undefined) => {
    if (value === undefined) return '';
    if (field.kind !== 'datetime' || field.timezone === 'unspecified') return String(value);
    const time = Date.parse(String(value)); return Number.isFinite(time) ? new Date(time + 3 * 3600000).toISOString().slice(0, 23) : '';
  };
  const content = <div ref={popup} className="pulse-table-popover" style={{'--pulse-table-error': token.colorError} as CSSProperties} onKeyDown={event => {if (event.key === 'Escape') {event.stopPropagation(); close();}}}>
    <>
      <div className="pulse-table-range-label">{field.label}{field.unit ? `, ${field.unit}` : ''}</div>
      {field.kind === 'datetime' ? <div>{field.timezone === 'unspecified' ? 'Пояс не задан · время записи' : 'Часовой пояс: Москва (UTC+03:00)'}</div> : null}
      <Input aria-label={`${field.label}: от`} step={field.kind === 'datetime' ? '0.001' : undefined} type={field.kind === 'number' ? 'number' : field.kind === 'datetime' ? field.timezone === 'unspecified' ? 'text' : 'datetime-local' : 'date'} placeholder={field.timezone === 'unspecified' ? 'YYYY-MM-DDTHH:mm:ss.ffffff' : undefined} value={from} onChange={event => {setFrom(event.target.value); setInvalid(false);}} />
      <Input aria-label={`${field.label}: до`} step={field.kind === 'datetime' ? '0.001' : undefined} type={field.kind === 'number' ? 'number' : field.kind === 'datetime' ? field.timezone === 'unspecified' ? 'text' : 'datetime-local' : 'date'} placeholder={field.timezone === 'unspecified' ? 'YYYY-MM-DDTHH:mm:ss.ffffff' : undefined} value={to} onChange={event => {setTo(event.target.value); setInvalid(false);}} />
      {invalid ? <span role="alert" className="pulse-table-filter-error">Проверьте границы интервала</span> : null}
      <Space><Button onClick={clear}>Очистить</Button><Button type="primary" onClick={() => {
        const convert = (value: string, previous: string | number | undefined) => {
          if (!value) return undefined;
          if (previous !== undefined && localValue(previous) === value) return previous;
          return field.kind === 'number' ? parseTableNumberBound(value) : field.kind === 'datetime' ? `${value.length === 16 ? `${value}:00` : value}${field.timezone === 'unspecified' ? '' : '+03:00'}` : value;
        };
        let next:TableFilter;try{next={field: field.key, op: field.readEnd ? 'overlap' : 'range', from: convert(from, range?.from), to: convert(to, range?.to)};}catch{setInvalid(true);return;}
        if (!validateTableFilter(field, next)) {setInvalid(true); return;}
        onChange(from || to ? next : undefined); close();
      }}>Применить</Button></Space>
    </>
  </div>;
  return <div className="pulse-table-filter-field"><Popover trigger="click" fresh open={open} content={content} placement="bottomLeft"
    onOpenChange={setOpen}>
    <button ref={trigger} type="button" className="pulse-table-filter-trigger" aria-label={`Фильтр: ${field.label}`} aria-expanded={open}
      onKeyDown={event => {if (open && event.key === 'Escape') {event.stopPropagation(); close();}}}>
      <span>{range ? 'Интервал задан' : 'Интервал'}</span><span aria-hidden="true">⌄</span>
    </button>
  </Popover>{filter ? <button type="button" className="pulse-table-filter-clear" aria-label={`Очистить: ${field.label}`} onClick={clear}>×</button> : null}</div>;
}

function ColumnFilters<T>({fields,rows,query,onChange}:{fields:FieldSchema<T>[];rows:T[];query:TableQuery;onChange:(query:TableQuery)=>void}) {
  return fields.map(field=><FilterField key={field.key} field={field} rows={rows} filter={query.filters.find(filter=>filter.field===field.key)}
    onChange={next=>onChange({...query,filters:[...query.filters.filter(filter=>filter.field!==field.key),...(next?[next]:[])]})}/>);
}

const minimumColumnWidth = 144;
const maximumColumnWidth = 800;
const keyboardColumnStep = 16;
type ColumnWidths = Map<string, number>;

function readColumnWidths(handle: HTMLElement): ColumnWidths {
  const headings = handle.closest('tr')?.querySelectorAll<HTMLElement>(':scope > [data-pulse-column-key]');
  return new Map(Array.from(headings ?? [], heading => [heading.dataset.pulseColumnKey!, heading.getBoundingClientRect().width]));
}

function columnWidthRange(width: number) {
  return {min: Math.min(minimumColumnWidth, width), max: Math.max(maximumColumnWidth, width)};
}

function revealResizeHandle(handle: HTMLElement) {
  if (handle !== handle.ownerDocument.activeElement || handle.closest('.ant-table-cell-fix-left, .ant-table-cell-fix-right')) return;
  const port = handle.closest<HTMLElement>('.ant-table-header, .ant-table-content');
  if (!port) return;
  const rect = handle.getBoundingClientRect();
  const body = port.parentElement?.querySelector<HTMLElement>(':scope > .ant-table-body');
  let left = port.getBoundingClientRect().left;
  let right = left + (body ?? port).clientWidth;
  for (const cell of handle.closest('tr')?.cells ?? []) {
    if (cell.classList.contains('ant-table-cell-fix-left')) left = Math.max(left, cell.getBoundingClientRect().right);
    if (cell.classList.contains('ant-table-cell-fix-right')) right = Math.min(right, cell.getBoundingClientRect().left);
  }
  if (right <= left) return;
  const delta = rect.right > right ? rect.right - right : Math.min(0, rect.left - left);
  if (!delta) return;
  const scrollLeft = port.scrollLeft + delta;
  port.scrollLeft = scrollLeft;
  // In split tables the body owns the scroll event that synchronizes the header.
  if (body) body.scrollLeft = scrollLeft;
}

/** Сортирует полный локальный набор; серверную страницу никогда не переставляет. */
export function PulseTable<T extends object>(props: PulseTableProps<T>) {
  const {loading, columns} = props;
  const rows = props.mode === 'server' ? props.page.items : props.rows;
  const exportRows=props.exportSpec?.source.kind==='local'?props.exportSpec.source.rows:rows;
  const staticSchema=useMemo<TableSchema<T>>(()=>{
    const ordinal=new Map(exportRows.map((row,index)=>[row,String(index).padStart(16,'0')]));
    return {fields:[],defaultSort:[],rowId:row=>ordinal.get(row)??''};
  },[exportRows]);
  const schema=props.mode==='static'?staticSchema:props.schema;
  const query=props.mode==='static'?{version:1 as const,filters:[],sort:[]}:props.query;
  const onQueryChange=props.mode==='static'?()=>{}:props.onQueryChange;
  const {token} = theme.useToken();
  const auth=useAuth();
  const exportSpec=props.exportSpec?{...props.exportSpec,columns:columns.flatMap(column=>column.export?[column.export]:[])}:undefined;
  const exporter=useTableExport({spec:exportSpec,schema,query});
  const container = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [columnWidths, setColumnWidths] = useState<ColumnWidths>();
  const drag = useRef<{pointerId: number; key: string; startX: number; widths: ColumnWidths; previous: ColumnWidths | undefined}>();

  const updateColumnWidth = (widths: ColumnWidths, key: string, delta: number) => {
    const startWidth = widths.get(key);
    if (startWidth === undefined) return;
    const {min, max} = columnWidthRange(startWidth);
    const width = Math.min(max, Math.max(min, startWidth + delta));
    setColumnWidths(current => {
      if ((!current && width === startWidth) || current?.get(key) === width) return current;
      return new Map(widths).set(key, width);
    });
  };
  const cancelColumnDrag = (handle: HTMLElement) => {
    if (!drag.current) return;
    const {pointerId, previous} = drag.current;
    drag.current = undefined;
    setColumnWidths(previous);
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  };
  const finishColumnDrag = (event: PointerEvent<HTMLElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = undefined;
  };
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    setNarrow(element.getBoundingClientRect().width < 480);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(entries => {
      const entry = entries.find(item => item.target === element);
      if (entry) setNarrow(entry.contentRect.width < 480);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const revealFocusedFilter = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.closest('.pulse-table-filter-cell') || target.closest('.ant-table-cell-fix-left')) return;
    const port = target.closest<HTMLElement>('.ant-table-content, .ant-table-header, .ant-table-body');
    const sticky = port?.querySelector<HTMLElement>('th.pulse-table-actions-sticky');
    if (!port || !sticky || sticky.contains(target)) return;
    const viewport = port.getBoundingClientRect();
    const fixedLeft = Array.from(port.querySelectorAll<HTMLElement>('thead > tr:nth-child(2) > th.ant-table-cell-fix-left'));
    // Leave room for the 2px focus outline plus its 2px offset on both sides.
    const left = Math.max(viewport.left, sticky.getBoundingClientRect().right, ...fixedLeft.map(cell => cell.getBoundingClientRect().right)) + 4;
    const right = viewport.right - 4;
    if (right <= left) return;
    const rect = target.getBoundingClientRect();
    const delta = rect.width > right - left ? rect.left - left : rect.right > right ? rect.right - right : rect.left < left ? rect.left - left : 0;
    if (delta) port.scrollLeft += delta;
  };
  const filtered = useMemo(() => props.mode === 'local' ? applyTableQuery(props.rows, schema, query) : rows, [props.mode, rows, schema, query]);
  const change = onQueryChange;
  const actionButtons = <div className="pulse-table-filter-actions">
    {!props.hideRefresh?<Tooltip title="Обновить"><Button type="text" className="pulse-table-action" aria-label="Обновить" aria-busy={props.refreshing || undefined} disabled={!props.onRefresh || props.refreshDisabled === true || props.refreshing === true} onClick={props.onRefresh} icon={<ReloadOutlined spin={props.refreshing} aria-hidden="true" />} /></Tooltip>:null}
    <Tooltip title="Сбросить сортировку"><Button type="text" className="pulse-table-action" aria-label="Сбросить сортировку" disabled={!query.sort.length} onClick={() => change(resetSort(query))} icon={<span className="pulse-table-reset-icon" aria-hidden="true"><SortAscendingOutlined /><CloseOutlined className="pulse-table-reset-x" /></span>} /></Tooltip>
    <Tooltip title="Сбросить фильтры"><Button type="text" className="pulse-table-action" aria-label="Сбросить фильтры" disabled={!query.filters.length} onClick={() => change(resetFilters(query))} icon={<span className="pulse-table-reset-icon" aria-hidden="true"><FilterOutlined /><CloseOutlined className="pulse-table-reset-x" /></span>} /></Tooltip>
  </div>;
  const sourceColumns=columns;
  const exportButton=props.exportSpec?<TableExportButton controller={exporter} disabledReason={auth.privateBlocked?'Сеанс недоступен. Войдите повторно':props.exportDisabledReason??(loading||props.refreshing?'Дождитесь загрузки данных':props.error?'Не удалось загрузить данные. Повторите загрузку':!props.exportSpec.enabled?'Недостаточно прав для экспорта':!filtered.length?'Нет данных для экспорта':columns.some(column=>column.export===undefined)?'Не все колонки отчёта описаны для экспорта':undefined)} disabled={props.exportDisabledReason!==undefined||!props.exportSpec.enabled||auth.privateBlocked||loading||!!props.error||!filtered.length||columns.some(column=>column.export===undefined)}/>:null;
  const first:PulseColumn<T>={key:'pulse-table-first',title:props.serviceHeaderActions??(props.selectionLink?<div className="pulse-table-selection-actions">{exportButton}<CopyTableSelectionButton getLink={props.selectionLink}/></div>:exportButton),width:120,export:false,render:(_,row)=>props.rowActions?<TableActionMenu label={props.rowActionLabel?.(row)??`Действия со строкой ${schema.rowId(row)}`} actions={props.rowActions(row)}/>:null};
  const controls=props.mode==='static'?props.controls:undefined;
 const utility=!!controls||props.mode!=='static'||!!props.exportSpec||!!props.rowActions||!!props.selectionLink;
  const displayColumns:PulseColumn<T>[]=utility?[first,...sourceColumns]:sourceColumns;
  const flexibleIndex = displayColumns.reduce((last, column, index) => column.export && column.resizable !== false ? index : last, -1);
  const resized = props.mode !== 'static' && columnWidths;
  const resizedWidths = resized ? displayColumns.map(column => resized.get(column.key) ?? (typeof column.width === 'number' ? column.width : minimumColumnWidth)) : undefined;
  const resizedTableWidth = resizedWidths?.reduce((total, width) => total + width, 0);
  const currentColumnWidths = (handle: HTMLElement) => resizedWidths
    ? new Map(displayColumns.map((column, index) => [column.key, resizedWidths[index]]))
    : readColumnWidths(handle);
  const tableColumns: ColumnsType<T> = displayColumns.map((column,columnIndex) => {
    const {filterKey, sortKey, export:_export, resizable, ...original} = column;
    const flexible=columnIndex===flexibleIndex&&typeof column.width==='number';
    const width = resizedWidths?.[columnIndex] ?? (flexible ? undefined : column.width);
    const base = {...original, width, minWidth: resized ? undefined : flexible ? column.width as number : column.minWidth};
    const fixed = narrow && (column.fixed === 'left' || column.fixed === true) ? undefined : column.fixed;
    const isActions = utility && columnIndex === 0;
    const fieldKey = props.mode==='static'||sortKey===false?undefined:sortKey ?? (schema.fields.some(field => field.key === column.key) ? column.key : undefined);
    const index = query.sort.findIndex(sort => sort.field === fieldKey);
    const active = query.sort[index];
    const bound=filterKey===false?undefined:filterKey??column.key;
    const fields=props.mode==='static'?[]:schema.fields.filter(field=>field.key===bound);
    const sortLabel=typeof column.title==='string'?column.title:schema.fields.find(field=>field.key===fieldKey)?.label??fieldKey;
    if(props.mode==='static'&&!controls)return {...base,fixed};
    const description = active ? `${active.direction === 'asc' ? 'По возрастанию' : 'По убыванию'}, приоритет ${index + 1}` : 'Без сортировки';
    const hasTitle = typeof column.title === 'string' ? !!column.title.trim() : !!column.title;
    const canResize = props.mode !== 'static' && !isActions && resizable !== false && (hasTitle || fields.length > 0 || !!fieldKey || !!_export);
    const label = typeof column.title === 'string' && hasTitle ? column.title : fields[0]?.label || sortLabel || column.key;
    const title = fieldKey ? <button className="pulse-table-sort" type="button" aria-label={`${sortLabel}. ${description}`}
      onClick={() => change(cycleSort(query, fieldKey))}><span>{typeof column.title === 'function' ? column.title({}) : column.title}</span>
      {active ? <span className="pulse-table-sort-state"><span className="pulse-table-sort-arrow" aria-hidden="true">{active.direction === 'asc' ? '↑' : '↓'}</span><span aria-hidden="true">{index + 1}</span></span> : null}</button> : column.title;
    const ariaWidth = Math.round(typeof width === 'number' ? width : minimumColumnWidth);
    const ariaRange = columnWidthRange(ariaWidth);
    const resizeHandle = canResize ? <span
        className="pulse-table-resize-handle"
        role="separator" tabIndex={0} aria-orientation="vertical" aria-label={`Изменить ширину колонки «${label}»`}
        aria-valuemin={ariaRange.min} aria-valuemax={ariaRange.max} aria-valuenow={ariaWidth}
        onFocus={event => {
          const handle = event.currentTarget;
          const actual = handle.closest('th')?.getBoundingClientRect().width;
          if (actual === undefined) return;
          const width = Math.round(actual);
          const {min, max} = columnWidthRange(width);
          handle.setAttribute('aria-valuemin', String(min));
          handle.setAttribute('aria-valuemax', String(max));
          handle.setAttribute('aria-valuenow', String(width));
          if (!drag.current) revealResizeHandle(handle);
        }}
        onClick={event => event.stopPropagation()}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || drag.current) return;
          event.preventDefault();
          event.stopPropagation();
          const handle = event.currentTarget;
          const widths = currentColumnWidths(handle);
          drag.current = {pointerId: event.pointerId, key: column.key, startX: event.clientX, widths, previous: columnWidths};
          handle.focus({preventScroll: true});
          handle.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const current = drag.current;
          if (current?.pointerId !== event.pointerId || current.key !== column.key) return;
          updateColumnWidth(current.widths, column.key, event.clientX - current.startX);
        }}
        onPointerUp={finishColumnDrag}
        onPointerCancel={event => {if (drag.current?.pointerId === event.pointerId) cancelColumnDrag(event.currentTarget);}}
        onLostPointerCapture={event => {if (drag.current?.pointerId === event.pointerId) cancelColumnDrag(event.currentTarget);}}
        onKeyDown={event => {
          if (event.key === 'Escape' && drag.current?.key === column.key) {
            event.stopPropagation();
            cancelColumnDrag(event.currentTarget);
            return;
          }
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          event.stopPropagation();
          if (drag.current) return;
          const handle = event.currentTarget;
          updateColumnWidth(currentColumnWidths(handle), column.key, event.key === 'ArrowLeft' ? -keyboardColumnStep : keyboardColumnStep);
          // The split heading receives measured widths after the body updates.
          requestAnimationFrame(() => requestAnimationFrame(() => revealResizeHandle(handle)));
        }}
      /> : null;
    return {key: `heading-${column.key}`, width, fixed,
      title: !resizeHandle ? title : typeof title === 'function'
        ? titleProps => <>{title(titleProps)}{resizeHandle}</>
        : <>{title}{resizeHandle}</>,
      onHeaderCell: () => ({
        'aria-sort': index === 0 ? active?.direction === 'asc' ? 'ascending' : 'descending' : undefined,
        'data-pulse-column-key': props.mode !== 'static' ? column.key : undefined,
        className: canResize ? 'pulse-table-resizable-heading' : undefined,
      }),
      children: [{...base, fixed, onHeaderCell: isActions ? leaf => {
        const cell = column.onHeaderCell?.(leaf) ?? {};
        return {...cell, className: [cell.className, 'pulse-table-actions-sticky'].filter(Boolean).join(' ')};
      } : column.onHeaderCell, title: <div className="pulse-table-filter-cell" onClick={event => event.stopPropagation()}>
        {controls?(isActions?controls.actions:controls.filters[column.key]):isActions ? actionButtons : <ColumnFilters fields={fields} rows={rows} query={query} onChange={change} />}
      </div>}],
    };
  });
  const style = {'--pulse-table-border': token.colorBorder, '--pulse-table-surface': token.colorBgContainer,
    '--pulse-table-heading': token.colorFillAlter, '--pulse-table-canvas': token.colorBgLayout, '--pulse-table-selected': token.controlItemBgActive, '--pulse-table-text': token.colorText, '--pulse-table-muted': token.colorTextSecondary,
    '--pulse-table-accent': token.colorPrimary, '--pulse-table-error': token.colorError} as CSSProperties;
  const localPagination=props.mode==='server'?undefined:props.pagination||undefined;
  const safePage=localPagination?Math.max(1,Math.min(localPagination.page,Math.max(1,Math.ceil(filtered.length/localPagination.pageSize)))):1;
  const pagedRows=localPagination?filtered.slice((safePage-1)*localPagination.pageSize,safePage*localPagination.pageSize):filtered;
  let pagination: ReactNode;
  if (props.mode === 'server') {
    const pager = props.pagination;
    if (pager?.kind === 'numbered') {
      pagination = <div className="pulse-table-pagination"><Pagination current={pager.page} pageSize={pager.pageSize}
        total={pager.total} onChange={pager.onPageChange} showSizeChanger disabled={loading || pager.disabled}/></div>;
    } else if (props.showCursorPage && pager) {
      const canNext = Boolean(props.page.next_cursor) && pager.canNext !== false;
      if (props.page.items.length || pager.canPrevious || canNext || loading) {
        const disabled = Boolean(loading || pager.disabled || auth.privateBlocked);
        const previousDisabled = disabled || !pager.canPrevious;
        const nextDisabled = disabled || !canNext;
        pagination = <nav className="pulse-table-pagination pulse-table-cursor-pagination" aria-label="Страницы таблицы" aria-busy={loading}>
          <Button type="text" icon={<LeftOutlined/>} aria-label="Предыдущая страница" title="Предыдущая страница" aria-disabled={previousDisabled} tabIndex={previousDisabled ? -1 : 0} onClick={previousDisabled ? undefined : pager.onPrevious}/>
          <span className="pulse-table-current-page" aria-current="page" role="status"><span className="pulse-table-sr-only">Страница </span>{pager.currentPage}</span>
          <Button type="text" icon={<RightOutlined/>} aria-label="Следующая страница" title="Следующая страница" aria-disabled={nextDisabled} tabIndex={nextDisabled ? -1 : 0} onClick={nextDisabled ? undefined : pager.onNext}/>
        </nav>;
      }
    } else {
      pagination = <div className="pulse-table-pagination"><Space>
        <Button disabled={!pager.canPrevious || loading} onClick={pager.onPrevious}>Назад</Button>
        <Button disabled={!props.page.next_cursor || loading} onClick={pager.onNext}>Далее</Button>
      </Space></div>;
    }
  } else if (localPagination) {
    pagination = <div className="pulse-table-pagination"><Pagination current={safePage} pageSize={localPagination.pageSize}
      total={filtered.length} onChange={localPagination.onPageChange} showSizeChanger={localPagination.showSizeChanger ?? true}
      hideOnSinglePage={localPagination.hideOnSinglePage} disabled={localPagination.hideOnSinglePage && (loading || auth.privateBlocked)}/></div>;
  }
  return <div ref={container} className={['pulse-table',resized && 'pulse-table-resized',props.className].filter(Boolean).join(' ')} style={style} onFocusCapture={revealFocusedFilter}>
    {props.headerActions ? <div className="pulse-table-actions">{props.headerActions}</div> : null}
    <span className="pulse-table-sr-only" role="status">{query.sort.length ? query.sort.map((sort, index) => `${schema.fields.find(field => field.key === sort.field)?.label ?? sort.field}: ${sort.direction === 'asc' ? 'по возрастанию' : 'по убыванию'}, приоритет ${index + 1}`).join('; ') : 'Исходный порядок'}</span>
    {props.exportSpec&&columns.some(column=>column.export===undefined)?<Alert type="error" message="Не все колонки отчёта описаны для экспорта"/>:null}
    <TableExportFeedback controller={exporter}/>
    {props.error ? <Alert type="error" showIcon message={props.error} /> : null}
    <Table<T> aria-label={props.ariaLabel} sticky={props.sticky} tableLayout={resized ? 'fixed' : props.tableLayout} columns={tableColumns} dataSource={pagedRows} rowKey={props.rowKey ?? schema.rowId} pagination={false} loading={loading}
      scroll={resizedTableWidth !== undefined ? {...props.scroll, x: resizedTableWidth} : props.scroll ?? {x: 'max-content'}} size={props.size ?? 'small'} rowClassName={props.rowClassName} onRow={props.onRow} components={props.components}
      locale={{...props.locale, emptyText: props.emptyText ?? (!query.filters.length&&props.locale?.emptyText ? props.locale.emptyText : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={query.filters.length ? 'Нет совпадений' : 'Нет данных'} />)}} />
    {pagination}
  </div>;
}
export default PulseTable;
