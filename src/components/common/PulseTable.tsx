import {useEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties, FocusEvent, ReactNode} from 'react';
import {Alert, Button, Checkbox, Empty, Input, Pagination, Popover, Select, Space, Table, Tag, Tooltip, theme} from 'antd';
import type {TableProps} from 'antd';
import type {ColumnType, ColumnsType} from 'antd/es/table';
import {applyTableQuery, parseTableNumberBound, cycleSort, resetFilters, resetSort, validateTableFilter} from '../../lib/tableQuery';
import type {FieldOption, FieldSchema, Scalar, TableFilter, TableQuery, TableSchema} from '../../lib/tableQuery';
import {ReloadOutlined, SortAscendingOutlined, FilterOutlined, CloseOutlined} from '@ant-design/icons';
import {availableFieldOptions, mergeFieldOptions, optionKey, selectedFieldOptions} from '../../lib/tableOptions';
import {useAuth} from '../../auth/AuthProvider';
import {useTableExport} from '../../hooks/useTableExport';
import {TableExportButton,TableExportFeedback} from './TableExportButton';
import type {TableExportColumn,TableExportSpec} from '../../lib/tableExport';
import {TableActionMenu} from './TableActionMenu';
import type {RowAction} from './TableActionMenu';
import './PulseTable.css';

export type PulseColumn<T> = Omit<ColumnType<T>, 'sorter' | 'filters' | 'sortOrder' | 'defaultSortOrder' | 'filterDropdown'> & {
  key: string; filterKeys?: string[]; sortKey?: string; export?: TableExportColumn<T> | false;
};
type CommonProps<T> = Pick<TableProps<T>, 'rowKey' | 'scroll' | 'size' | 'locale' | 'rowClassName' | 'onRow' | 'components'> & {
  schema: TableSchema<T>; columns: PulseColumn<T>[]; query: TableQuery;
  /** Владелец обновляет query и сбрасывает страницу одним действием. */
  onQueryChange: (query: TableQuery) => void; loading?: boolean; error?: ReactNode;
  actionsPosition?: 'start' | 'end';
  rowActions?:(row:T)=>RowAction[]; rowActionLabel?:(row:T)=>string; exportSpec?:TableExportSpec<T>;
  headerActions?: ReactNode; emptyText?: ReactNode; variant?: 'alerts';
  onRefresh?:()=>void; refreshing?:boolean; refreshDisabled?:boolean;
};
export type PulseTableProps<T> = CommonProps<T> & ({mode: 'local'; rows: T[];
  pagination: {page: number; pageSize: number; onPageChange: (page: number, pageSize: number) => void}}
  | {mode: 'server'; page: {items: T[]; next_cursor: string | null};
    pagination: {canPrevious: boolean; onPrevious: () => void; onNext: () => void}});

