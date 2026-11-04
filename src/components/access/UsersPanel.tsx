import {AssignmentPresentation} from './AssignmentOverflow';
import {serverColumns,serverReport} from '@/lib/tableReport';
import {ServerEntityTable} from '@/components/common/ServerEntityTable';
import {getTablePage} from '@/api/table';
import {accountFields} from './tableFields';
import { Alert, Button, Card, Input, Select, Skeleton, Space, type RefSelectProps } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { ReactNode } from 'react';
import { managementApi, type Account, type AccessPage, type PageQuery, type OrganizationScope } from '@/api/access';
import { toApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
export function organizationLabel(scope: OrganizationScope | null | undefined, legacy = false) { if (legacy)
    return 'Прежняя область доступа'; if (!scope || scope.kind === 'none')
    return 'Подразделение не назначено'; if (scope.kind === 'organization')
    return 'Вся организация'; return `НГДУ ${scope.ngdu_id}${scope.kind === 'department' ? ` / Цех ${scope.department_id}` : ''}`; }
export function useAccessPage<T>(key: string, read: (query: PageQuery) => Promise<AccessPage<T>>, enabled = true) {
    const { privateEpoch, privateBlocked } = useAuth();
    const [params] = useSearchParams();
    const location=useLocation(),navigate=useNavigate();
    const linked = ['users', 'groups', 'roles'].includes(key);
    const [localSearch, setSearchValue] = useState('');
    const search = linked ? (params.get('search') ?? '') : localSearch;
    const [history, setHistory] = useState<string[]>([]);
    const [revision, setRevision] = useState<string>();
    const cursor = history.at(-1);
    const query = useQuery({ queryKey: ['access', key, privateEpoch, search, cursor, revision], queryFn: () => read({ search, cursor, graph_revision: revision, limit: 25 }), enabled: enabled && !privateBlocked, retry: false });
    function setSearch(v: string) { if (linked) {
        const next = new URLSearchParams(params);
        if (v)
            next.set('search', v);
        else
            next.delete('search');
        navigate({pathname:location.pathname,search:next.toString(),hash:location.hash},{state:location.state});
    }
    else
        setSearchValue(v); setHistory([]); setRevision(undefined); }
    return { ...query, search, setSearch, back: () => setHistory(h => h.slice(0, -1)), hasBack: history.length > 0, next: () => { if (query.data?.next_cursor) {
            setRevision(query.data.graph_revision);
            setHistory(h => [...h, query.data!.next_cursor!]);
        } }, reset: () => { setHistory([]); setRevision(undefined); void query.refetch(); } };
}
export function AccessError({ error, retry }: {
    error: unknown;
    retry: () => void;
}) { return <Alert role="alert" type="error" showIcon message={toApiError(error).message} action={<Button onClick={retry}>Обновить данные</Button>}/>; }
export function PageControls({ page }: {
    page: {
        hasBack: boolean;
        back: () => void;
        next: () => void;
        data?: {
            next_cursor: string | null;
            total_visible: number;
        };
        isFetching: boolean;
    };
}) { return <Space wrap className="access-paging"><Button disabled={!page.hasBack || page.isFetching} onClick={page.back}>Назад</Button><Button disabled={!page.data?.next_cursor || page.isFetching} onClick={page.next}>Далее</Button><span>Доступные записи: {page.isFetching ? '—' : page.data?.total_visible ?? '—'}</span></Space>; }
export function ListFrame({ label, placeholder, search, onSearch, action, children }: {
    label: string;
    placeholder: string;
    search: string;
    onSearch: (s: string) => void;
    action?: ReactNode;
    children: ReactNode;
}) { return <><div className="access-toolbar"><label>{label}<Input value={search} placeholder={placeholder} onChange={e => onSearch(e.target.value)} allowClear/></label>{action}</div>{children}</>; }
export function UsersPanel({ open }: {
    open: (id: string | null) => void;
}) {
    const { can, principal } = useAuth();
    return <><div className="access-toolbar">{can('users.create')?<Button type="primary" onClick={()=>open(null)}>Добавить пользователя</Button>:null}</div><Card className="access-list-card"><ServerEntityTable<Account> tableKey="users" exportSpec={serverReport('access-users')} rowActionLabel={u=>`Действия: ${u.name}`} rowActions={u=>can('users.update')?[{key:'configure',label:'Настроить',onClick:()=>open(u.access_id!)}]:[]} fields={accountFields()} enabled={can('users.read')} rowKey={u=>u.access_id!} scroll={{x:900}} read={(q,signal)=>getTablePage('/api/v1/auth/users',q,signal,{access_version:1})} columns={serverColumns<Account>([
                { title: 'Пользователь', filterKey:'name',sortKey:'name', width: '26%', render: (_, u) => <div><Link className="employee-name-link" to={`/users/${encodeURIComponent(u.access_id!)}`}><span>{u.name}{u.access_id === principal?.access_id ? ' · вы' : ''}<span className="pulse-cell-meta">{u.login}</span></span></Link></div> },
                {title:'Логин',key:'login',filterKey:'login',sortKey:false,render:(_,u)=>u.login},
                { title: 'Роли и группы',filterKey:'role_ids',sortKey:'role_ids', width: '23%', render: (_, u) => <>{u.roles?.map(r => r.name).join(', ') || 'Роли не назначены'}<span className="pulse-cell-meta">{u.groups?.map(g => `Группа «${g.name}»`).join(', ') || (u.direct_roles?.length ? 'Назначены напрямую' : '')}</span></> },
                {title:'Группы',key:'group_ids',filterKey:'group_ids',sortKey:false,render:(_,u)=>u.groups?.map(g=>g.name).join(', ')||'Группы не назначены'},
                { title: 'Подразделение',filterKey:'organization_kind',sortKey:'organization_kind', width: '23%', render: (_, u) => organizationLabel(u.organization_scope, u.legacy_scope) },
                {title:'НГДУ',key:'ngdu_id',filterKey:'ngdu_id',sortKey:false,render:(_,u)=>u.organization_scope?.ngdu_id??'Не назначено'},
                {title:'Цех',key:'department_id',filterKey:'department_id',sortKey:false,render:(_,u)=>u.organization_scope?.department_id??'Не назначено'},
                { title: 'Статус', width: '12%', render: (_, u) => u.active ? 'Активен' : 'Отключён' }],['user', false, 'roles', false, 'organization', false, false, 'status'])}/></Card></>;
}
/** Paginated selectors preserve selected values absent from the currently searched page. */
export function AssignmentSelector({ kind, value, onChange, disabled, labels = {} }: {
    kind: 'roles' | 'groups';
    value: string[];
    onChange: (v: string[]) => void;
    disabled: boolean;
    labels?: Record<string, string>;
}) {
    const { can } = useAuth();
    const page = useAccessPage<{
        id: string;
        name: string;
    }>(`options-${kind}`, kind === 'roles' ? managementApi.roles : managementApi.groups, !disabled && can(kind === 'roles' ? 'roles.read' : 'groups.read'));
    const [options, setOptions] = useState<Record<string, string>>(labels);
    const [open, setOpen] = useState(false);
    const selectRef = useRef<RefSelectProps>(null);
    const footerRef = useRef<HTMLDivElement>(null);
    useEffect(() => { if (page.data)
        setOptions(o => ({ ...o, ...Object.fromEntries(page.data.items.map(x => [x.id, x.name])) })); }, [page.data]);
    const choices = new Map<string, string>();
    if (!disabled && !page.isPending && !page.isFetching && !page.isError)
        for (const item of page.data?.items ?? []) choices.set(item.id, item.name);
    for (const id of value)
        if (!choices.has(id)) choices.set(id, options[id] ?? labels[id] ?? `ID ${id}`);
    return <AssignmentPresentation label={kind==='roles'?'Назначенные роли':'Назначенные группы'} focusInput={()=>{if(disabled||!selectRef.current)return false;selectRef.current.focus();return true;}} onKeyDownCapture={event => {
        if (!open || (event.target as HTMLElement | undefined)?.closest('.access-assignment-collapse')) return;
        // rc-select treats Tab like Enter; allow native focus traversal without selecting.
        if (event.key === 'Tab') event.stopPropagation();
        else if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); selectRef.current?.focus(); }
    }} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>{presentation=><Select<string[]> {...presentation} ref={selectRef} open={open && !disabled}
        onDropdownVisibleChange={next => { if (!next && footerRef.current?.contains(document.activeElement)) return; setOpen(next); }}
        getPopupContainer={trigger => trigger.parentElement!} mode="multiple" aria-label={kind === 'roles' ? 'Назначенные роли' : 'Назначенные группы'}
        value={value} onChange={onChange} disabled={disabled} options={[...choices].map(([id, name]) => ({ value: id, label: name }))}
        showSearch filterOption={false} searchValue={page.search} onSearch={page.setSearch} autoClearSearchValue={false}
        placeholder="Нет назначений" loading={!disabled && !!(page.isPending || page.isFetching)} notFoundContent={page.isPending || page.isFetching ? 'Загрузка…' : page.isError ? 'Не удалось загрузить варианты' : 'Нет доступных вариантов'}
        dropdownRender={menu => <>{menu}<div ref={footerRef} className="access-assignment-menu" onClickCapture={event => { if ((event.target as HTMLElement).closest('button')) { selectRef.current?.focus(); setOpen(true); } }} onMouseDown={event => { if ((event.target as HTMLElement).closest('button')) return; event.preventDefault(); event.stopPropagation(); }} onKeyDown={event => { if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation(); }}>
            {page.isError ? <AccessError error={page.error} retry={page.reset}/> : page.isPending || page.isFetching ? <Skeleton active paragraph={{ rows: 1 }}/> : null}<PageControls page={page}/>
        </div></>}/>}</AssignmentPresentation>;
}
