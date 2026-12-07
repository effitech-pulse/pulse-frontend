import { WorkplaceDetails } from '@/components/people/WorkplaceDetails';
import { revealAccessField } from '@/lib/revealAccessField';
import {createEmptyTableQuery,type TableQuery} from '@/lib/tableQuery';
import {tablePageParams} from '@/lib/tableTransport';
import { Alert, App, Button, Drawer, Skeleton, Space } from 'antd';
import { ArrowLeftOutlined, LoadingOutlined } from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { managementApi, type Account, type AccessChange, type AccessPreviewResponse, type GroupChange, type RoleChange, type UserChange } from '@/api/access';
import { useAuth } from '@/auth/AuthProvider';
import { toApiError } from '@/api/client';
import { acceptPreview, applyReceipt, createDraft, previewTicket, rejectApply, updateDraft, userChange, validateUserChange, AccessFieldError, blockAccessNavigation, blockAccessLocationNavigation, type AccessDraft, userEditorLocation, sessionEffectMessage, serverUserFieldError, focusRouteHeading } from '@/lib/accessDraft';
import { AccessError } from '@/components/access/UsersPanel';
import { GroupsPanel } from '@/components/access/GroupsPanel';
import { RolesPanel } from '@/components/access/RolesPanel';
import { UserAccessDrawer } from '@/components/access/UserAccessDrawer';
import { GroupEditor } from '@/components/access/GroupEditor';
import { RoleEditor } from '@/components/access/RoleEditor';
import { AccessPreview } from '@/components/access/AccessPreview';
import { createPrivileges, privilegeKeys, RoleFormError, validateRoleForm, type RolePrivileges } from '@/lib/rolePrivileges';
import '@/styles/portal-system.css';
type Tab = 'users' | 'groups' | 'roles';
const tabs: {
    key: Tab;
    label: string;
    permission: 'users.read' | 'groups.read' | 'roles.read';
}[] = [{ key: 'users', label: 'Пользователи', permission: 'users.read' }, { key: 'groups', label: 'Группы пользователей', permission: 'groups.read' }, { key: 'roles', label: 'Роли', permission: 'roles.read' }];
export function AccountsPage({userEditorID}: {userEditorID?:string} = {}) {
    const navigate = useNavigate();
    const location = useLocation();
    const auth = useAuth();
    const { can, principal, privateEpoch, capturePrivate, refreshSession } = auth;
    const client = useQueryClient();
    const { message, modal } = App.useApp();
    const [params, setParams] = useSearchParams();
    const permitted = tabs.filter(t => can(t.permission));
    const available = permitted.filter(t => t.key !== 'users');
    const tab = available.find(t => t.key === params.get('tab'))?.key ?? available[0]?.key;
    const modern = auth.mode === 'local' && principal?.access_model === 'rbac_v1' && !auth.privateBlocked;
    const [draft, setDraft] = useState<AccessDraft | null>(null);
    const [roleRows, setRoleRows] = useState<RolePrivileges | null>(null);
    const draftRef = useRef(draft);
    draftRef.current = draft;
    const [account, setAccount] = useState<Account | null>(null);
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<unknown>();
    const [forbidden, setForbidden] = useState(false);
    const [uncertain, setUncertain] = useState(false);
    const [readback, setReadback] = useState<Account | null>();
    const [readingBack, setReadingBack] = useState(false);
    const [loadVersion,setLoadVersion] = useState(0);
    const previewAbort=useRef<AbortController>();
    useEffect(()=>()=>previewAbort.current?.abort(),[]);
    const [previewMode, setPreviewMode] = useState(false);
    const [previewSearch, setPreviewSearch] = useState('');
    const [previewQuery,setPreviewQuery]=useState<TableQuery>(createEmptyTableQuery);
    const [previewPage, setPreviewPage] = useState<AccessPreviewResponse | null>(null);
    const [previewHistory, setPreviewHistory] = useState<string[]>([]);
    const [baselineReady, setBaselineReady] = useState(false);
    const [departmentPending, setDepartmentPending] = useState(false);
    const searchTimer = useRef<ReturnType<typeof setTimeout>>();
    useEffect(() => () => clearTimeout(searchTimer.current), []);
    const bypassNavigation = useRef(false);
    const blockingModal = useRef(false);
    const sequence = useRef(0);
    const applying = useRef(false);
    const observedGraph = useRef(principal?.graph_revision);
    const opener = useRef<HTMLElement | null>(null);
    const errorRef = useRef<HTMLDivElement>(null);
    const focusedRoute=useRef<string>();
    const blocker = useBlocker(({ currentLocation, nextLocation }) => { if (bypassNavigation.current) {
        bypassNavigation.current = false;
        return false;
    } return blockAccessLocationNavigation(draftRef.current?.dirty === true,busy,currentLocation,nextLocation,draftRef.current?.change.group?.id); });
    useEffect(() => {
        if (blocker.state !== 'blocked' || blockingModal.current) return;
        if (busy) {
            blocker.reset();
            message.info(applying.current ? 'Сохранение выполняется. Дождитесь результата.' : 'Проверка выполняется. Дождитесь результата.');
            return;
        }
        blockingModal.current = true;
        modal.confirm({
            rootClassName: 'access-confirm-modal', title: 'Закрыть без сохранения?',
            content: 'Несохранённые изменения будут потеряны.', okText: 'Закрыть', cancelText: 'Продолжить редактирование',
            onOk: () => { blockingModal.current = false; blocker.proceed(); },
            onCancel: () => { blockingModal.current = false; blocker.reset(); },
        });
    }, [blocker, modal, busy, message]);
    useEffect(() => { const guard = (event: BeforeUnloadEvent) => { if (blockAccessNavigation(draftRef.current?.dirty === true || !!password,busy)) {event.preventDefault();event.returnValue='';} }; window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard); },[busy,password]);
    const catalog = useQuery({ queryKey: ['access', 'permissions', privateEpoch], queryFn: ({signal})=>managementApi.permissions(signal), enabled: modern && permitted.length > 0, retry: false });
    useEffect(() => { if (modern && tab && params.get('tab') !== tab) {
        const p = new URLSearchParams(params);
        p.set('tab', tab);
        navigate({pathname:location.pathname,search:`?${p}`,hash:location.hash}, {replace:true,state:location.state});
    } }, [modern, tab, params, navigate, location]);
    useEffect(() => {
        if (error instanceof AccessFieldError) {
            const input = document.getElementById(`access-field-${error.field}`);
            if(input && !(userEditorID && error.field === 'manager_id')) revealAccessField(input);
            else errorRef.current?.focus();
        } else if (error instanceof RoleFormError) {
            const input = document.getElementById(error.controlId);
            input?.focus();
            input?.scrollIntoView({ block: 'center' });
        } else if (error) errorRef.current?.focus();
    }, [error]);
    useEffect(() => {
        const graph = principal?.graph_revision;
        if (graph === observedGraph.current) return;
        observedGraph.current = graph;
        if (graph === undefined) return;
        // A graph refresh also invalidates the first in-flight Preview, before a receipt exists.
        // Requests started afterwards may return a newer graph than this self-profile snapshot.
        if (!applying.current) {
            sequence.current++;
            setBusy(false);
        }
        const current = draftRef.current;
        if (current && current.preview?.graph_revision !== graph) {
            setDraft(d => d ? rejectApply(d, 409) : d);
            setError(new Error('Граф доступа изменился. Обновите предпросмотр.'));
        }
    }, [principal?.graph_revision]);
    const entity = userEditorID ? 'users' : params.get('entity');
    const entityID = userEditorID ?? params.get('id');
    useEffect(() => { if(userEditorID && modern) focusedRoute.current=focusRouteHeading(`user:${entityID}`,document.getElementById('user-page-heading'),focusedRoute.current); },[userEditorID,entityID,modern]);
    useEffect(() => { if (!userEditorID && entity === 'users' && entityID) navigate(userEditorLocation(entityID === 'new' ? null : entityID, params), {replace:true}); }, [userEditorID,entity,entityID,navigate]);
    useEffect(() => {
        if ((entity === 'roles' || userEditorID) && previewMode) document.getElementById(userEditorID ? 'user-page-heading' : 'role-page-heading')?.focus();
    }, [entity, previewMode]);
    useEffect(() => {
        clearTimeout(searchTimer.current);
        setBusy(false);
        setReadingBack(false);
        setRoleRows(null);
        if(entity === 'users' && !userEditorID) {sequence.current++;setDraft(null);setPassword('');setLoading(true);return;}
        if (!modern || !entity) {
            sequence.current++;
            setDraft(null);
            setPreviewMode(false);
            setPassword('');
            setLoading(false);
            return;
        }
        if (!['users', 'groups', 'roles'].includes(entity) || !permitted.some(t => t.key === entity)) {
            sequence.current++;
            setDraft(null);
            setPassword('');
            setPreviewPage(null);
            setForbidden(true);
            setError(new Error('Доступ к карточке закрыт'));
            setLoading(false);
            return;
        }
        const ticket = capturePrivate();
        const n = ++sequence.current;
        setLoading(true);
        setDraft(null);
        setError(undefined);
        setForbidden(false);
        setUncertain(false);
        setReadback(undefined);
        setPassword('');
        setPreviewMode(false);
        setPreviewPage(null);
        setAccount(null);
        setBaselineReady(entityID === 'new');
        setDepartmentPending(false);
        async function load() {
            try {
                let change: AccessChange;
                if (entity === 'users') {
                    if (entityID === 'new') {
                        if (!can('users.create'))
                            throw new Error('Создание пользователя недоступно');
                        change = { user: { id: null, revision: '0', name: '', login: '', active: true, role_ids: [], group_ids: [], reset_password: true, profile: {revision:'0',first_name:null,last_name:null,middle_name:null,birth_date:null,job_title:null,workplace:{organization:null,division:null,department:null},manager_id:null} } };
                    }
                    else {
                        const u = await managementApi.user(entityID!);
                        if (!ticket.current() || n !== sequence.current)
                            return;
                        setAccount(u);
                        change = userChange(u, {});
                    }
                }
                else if (entity === 'roles') {
                    const r = entityID === 'new' ? null : await managementApi.role(entityID!);
                    change = { role: r ? { id: params.get('copy') === '1' ? null : r.id, revision: params.get('copy') === '1' ? '0' : r.revision, name: params.get('copy') === '1' ? `${r.name} (копия)` : r.name, description: r.description, permission_keys: r.permission_keys, delete: false } : { id: null, revision: '0', name: '', description: '', permission_keys: [], delete: false } };
                }
                else {
                    const g = entityID === 'new' ? null : await managementApi.group(entityID!);
                    change = { group: g ? { ...g, member_ids: [], delete: false } : { id: null, revision: '0', name: '', description: '', role_ids: [], member_ids: [], delete: false } };
                }
                if (ticket.current() && n === sequence.current)
                    setDraft(createDraft(change, privateEpoch));
            }
            catch (e) {
                if (ticket.current() && n === sequence.current) {
                    setError(e);
                    setForbidden(axios.isAxiosError(e) && e.response?.status === 403);
                }
            }
            finally {
                if (ticket.current() && n === sequence.current)
                    setLoading(false);
            }
        }
        void load();
    }, [entity, entityID, params.get('copy'), privateEpoch, modern, loadVersion]);
    useEffect(() => {
        if (draft?.change.role && catalog.data && roleRows === null)
            setRoleRows(createPrivileges(draft.change.role.permission_keys, catalog.data, principal?.permission_keys ?? []));
    }, [draft?.change.role, catalog.data, roleRows, principal?.permission_keys]);
    function open(kind: Tab, id: string | null, copy = false) { if (kind === 'users') { navigate(userEditorLocation(id,params)); return; } opener.current = document.activeElement as HTMLElement; const p = new URLSearchParams(params); p.set('tab', kind); p.set('entity', kind); p.set('id', id ?? 'new'); if (copy)
        p.set('copy', '1');
    else
        p.delete('copy'); navigate({pathname:location.pathname,search:p.toString(),hash:location.hash},{state:location.state}); }
    function closeNow() {
        const roleExit = entity === 'roles';
        bypassNavigation.current = true;
        clearTimeout(searchTimer.current);
        sequence.current++;
        setPassword(''); setDraft(null); setRoleRows(null); setPreviewPage(null);
        const next = new URLSearchParams(params);
        next.delete('entity'); next.delete('id'); next.delete('copy');
        if(userEditorID) {navigate('/users');} else navigate({pathname:location.pathname,search:next.toString(),hash:location.hash},{state:location.state});
        setTimeout(() => {
            if (opener.current?.isConnected) opener.current.focus();
            else if (roleExit) document.querySelector<HTMLInputElement>('#access-panel-roles input')?.focus();
        }, 0);
    }
    function close() { if (busy)
        return; if (draft?.dirty || password)
        modal.confirm({ rootClassName: 'access-confirm-modal', title: 'Закрыть без сохранения?', content: 'Несохранённые изменения будут потеряны.', okText: 'Закрыть', cancelText: 'Продолжить редактирование', onOk: closeNow });
    else
        closeNow(); }
    function edit(change: AccessChange) { setDraft(d => d ? updateDraft(d, change) : d); setError(undefined); setPreviewPage(null); }
    function userPatch(patch: Partial<UserChange>) { if (draft?.change.user)
        edit({ user: { ...draft.change.user, ...patch } }); }
    function rolePatch(patch: Partial<RoleChange>) { if (draft?.change.role)
        edit({ role: { ...draft.change.role, ...patch } }); }
    function editRoleRows(next: RolePrivileges) {
        setRoleRows(next);
        rolePatch({ permission_keys: privilegeKeys(next) });
    }
    function groupPatch(patch: Partial<GroupChange>) { if (draft?.change.group)
        edit({ group: { ...draft.change.group, ...patch } }); }
    async function readSavedUser() {
        const current=draftRef.current?.change.user;
        if(!current || busy || readingBack) return;
        const ticket=capturePrivate(); const n=sequence.current;
        setReadingBack(true);
        try {
            let id=current.id;
            if(id===null){
                let cursor: string | undefined; let graph: string | undefined;
                do { const page=await managementApi.users({search:current.login,limit:100,cursor,graph_revision:graph});
                    if(!ticket.current()||n!==sequence.current)return;
                    id=page.items.find(u=>u.login===current.login)?.access_id??null;
                    graph=page.graph_revision;cursor=page.next_cursor??undefined;
                } while(id===null&&cursor);
            }
            const saved=id===null?null:await managementApi.user(id);
            if(ticket.current()&&n===sequence.current)setReadback(saved);
        }catch(e){if(ticket.current()&&n===sequence.current){setError(e);if(axios.isAxiosError(e)&&e.response?.status===403){setForbidden(true);setDraft(null);setPassword('');setReadback(undefined);}}}
        finally{if(ticket.current()&&n===sequence.current)setReadingBack(false);}
    }
    function loadSavedUser() {
        if(!readback?.access_id)return;
        const id=readback.access_id;
        const ticket=capturePrivate();
        modal.confirm({rootClassName:'access-confirm-modal',title:'Загрузить серверную версию?',content:'Черновик и введённый пароль будут очищены. Пароль нельзя проверить перечитыванием; при необходимости задайте новый явно.',okText:'Загрузить',cancelText:'Сохранить черновик',onOk:()=>{
            if(!ticket.current())return;
            setPassword('');
            if(entityID===id)setLoadVersion(v=>v+1);
            else {bypassNavigation.current=true;navigate(userEditorLocation(id,params),{replace:true});}
        }});
    }
    function restartUnconfirmedCreate() {
        const ticket=capturePrivate();
        modal.confirm({rootClassName:'access-confirm-modal',title:'Начать новую операцию создания?',content:'На момент чтения запись с этим логином не найдена. Черновик сохранится, введённый пароль будет очищен. Новую запись нужно проверить и подтвердить отдельно.',okText:'Начать новую операцию',cancelText:'Сохранить текущий черновик',onOk:()=>{if(!ticket.current())return;setPassword('');setUncertain(false);setReadback(undefined);setPreviewMode(false);setError(undefined);}});
    }
    const writable = draft?.change.user ? can(draft.change.user.id === null ? 'users.create' : 'users.update') : draft?.change.role ? can('roles.manage', 'access.manage_global') : draft?.change.group ? can('groups.manage', 'access.manage_global') : false;
    async function preview(search = '', cursor?: string, history: string[] = [],filter=false,tableQuery=previewQuery) {
        const current = draftRef.current;
        if (!current || applying.current || (busy&&!filter))
            return;
        const ticket = capturePrivate();
        const n = ++sequence.current;
        const dt = previewTicket(current);
        previewAbort.current?.abort();const controller=new AbortController();previewAbort.current=controller;
        setBusy(true);
        setError(undefined);
        try {
            const c = current.change;
            if (c.user) {
                validateUserChange(c.user, password, departmentPending);
            }
            else if (c.role) {
                if (!roleRows) throw new Error('Дождитесь загрузки каталога разрешений.');
                validateRoleForm(c.role, roleRows);
            }
            else if (!c.group?.name.trim())
                throw new AccessFieldError('name','Введите название.');
            const response = await managementApi.preview(current.change, { ...tablePageParams({query:tableQuery,cursor,pageSize:25}), graph_revision: current.conflict ? undefined : current.preview?.graph_revision },controller.signal);
            if (!ticket.current() || n !== sequence.current || dt.version !== draftRef.current?.version)
                return;
            setDraft(d => d ? acceptPreview(d, response, dt, privateEpoch) : d);
            setPreviewPage(response);
            setPreviewMode(true);
            if(!filter)setPreviewSearch(search);
            setPreviewHistory(history);
        }
        catch (e) {
            if(controller.signal.aborted)return;
            if(filter&&cursor&&ticket.current()&&n===sequence.current&&axios.isAxiosError(e)&&e.response?.status===400&&e.response.data?.message==='invalid_table_cursor'){
                setPreviewHistory([]);void preview('',undefined,[],true,tableQuery);return;
            }
            if (ticket.current() && n === sequence.current) {
                const fieldError=axios.isAxiosError(e)?serverUserFieldError(e.response?.status??0,e.response?.data,draftRef.current?.change.user):null;
                setError(fieldError??e);
                if(fieldError)setPreviewMode(false);
                if (axios.isAxiosError(e) && e.response?.status === 403) {
                    setForbidden(true);
                    setDraft(null);
                    setPassword('');
                    setPreviewPage(null);
                }
                else
                    setDraft(d => d ? rejectApply(d, axios.isAxiosError(e) ? e.response?.status ?? 0 : 0) : d);
            }
        }
        finally {
            if (ticket.current() && n === sequence.current)
                setBusy(false);
        }
    }
    async function apply() { if (!draft || busy || applying.current)
        return; applying.current=true; const ticket = capturePrivate(); const n = ++sequence.current; setBusy(true); setError(undefined); try {
        const result = await managementApi.apply(applyReceipt(draft, privateEpoch), password || undefined);
        if (!ticket.current() || n !== sequence.current)
            return;
        if (result.user)
            client.setQueryData(['access', 'committed-user', result.user.access_id], result.user);
        closeNow();
        message.success(`Изменения сохранены. ${sessionEffectMessage(result.session_effect)}`);
        await Promise.all([client.invalidateQueries({ queryKey: ['access'] }), client.invalidateQueries({ queryKey: ['people'] }),client.invalidateQueries({queryKey:['table']})]);
        await refreshSession();
    }
    catch (e) {
        if (ticket.current() && n === sequence.current) {
            const fieldError=axios.isAxiosError(e)?serverUserFieldError(e.response?.status??0,e.response?.data,draftRef.current?.change.user):null;
            setError(fieldError??e);
            if(fieldError)setPreviewMode(false);
            const status = axios.isAxiosError(e) ? e.response?.status ?? 0 : 0;
            setDraft(d => d ? rejectApply(d, status) : d);
            if (status === 403) {
                setForbidden(true);
                setDraft(null);
                setPassword('');
                setPreviewPage(null);
            }
            if (!status) {
                setUncertain(true);
            }
        }
    }
    finally {
        applying.current=false;
        if (ticket.current() && n === sequence.current)
            setBusy(false);
    } }
    if (!modern)
        return <Alert type="info" message="Управление доступом пока недоступно" description="Для постоянных ролей и групп требуется включённая серверная модель доступа. Прежний режим не поддерживает этот редактор."/>;
    const rolePage = entity === 'roles';
    const backToEditor = () => {
        setPreviewMode(false); setPreviewPage(null);
        if (userEditorID) {
            const ticket=capturePrivate(); const n=sequence.current;
            setTimeout(() => { if(ticket.current() && n===sequence.current) revealAccessField(document.getElementById('access-field-first_name') ?? document.getElementById('access-field-name')); }, 0);
        } else if(rolePage) setTimeout(() => document.getElementById('access-field-name')?.focus(), 0);
    };
    const actions = <Space wrap className="access-editor-actions">
        {!forbidden && draft && writable && !uncertain && (previewMode ? <>
            <Button aria-label={userEditorID ? 'Сохранить' : rolePage ? 'Сохранить роль' : 'Применить изменения'} type="primary" loading={busy ? { icon: <LoadingOutlined aria-hidden="true" /> } : false} aria-busy={busy} disabled={!draft.preview || draft.conflict} onClick={() => void apply()}>{userEditorID ? 'Сохранить' : rolePage ? 'Сохранить роль' : 'Применить изменения'}</Button>
            <Button disabled={busy} onClick={backToEditor}>Вернуться к редактированию</Button>
        </> : <>
            <Button aria-label={userEditorID ? 'Сохранить' : 'Проверить изменения'} type="primary" loading={busy ? { icon: <LoadingOutlined aria-hidden="true" /> } : false} aria-busy={busy} disabled={!!draft.change.group && !baselineReady || catalog.isPending || catalog.isError || rolePage && !roleRows} onClick={() => void preview()}>{userEditorID ? 'Сохранить' : 'Проверить изменения'}</Button>
            {(draft.change.role?.id || draft.change.group?.id) && <Button danger disabled={busy || !!draft.change.group && !baselineReady} onClick={() => {
                if (draft.change.role) rolePatch({ delete: !draft.change.role.delete });
                if (draft.change.group) groupPatch({ delete: !draft.change.group.delete });
            }}>{(draft.change.role ?? draft.change.group)?.delete ? 'Отменить удаление' : 'Удалить'}</Button>}
        </>)}
        {(!(rolePage || userEditorID) || !previewMode) && <Button disabled={busy} onClick={close}>Отмена</Button>}
    </Space>;
    const errorBlock = error != null && <div ref={errorRef} tabIndex={-1}><Alert type="error" message={forbidden ? 'Доступ к сведениям закрыт' : error instanceof AccessFieldError ? userEditorID && error.field === 'manager_id' ? error.message : <a href={`#access-field-${error.field}`} onClick={event=>{event.preventDefault();revealAccessField(document.getElementById(`access-field-${error.field}`));}}>{error.message}</a> : error instanceof RoleFormError ? error.message : toApiError(error).message === 'profile_revision_conflict' ? 'Профиль изменён другим пользователем. Перечитайте серверную версию.' : toApiError(error).message} description={draft?.conflict ? 'Черновик сохранён. Данные изменились. Перечитайте серверную версию или проверьте последствия повторно.' : uncertain ? 'Результат записи неизвестен. Сначала перечитайте сохранённые данные. Пароль нельзя проверить таким чтением; прежняя запись автоматически не повторяется.' : undefined} action={draft?.conflict ? <Button disabled={busy} onClick={() => void preview()}>Обновить предпросмотр</Button> : undefined} /></div>;
    const previewBody = <AccessPreview query={previewQuery} onQueryChange={next=>{setPreviewQuery(next);void preview('',undefined,[],true,next);}} preview={previewPage} loading={busy} search={previewSearch} onSearch={search => { setPreviewSearch(search); clearTimeout(searchTimer.current); searchTimer.current = setTimeout(() => void preview(search, undefined, [], true), 300); }} onNext={() => {
        if (previewPage?.next_cursor) void preview(previewSearch, previewPage.next_cursor, [...previewHistory, previewPage.next_cursor], true);
    }} onBack={() => { const history = previewHistory.slice(0, -1); void preview(previewSearch, history.at(-1), history, true); }} hasBack={previewHistory.length > 0} catalog={catalog.data ?? []} userChange={!!draft?.change.user} />;
    const catalogError = catalog.isError && <AccessError error={catalog.error} retry={() => void catalog.refetch()} />;
    const deletionWarning = (draft?.change.role ?? draft?.change.group)?.delete && <Alert type="warning" message="Выбрано удаление. Сервер проверит зависимые назначения." />;
    if(entity === 'users' && !userEditorID) return <Skeleton active/>;
    if (userEditorID) return <div className="pulse-stack pulse-system-page access-page user-page">
        <Button type="text" className="user-back" icon={<ArrowLeftOutlined aria-hidden="true" />} aria-label={previewMode ? 'К редактированию' : 'Все сотрудники'} disabled={busy} onClick={previewMode ? backToEditor : close}>{previewMode ? 'К редактированию' : 'Все сотрудники'}</Button>
        <div className="pulse-page-heading"><h1 id="user-page-heading" tabIndex={-1}>{previewMode ? 'Проверка изменений пользователя' : entityID === 'new' ? 'Новый пользователь' : 'Редактирование пользователя'}</h1><p>{account?.access_id ? <Link className="user-profile-link" to={`/users/${encodeURIComponent(account.access_id)}`}>{account.name}</Link> : account?.name ?? 'Сведения о сотруднике, учётная запись и права доступа.'}</p></div>
        {errorBlock}{catalogError}
        {(uncertain || draft?.conflict) && <div className="employee-panel access-form"><Button loading={readingBack} disabled={busy} onClick={()=>void readSavedUser()}>Перечитать сохранённые данные</Button>
        {readback !== undefined && <><h2>Сейчас на сервере</h2>{readback?<><p>{readback.name} · {readback.active?'Учётная запись активна':'Учётная запись отключена'}</p><p>{readback.profile?.job_title??'Должность не указана'}</p>{readback.profile?<div className="profile-preview"><WorkplaceDetails workplace={readback.profile.workplace}/></div>:<p>Профиль не поддерживается</p>}<p>Руководитель: {readback.profile?.manager_id??'Не указан'}</p><p>Версия учётной записи: {readback.access_revision} · Профиля: {readback.profile?.revision??'недоступна'}</p></>:<p>Учётная запись с указанным логином не найдена.</p>}<p>Черновик сохранён. Пароль не доступен для сверки.</p>{readback?<Button onClick={loadSavedUser}>Загрузить серверную версию</Button>:draft?.change.user?.id===null?<Button onClick={restartUnconfirmedCreate}>Начать новую операцию создания</Button>:null}</>}
        </div>}
        {loading ? <Skeleton active/> : draft?.change.user && !forbidden ? previewMode ? <div className="employee-panel access-form">{previewBody}{actions}</div> : <>
            <UserAccessDrawer key={`${privateEpoch}:${entityID}`} value={draft.change.user} account={account} password={password} onPassword={value => {setPassword(value); userPatch({reset_password:!!value || draft.change.user!.id===null});}} onChange={userPatch} onDepartmentPending={setDepartmentPending} onClose={close} fieldError={error instanceof AccessFieldError ? error : undefined} catalog={catalog.data??[]} disabled={busy || !writable || catalog.isError}/>
            {actions}
        </> : null}
    </div>;
    if (rolePage) return <div className="pulse-stack pulse-system-page access-page role-page">
        <Button className="role-back" type="text" disabled={busy} onClick={previewMode ? backToEditor : close}>{previewMode ? 'К редактированию' : 'К списку ролей'}</Button>
        <h1 id="role-page-heading" tabIndex={-1}>{previewMode ? 'Проверка роли' : entityID === 'new' || params.get('copy') === '1' ? 'Создание роли' : 'Редактирование роли'}</h1>
        <div className="role-page-panel">
            {errorBlock}{catalogError}
            {loading ? <Skeleton active /> : draft?.change.role && !forbidden ? previewMode ? <>
                <strong>{draft.change.role.name}</strong>{previewBody}{actions}
            </> : roleRows ? <><RoleEditor value={draft.change.role} onChange={rolePatch} catalog={catalog.data ?? []} disabled={!writable || busy || catalog.isError} rows={roleRows} onRowsChange={editRoleRows} formError={error instanceof RoleFormError ? error : undefined} footer={actions} />{deletionWarning}</> : <Skeleton active /> : null}
        </div>
    </div>;
    return <div className="pulse-stack pulse-system-page access-page">
        <div className="pulse-page-heading"><h1>Управление доступом</h1><p>Роли и группы пользователей. Доступ к данным определяется подразделением пользователя.</p></div>
        {available.length > 1 && <div role="tablist" aria-label="Управление доступом" className="access-tabs">{available.map((t, index) => <Button key={t.key} id={`access-tab-${t.key}`} role="tab" aria-selected={tab === t.key} aria-controls={`access-panel-${t.key}`} tabIndex={tab === t.key ? 0 : -1} type={tab === t.key ? 'primary' : 'default'} onClick={() => { const next = new URLSearchParams(); next.set('tab', t.key); setParams(next); }} onKeyDown={event => {
            const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? available.length - 1 : event.key === 'ArrowRight' ? (index + 1) % available.length : event.key === 'ArrowLeft' ? (index + available.length - 1) % available.length : -1;
            if (nextIndex >= 0) { event.preventDefault(); const next = new URLSearchParams(); next.set('tab', available[nextIndex].key); setParams(next); document.getElementById(`access-tab-${available[nextIndex].key}`)?.focus(); }
        }}>{t.label}</Button>)}</div>}
        <section role="tabpanel" id={`access-panel-${tab}`} aria-labelledby={available.length > 1 ? `access-tab-${tab}` : undefined}>{tab === 'groups' ? <GroupsPanel open={id => open('groups', id)} /> : tab === 'roles' ? <RolesPanel open={(id, copy) => open('roles', id, copy)} /> : <Alert type="warning" message="Нет доступа к разделу" />}</section>
        <div className="pulse-system-callout"><strong>Роли задают действия. Подразделение задаёт область данных.</strong><p>Группы сохраняют ручной состав.</p></div>
        <Drawer closable={false} rootClassName="pulse-system-overlay access-overlay" title={previewMode ? 'Проверка изменений' : entity === 'users' ? 'Настройка пользователя' : 'Настройка группы'} width={`min(${previewMode ? 960 : entity === 'users' ? 600 : 760}px, 100vw)`} open={!!entity} onClose={close} keyboard={!busy} maskClosable={!busy} destroyOnClose footer={actions}>
            {errorBlock}
            {loading ? <Skeleton active /> : draft && !forbidden ? previewMode ? previewBody : <>
                {catalogError}
                {draft.change.user ? <UserAccessDrawer key={`${privateEpoch}:${entityID}`} value={draft.change.user} account={account} password={password} onPassword={value => { setPassword(value); userPatch({ reset_password: !!value || draft.change.user!.id === null }); }} onChange={userPatch} onDepartmentPending={setDepartmentPending} onClose={close} fieldError={error instanceof AccessFieldError ? error : undefined} catalog={catalog.data ?? []} /> : draft.change.group ? <GroupEditor fieldError={error instanceof AccessFieldError ? error : undefined} value={draft.change.group} onChange={groupPatch} disabled={!writable} baselineReady={baselineReady} onBaseline={ids => { setBaselineReady(true); groupPatch({ member_ids: ids }); }} /> : null}
                {deletionWarning}
            </> : null}
        </Drawer>
    </div>;
}