function SelectedValuesOverflow({options, omittedCount, onRemove}: {options: FieldOption[]; omittedCount: number; onRemove: (value: Scalar) => void}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const close = () => {setOpen(false); trigger.current?.focus();};
  useEffect(() => {
    if (!open) return;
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

function FilterField<T>({field, filter, rows, onChange, inline = false, onClose, variant}: {field: FieldSchema<T>; filter?: TableFilter;
  rows: T[]; onChange: (filter?: TableFilter) => void; inline?: boolean; onClose?:()=>void; variant?: 'alerts'}) {
  const {token} = theme.useToken();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const nextController=useRef<AbortController>();
  useEffect(()=>()=>nextController.current?.abort(),[]);
  const [remote,setRemote]=useState<FieldOption[]>([]),[nextOption,setNextOption]=useState<string|null>(null),[optionError,setOptionError]=useState(false),[optionLoading,setOptionLoading]=useState(false);
  useEffect(()=>{
    nextController.current?.abort();
    if(!field.loadOptions||(!open&&!inline))return;
    const controller=new AbortController();const timer=setTimeout(()=>{setOptionLoading(true);setOptionError(false);
      field.loadOptions!(search,undefined,controller.signal).then(result=>{if(!controller.signal.aborted){setRemote(result.items);setNextOption(result.next_cursor);}}).catch(()=>{if(!controller.signal.aborted)setOptionError(true);}).finally(()=>{if(!controller.signal.aborted)setOptionLoading(false);});
    },200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[field.loadOptions,search,open,inline]);

  const [text, setText] = useState(filter?.op === 'contains' ? filter.value : '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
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
    if (inline) {
      const display = (value: string | number | undefined) => {
        if (value === undefined) return '';
        if (field.kind !== 'datetime' || field.timezone === 'unspecified') return String(value);
        const time = Date.parse(String(value));
        return Number.isFinite(time) ? new Date(time + 3 * 3600000).toISOString().slice(0, 23) : '';
      };
      setFrom(display(range?.from)); setTo(display(range?.to));
    }
  }, [appliedText, range?.from, range?.to, inline, field.kind, field.timezone]);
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
  const selectedLabels = useRef(new Map<Scalar, string>());
  useEffect(() => {
    // Retain labels only for selected remote values when a search replaces its page.
    const labels = new Map<Scalar, string>();
    for (const value of selected) {
      const label = options.find(option => option.value === value)?.label ?? selectedLabels.current.get(value);
      if (label !== undefined) labels.set(value, label);
    }
    selectedLabels.current = labels;
  }, [options, selected]);
  const close = () => {if(inline){onClose?.();return;}setOpen(false); trigger.current?.focus();};
  const clear = () => {onChange(); setFrom(''); setTo(''); setText(''); setInvalid(false);};
  if (field.kind === 'text' || field.kind === 'pulseId') return <div className="pulse-table-filter-field">
    <Input aria-label={`Фильтр: ${field.label}`} placeholder="Поиск" allowClear value={text} status={invalid ? 'error' : undefined}
      onChange={event => {const value = event.target.value; setText(value); const next: TableFilter = {field: field.key, op: 'contains', value};
        const valid = validateTableFilter(field, next); setInvalid(!valid); if (valid) onChange(value ? next : undefined);}} />
    {field.options?.some(option=>option.value===null)?<Checkbox checked={filter?.op==='in'&&filter.values.includes(null)} onChange={event=>onChange(event.target.checked?{field:field.key,op:'in',values:[null]}:undefined)}>{field.options.find(option=>option.value===null)?.label}</Checkbox>:null}
    {invalid ? <span role="alert" className="pulse-table-filter-error">Введите положительный ID int64</span> : null}
  </div>;
  if (multi && variant === 'alerts') {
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
  // Ant Select accepts string/number keys; typed keys keep null, false and 0 distinct.
  const defaultOptionKey = (value: Scalar) => JSON.stringify([typeof value, value]);
  if (multi) return <div className="pulse-table-filter-field" onKeyDown={event => {
    if (inline && event.key === 'Escape') {event.stopPropagation(); close();}
  }}>
    <Select mode="multiple" aria-label={`Фильтр: ${field.label}`} placeholder="Все" allowClear showSearch
      style={{width: '100%'}} value={selected.map(defaultOptionKey)}
      options={[...options, ...selected.filter(value => !options.some(option => option.value === value)).map(value => ({
        value, label: selectedLabels.current.get(value) ?? (value === null ? 'Неизвестно' : typeof value === 'boolean' ? value ? 'Да' : 'Нет' : String(value)),
      }))].map(option => ({label: option.label, value: defaultOptionKey(option.value)}))}
      loading={optionLoading} searchValue={search} onSearch={setSearch}
      filterOption={field.loadOptions ? false : (input, option) => String(option?.label ?? '').toLocaleLowerCase('ru').includes(input.toLocaleLowerCase('ru'))}
      onOpenChange={setOpen}
      onChange={(keys: string[]) => {
        const values = keys.map(key => (JSON.parse(key) as [string, Scalar])[1]);
        onChange(values.length ? {field: field.key, op: 'in', values} : undefined);
      }}
      popupRender={menu => <>{menu}
        {optionError ? <span role="alert">Не удалось загрузить варианты</span> : null}
        {field.loadOptions && (nextOption || optionError) ? <Button loading={optionLoading} onMouseDown={event=>event.preventDefault()} onClick={async()=>{
          nextController.current?.abort(); const controller=new AbortController(); nextController.current=controller;
          setOptionLoading(true); setOptionError(false);
          try {const result=await field.loadOptions!(search,nextOption??undefined,controller.signal);
            if(!controller.signal.aborted){setRemote(previous=>nextOption?[...previous,...result.items]:result.items);setNextOption(result.next_cursor);}}
          catch {if(!controller.signal.aborted)setOptionError(true);}
          finally {if(!controller.signal.aborted)setOptionLoading(false);}
        }}>{optionError ? 'Повторить' : 'Ещё варианты'}</Button> : null}
      </>}
    />
  </div>;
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
  if (inline) return content;
  return <div className="pulse-table-filter-field"><Popover trigger="click" open={open} content={content} placement="bottomLeft"
    onOpenChange={next => {setOpen(next); if (next) {setFrom(localValue(range?.from)); setTo(localValue(range?.to)); setInvalid(false);}}}>
    <button ref={trigger} type="button" className="pulse-table-filter-trigger" aria-label={`Фильтр: ${field.label}`} aria-expanded={open}
      onKeyDown={event => {if (open && event.key === 'Escape') {event.stopPropagation(); close();}}}>
      <span>{range ? 'Интервал задан' : 'Интервал'}</span><span aria-hidden="true">⌄</span>
    </button>
  </Popover>{filter ? <button type="button" className="pulse-table-filter-clear" aria-label={`Очистить: ${field.label}`} onClick={clear}>×</button> : null}</div>;
}

function ColumnFilters<T>({fields, rows, query, onChange, variant}: {fields: FieldSchema<T>[]; rows: T[]; query: TableQuery; onChange: (query: TableQuery) => void; variant?: 'alerts'}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => popup.current?.querySelector<HTMLInputElement>('input')?.focus());
    const escape = (event: KeyboardEvent) => {if (event.key === 'Escape') {setOpen(false); trigger.current?.focus();}};
    document.addEventListener('keydown', escape);
    return () => {cancelAnimationFrame(frame); document.removeEventListener('keydown', escape);};
  }, [open]);
  const setFilter = (field: FieldSchema<T>, next?: TableFilter) => onChange({...query,
    filters: [...query.filters.filter(filter => filter.field !== field.key), ...(next ? [next] : [])]});
  if (fields.length < 2) return fields.map(field => <FilterField variant={variant} key={field.key} field={field} rows={rows}
    filter={query.filters.find(filter => filter.field === field.key)} onChange={next => setFilter(field, next)} />);
  if (fields.every(field => field.kind === 'enum' || field.kind === 'boolean')) return <div className="pulse-table-compound pulse-table-compound-selects">{fields.map(field => <section key={field.key} aria-label={field.label}>
    <div className="pulse-table-group-label">{field.label}</div>
    <FilterField variant={variant} field={field} rows={rows} filter={query.filters.find(filter => filter.field === field.key)} onChange={next=>setFilter(field,next)} />
  </section>)}</div>;
  const count = query.filters.filter(filter => fields.some(field => field.key === filter.field)).length;
  return <div className="pulse-table-filter-field" onKeyDown={event => {if (open && event.key === 'Escape') {event.stopPropagation(); setOpen(false); trigger.current?.focus();}}}><Popover fresh open={open} onOpenChange={setOpen} trigger="click" placement="bottomLeft"
    content={<div ref={popup} className="pulse-table-compound">{fields.map(field => <section key={field.key} aria-label={field.label}>
      <div className="pulse-table-group-label">{field.label}</div><FilterField variant={variant} inline onClose={()=>{setOpen(false);trigger.current?.focus();}} field={field} rows={rows}
        filter={query.filters.find(filter => filter.field === field.key)} onChange={next => setFilter(field, next)} />
    </section>)}</div>}>
    <button ref={trigger} type="button" className="pulse-table-filter-trigger" aria-label={`Фильтры: ${fields.map(field => field.label).join(', ')}`} aria-expanded={open}>
      <span>{count ? `Условий: ${count}` : 'Все'}</span><span aria-hidden="true">⌄</span>
    </button></Popover>{count ? <button type="button" className="pulse-table-filter-clear" aria-label={`Очистить: ${fields.map(field => field.label).join(', ')}`}
      onClick={() => onChange({...query, filters: query.filters.filter(filter => !fields.some(field => field.key === filter.field))})}>×</button> : null}</div>;
}

/** Сортирует полный локальный набор; серверную страницу никогда не переставляет. */
export function PulseTable<T extends object>(props: PulseTableProps<T>) {
  const {schema, query, onQueryChange, loading, columns} = props;
  const {token} = theme.useToken();
  const auth=useAuth();
  const exportSpec=props.exportSpec?{...props.exportSpec,columns:columns.flatMap(column=>column.export?[column.export]:[])}:undefined;
  const exporter=useTableExport({spec:exportSpec,schema,query});
  const container = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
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
  const actionsAtStart = props.variant === 'alerts' || props.actionsPosition === 'start';
  const revealFocusedFilter = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.closest('.pulse-table-filter-cell') || target.closest('.ant-table-cell-fix-left')) return;
    const port = target.closest<HTMLElement>('.ant-table-content, .ant-table-header, .ant-table-body');
    const sticky = port?.querySelector<HTMLElement>('th.pulse-table-actions-sticky');
    if (!port || !sticky || sticky.contains(target)) return;
    const viewport = port.getBoundingClientRect();
    const fixedLeft = Array.from(port.querySelectorAll<HTMLElement>('thead > tr:nth-child(2) > th.ant-table-cell-fix-left'));
    // Leave room for the 2px focus outline plus its 2px offset on both sides.
    const left = Math.max(viewport.left, ...(actionsAtStart ? [sticky.getBoundingClientRect().right] : []), ...fixedLeft.map(cell => cell.getBoundingClientRect().right)) + 4;
    const right = (actionsAtStart ? viewport.right : Math.min(viewport.right, sticky.getBoundingClientRect().left)) - 4;
    if (right <= left) return;
    const rect = target.getBoundingClientRect();
    const delta = rect.width > right - left ? rect.left - left : rect.right > right ? rect.right - right : rect.left < left ? rect.left - left : 0;
    if (delta) port.scrollLeft += delta;
  };
  const rows = props.mode === 'local' ? props.rows : props.page.items;
  const filtered = useMemo(() => props.mode === 'local' ? applyTableQuery(props.rows, schema, query) : props.page.items, [props.mode, rows, schema, query]);
  const change = onQueryChange;
  const actionButtons = <div className="pulse-table-filter-actions">
    <Tooltip title="Обновить"><Button type="text" className="pulse-table-action" aria-label="Обновить" aria-busy={props.refreshing || undefined} disabled={!props.onRefresh || props.refreshDisabled === true || props.refreshing === true} onClick={props.onRefresh} icon={<ReloadOutlined spin={props.refreshing} aria-hidden="true" />} /></Tooltip>
    <Tooltip title="Сбросить сортировку"><Button type="text" className="pulse-table-action" aria-label="Сбросить сортировку" disabled={!query.sort.length} onClick={() => change(resetSort(query))} icon={<span className="pulse-table-reset-icon" aria-hidden="true"><SortAscendingOutlined /><CloseOutlined className="pulse-table-reset-x" /></span>} /></Tooltip>
    <Tooltip title="Сбросить фильтры"><Button type="text" className="pulse-table-action" aria-label="Сбросить фильтры" disabled={!query.filters.length} onClick={() => change(resetFilters(query))} icon={<span className="pulse-table-reset-icon" aria-hidden="true"><FilterOutlined /><CloseOutlined className="pulse-table-reset-x" /></span>} /></Tooltip>
  </div>;
  const sourceColumns=columns;
  const first:PulseColumn<T>={key:'pulse-table-first',title:props.exportSpec?<TableExportButton controller={exporter} disabledReason={auth.privateBlocked?'Сеанс недоступен. Войдите повторно':loading||props.refreshing?'Дождитесь загрузки данных':props.error?'Не удалось загрузить данные. Повторите загрузку':!props.exportSpec.enabled?'Недостаточно прав для экспорта':!filtered.length?'Нет данных для экспорта':columns.some(column=>column.export===undefined)?'Не все колонки отчёта описаны для экспорта':undefined} disabled={!props.exportSpec.enabled||auth.privateBlocked||loading||!!props.error||!filtered.length||columns.some(column=>column.export===undefined)}/>:null,width:actionsAtStart?120:60,export:false,render:(_,row)=>props.rowActions?<TableActionMenu label={props.rowActionLabel?.(row)??`Действия со строкой ${schema.rowId(row)}`} actions={props.rowActions(row)}/>:null};
  const displayColumns:PulseColumn<T>[]=[...(props.exportSpec||props.rowActions||actionsAtStart?[first]:[]),...sourceColumns,...(!actionsAtStart?[{key:'pulse-table-utility',title:'',width:120,export:false as const,render:()=>null}]:[])];
  const flexibleIndex=displayColumns.reduce((last,column,index)=>column.export?index:last,-1);
  const tableColumns: ColumnsType<T> = displayColumns.map((column,columnIndex) => {
    const {filterKeys, sortKey, export:_export, ...original} = column;
    const flexible=columnIndex===flexibleIndex&&typeof column.width==='number';
    const base={...original,...(flexible?{width:undefined,minWidth:column.width}:{} )};
    const fixed = narrow && (column.fixed === 'left' || column.fixed === true) ? undefined : column.fixed;
    const isActions = columnIndex === (actionsAtStart ? 0 : displayColumns.length - 1);
    const fieldKey = sortKey ?? (schema.fields.some(field => field.key === column.key) ? column.key : undefined);
    const index = query.sort.findIndex(sort => sort.field === fieldKey);
    const active = query.sort[index];
    const fields = (filterKeys ?? (schema.fields.some(field => field.key === column.key) ? [column.key] : []))
      .map(key => schema.fields.find(field => field.key === key)).filter((field): field is FieldSchema<T> => Boolean(field));
    const sortLabel=typeof column.title==='string'?(fields.length>1?`${column.title}: ${schema.fields.find(field=>field.key===fieldKey)?.label??fieldKey}`:column.title):schema.fields.find(field=>field.key===fieldKey)?.label??fieldKey;
    const description = active ? `${active.direction === 'asc' ? 'По возрастанию' : 'По убыванию'}, приоритет ${index + 1}` : 'Без сортировки';
    return {key: `heading-${column.key}`, width: flexible?undefined:column.width, fixed,
      title: fieldKey ? <button className="pulse-table-sort" type="button" aria-label={`${sortLabel}. ${description}`}
        onClick={() => change(cycleSort(query, fieldKey))}><span>{typeof column.title === 'function' ? column.title({}) : column.title}</span>
        {active ? <span className="pulse-table-sort-state"><span className="pulse-table-sort-arrow" aria-hidden="true">{active.direction === 'asc' ? '↑' : '↓'}</span><span aria-hidden="true">{index + 1}</span></span> : null}</button> : column.title,
      onHeaderCell: () => ({'aria-sort': index === 0 ? active?.direction === 'asc' ? 'ascending' : 'descending' : undefined}),
      children: [{...base, fixed, onHeaderCell: isActions ? leaf => {
        const cell = column.onHeaderCell?.(leaf) ?? {};
        return {...cell, className: [cell.className, 'pulse-table-actions-sticky', actionsAtStart ? 'pulse-table-actions-sticky-start' : undefined].filter(Boolean).join(' ')};
      } : column.onHeaderCell, title: <div className="pulse-table-filter-cell" onClick={event => event.stopPropagation()}>
        {isActions ? actionButtons : <ColumnFilters variant={props.variant} fields={fields} rows={rows} query={query} onChange={change} />}
      </div>}],
    };
  });
  const style = {'--pulse-table-border': token.colorBorder, '--pulse-table-surface': token.colorBgContainer,
    '--pulse-table-heading': token.colorFillAlter, '--pulse-table-canvas': token.colorBgLayout, '--pulse-table-selected': token.controlItemBgActive, '--pulse-table-text': token.colorText, '--pulse-table-muted': token.colorTextSecondary,
    '--pulse-table-accent': token.colorPrimary, '--pulse-table-error': token.colorError} as CSSProperties;
  const safePage=props.mode==='local'?Math.min(props.pagination.page,Math.max(1,Math.ceil(filtered.length/props.pagination.pageSize))):1;
  const pagedRows = props.mode === 'local' ? filtered.slice((safePage - 1) * props.pagination.pageSize, safePage * props.pagination.pageSize) : filtered;
  return <div ref={container} className={`pulse-table${props.variant === 'alerts' ? ' pulse-table-alerts' : ''}`} style={style} onFocusCapture={revealFocusedFilter}>
    {props.headerActions ? <div className="pulse-table-actions">{props.headerActions}</div> : null}
    <span className="pulse-table-sr-only" role="status">{query.sort.length ? query.sort.map((sort, index) => `${schema.fields.find(field => field.key === sort.field)?.label ?? sort.field}: ${sort.direction === 'asc' ? 'по возрастанию' : 'по убыванию'}, приоритет ${index + 1}`).join('; ') : 'Исходный порядок'}</span>
    {props.exportSpec&&columns.some(column=>column.export===undefined)?<Alert type="error" message="Не все колонки отчёта описаны для экспорта"/>:null}
    <TableExportFeedback controller={exporter}/>
    {props.error ? <Alert type="error" showIcon message={props.error} /> : null}
    <Table<T> columns={tableColumns} dataSource={pagedRows} rowKey={props.rowKey ?? schema.rowId} pagination={false} loading={loading}
      scroll={props.scroll ?? {x: 'max-content'}} size={props.size ?? 'small'} rowClassName={props.rowClassName} onRow={props.onRow} components={props.components}
      locale={{...props.locale, emptyText: props.emptyText ?? (!query.filters.length&&props.locale?.emptyText ? props.locale.emptyText : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={query.filters.length ? 'Нет совпадений' : 'Нет данных'} />)}} />
    <div className="pulse-table-pagination">{props.mode === 'local' ? <Pagination current={safePage} pageSize={props.pagination.pageSize} total={filtered.length} onChange={props.pagination.onPageChange} showSizeChanger />
      : <Space><Button disabled={!props.pagination.canPrevious || loading} onClick={props.pagination.onPrevious}>Назад</Button><Button disabled={!props.page.next_cursor || loading} onClick={props.pagination.onNext}>Далее</Button></Space>}</div>
  </div>;
}
export default PulseTable;
