import {useAssignmentOptions} from '@/hooks/useAssignmentOptions';
import {assignmentAtBottom,restoreAssignmentActive} from '@/lib/assignmentOptions';
import {AssignmentPresentation} from './AssignmentOverflow';
import {serverColumns,serverReport} from '@/lib/tableReport';
import {ServerEntityTable} from '@/components/common/ServerEntityTable';
import {getTablePage} from '@/api/table';
import {accountFields} from './tableFields';
import { Alert, Button, Card, Input, Select, Space, type RefSelectProps } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { ReactNode } from 'react';
import { type Account, type AccessPage, type PageQuery, type OrganizationScope } from '@/api/access';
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
    return <><div className="access-toolbar">{can('users.create')?<Button type="primary" onClick={()=>open(null)}>Добавить пользователя</Button>:null}</div><Card className="access-list-card"><ServerEntityTable<Account> shareSelection={can('users.read')} tableKey="users" exportSpec={serverReport('access-users')} rowActionLabel={u=>`Действия: ${u.name}`} rowActions={u=>can('users.update')?[{key:'configure',label:'Настроить',onClick:()=>open(u.access_id!)}]:[]} fields={accountFields()} enabled={can('users.read')} rowKey={u=>u.access_id!} scroll={{x:900}} read={(q,signal)=>getTablePage('/api/v1/auth/users',q,signal,{access_version:1})} columns={serverColumns<Account>([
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
    const page=useAssignmentOptions(kind,disabled);
    const [options,setOptions]=useState<{identity:string;labels:Record<string,string>}>({identity:page.labelIdentity,labels:{}});
    const [open,setOpen]=useState(false);
    const selectRef=useRef<RefSelectProps>(null);
    const footerRef=useRef<HTMLDivElement>(null);
    const popupRef=useRef<HTMLDivElement>(null);
    const touchY=useRef<number>();
    const [retryContext,setRetryContext]=useState<{status?:number;more:boolean}|null>(null);
    const retryToken=useRef<object>();
    const activeAnchor=useRef<{id:string;search:string;identity:string;count:number}>();
    useEffect(()=>{const anchor=activeAnchor.current;if(!anchor)return;if(!open||anchor.search!==page.search||anchor.identity!==page.labelIdentity||!page.allowed){activeAnchor.current=undefined;return;}if(page.items.length<=anchor.count)return;let activationFrame:number|undefined;const frame=requestAnimationFrame(()=>{activationFrame=requestAnimationFrame(()=>{if(activeAnchor.current===anchor&&popupRef.current){activeAnchor.current=undefined;restoreAssignmentActive(popupRef.current,page.items,anchor.id);}});});return()=>{cancelAnimationFrame(frame);if(activationFrame!==undefined)cancelAnimationFrame(activationFrame);};},[page.items,page.search,page.labelIdentity,page.allowed,open]);
    useEffect(()=>{if(page.labelsAllowed)setOptions(previous=>({identity:page.labelIdentity,labels:{...(previous.identity===page.labelIdentity?previous.labels:{}),...Object.fromEntries(page.items.map(item=>[item.id,item.name]))}}));},[page.items,page.labelIdentity,page.labelsAllowed]);
    const choices=page.items.map(item=>({value:item.id,label:item.name}));
    const labelFor=(id:string)=>page.items.find(item=>item.id===id)?.name??(page.labelsAllowed&&options.identity===page.labelIdentity?options.labels[id]:undefined)??labels[id]??`ID ${id}`;
    const rememberActive=(explicitRetry=false)=>{if(page.isFetching||(!explicitRetry&&page.isError)||!page.hasMore)return;const rows=Array.from(popupRef.current?.querySelectorAll<HTMLElement>('.ant-select-item-option')??[]);const index=rows.findIndex(row=>row.classList.contains('ant-select-item-option-active'));const item=page.items[index];if(item)activeAnchor.current={id:item.id,search:page.search,identity:page.labelIdentity,count:page.items.length};};
    const bottomIntent=()=>{const holder=popupRef.current;if(open&&holder&&assignmentAtBottom(holder)){rememberActive();page.loadMore();}};
    const retry=()=>{if(retryContext||!page.allowed||page.forbidden)return;if(page.isError&&page.items.length>0)rememberActive(true);const token={};retryToken.current=token;setRetryContext({status:page.status,more:page.items.length>0});setOpen(true);void page.retry().then(ok=>{if(retryToken.current!==token)return;if(ok&&footerRef.current?.contains(document.activeElement))selectRef.current?.focus();setRetryContext(null);});};
    return <AssignmentPresentation label={kind==='roles'?'Назначенные роли':'Назначенные группы'} focusInput={()=>{if(disabled||!selectRef.current)return false;selectRef.current.focus();return true;}} onKeyDownCapture={event => {
        if (!open || (event.target as HTMLElement | undefined)?.closest('.access-assignment-collapse')) return;
        // rc-select treats Tab like Enter; allow native focus traversal without selecting.
        if (event.key === 'Tab') event.stopPropagation();
        else if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); selectRef.current?.focus(); }
    }} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>{presentation=><div onCompositionStartCapture={()=>page.compose(true)} onCompositionEndCapture={()=>page.compose(false)}><Select<string[]> {...presentation} ref={selectRef} open={open && !disabled}
        onDropdownVisibleChange={next => { if (!next && footerRef.current?.contains(document.activeElement)) return; setOpen(next); }}
        getPopupContainer={trigger => trigger.parentElement!} mode="multiple" aria-label={kind === 'roles' ? 'Назначенные роли' : 'Назначенные группы'}
        value={value} onChange={values=>{activeAnchor.current=undefined;onChange(values);}} disabled={disabled} options={choices} labelRender={item=>labelFor(String(item.value))} listHeight={220} listItemHeight={44} virtual={false} popupClassName="access-assignment-options-popup"
        onPopupScroll={event=>{if(open&&assignmentAtBottom(event.currentTarget)){rememberActive();page.loadMore();}}}
        onInputKeyDown={event=>{if(event.key!=='ArrowDown'){activeAnchor.current=undefined;return;}if(!open||event.nativeEvent.isComposing)return;const rows=popupRef.current?.querySelectorAll<HTMLElement>('.ant-select-item-option:not(.ant-select-item-option-disabled)');const last=rows?.[rows.length-1];if(last?.classList.contains('ant-select-item-option-active')&&page.hasMore){event.preventDefault();event.stopPropagation();rememberActive();page.loadMore();}else requestAnimationFrame(()=>popupRef.current?.querySelector<HTMLElement>('.ant-select-item-option-active')?.scrollIntoView({block:'nearest'}));}}

        showSearch filterOption={false} searchValue={page.search} onSearch={value=>{activeAnchor.current=undefined;retryToken.current=undefined;setRetryContext(null);page.setSearch(value);}} autoClearSearchValue={false}
        placeholder="Нет назначений" loading={!disabled&&page.isFetching} notFoundContent={page.forbidden?'Доступ к вариантам закрыт':page.isPending?'Загрузка…':page.isError?'Не удалось загрузить варианты':page.search?'Ничего не найдено':kind==='roles'?'Нет доступных ролей':'Нет доступных групп'}
        dropdownRender={menu=><div ref={popupRef} className="access-assignment-options-content" onMouseMoveCapture={()=>{activeAnchor.current=undefined;}} onScroll={event=>{if(open&&assignmentAtBottom(event.currentTarget)){rememberActive();page.loadMore();}}} onWheelCapture={event=>{if(event.deltaY>0)bottomIntent();}} onTouchStartCapture={event=>{touchY.current=event.touches[0]?.clientY;}} onTouchMoveCapture={event=>{const y=event.touches[0]?.clientY;if(y!==undefined&&touchY.current!==undefined&&y<touchY.current)bottomIntent();touchY.current=y;}}>{menu}<div ref={footerRef} className="access-assignment-menu" onMouseDown={event=>{if(!(event.target as HTMLElement).closest('button'))event.preventDefault();event.stopPropagation();}} onKeyDown={event=>{if(event.key!=='Escape'&&event.key!=='Tab')event.stopPropagation();}}>
         {(page.isError||retryContext)&&!page.forbidden?<div role="alert"><p>{(retryContext?.status??page.status)===409?'Список изменился. Обновите варианты':(retryContext?.more??page.items.length>0)?'Не удалось загрузить ещё':'Не удалось загрузить варианты'}</p><Button aria-disabled={!!retryContext} aria-busy={!!retryContext} onClick={retry}>{(retryContext?.status??page.status)===409?'Обновить варианты':'Повторить'}</Button>{retryContext&&<p role="status">Загрузка…</p>}</div>:page.isFetchingNextPage?<p role="status">Загрузка ещё…</p>:null}
        </div></div>}/></div>}</AssignmentPresentation>;
}
