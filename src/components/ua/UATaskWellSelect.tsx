import {Alert,Button,Select,Spin} from 'antd';
import {useCallback,useEffect,useRef,useState} from 'react';
import {uaApi,type UAEmployee,type UAPage,type UATaskWellOption,type UAWell} from '../../api/ua';
import {useAuth} from '../../auth/AuthProvider';
import {useUA,useUARetrySeconds} from '../../hooks/useUA';
import {uaError,type UAError,type UAReadScope} from '../../lib/uaController';

/** Each query has an abort/identity fence; selected values are owned by the form. */
export function useUADirectory<T>(load:(search:string,cursor:string|undefined,signal:AbortSignal)=>Promise<UAPage<T>>,identity:(item:T)=>string,context:string,enabled=true,scope:UAReadScope='employees'){
 const ua=useUA(),retrySeconds=useUARetrySeconds(scope),auth=useAuth(),loader=useRef(load),key=useRef(identity);loader.current=load;key.current=identity;
 const [query,setQuery]=useState(''),[search,setSearch]=useState(''),[searchRevision,setSearchRevision]=useState(0),[composing,setComposing]=useState(false),[items,setItems]=useState<T[]>([]),[next,setNext]=useState<string|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState<UAError|null>(null);
 const searchInitialized=useRef(false),abort=useRef<AbortController>(),sequence=useRef(0),cursor=useRef<string|null>(null),pageBusy=useRef(false);
 const cancel=()=>{sequence.current++;abort.current?.abort();pageBusy.current=false;};
 const request=useCallback(async(append=false)=>{if(!enabled||pageBusy.current)return;if(!ua.controller.canRead(scope)){setError(ua.controller.readError(scope));setLoading(false);return;}const after=append?cursor.current??undefined:undefined;if(append&&!after)return;cancel();const seq=sequence.current,controller=new AbortController(),ticket=auth.capturePrivate();abort.current=controller;pageBusy.current=true;setLoading(true);setError(null);if(!append){setItems([]);setNext(null);cursor.current=null;}
 const current=()=>seq===sequence.current&&!controller.signal.aborted&&ticket.current();
 try{if(!await ua.controller.verifySession()){if(current())setError({status:0,message:'Не удалось проверить сеанс. Повторите проверку доступа.',retryAfter:0,restart:false});return;}if(!current())return;const page=await loader.current(search,after,controller.signal);if(current()){setItems(old=>append?[...old,...page.items.filter(v=>!old.some(x=>key.current(x)===key.current(v)))]:page.items);cursor.current=page.next_cursor;setNext(page.next_cursor);}}
 catch(e){if(current()){const problem=uaError(e);ua.controller.recordReadError(scope,problem,ticket);setError(problem);}}finally{if(current()){pageBusy.current=false;setLoading(false);}}
 },[context,search,searchRevision,enabled,ua.controller,auth.privateEpoch,scope]);
 useEffect(()=>{cancel();setItems([]);setNext(null);cursor.current=null;setLoading(false);setError(null);if(!enabled)return;void request();return cancel;},[request]);
 useEffect(()=>{if(!searchInitialized.current){searchInitialized.current=true;return;}if(composing)return;const timer=window.setTimeout(()=>{setSearch(query.trim());setSearchRevision(v=>v+1);},250);return()=>window.clearTimeout(timer);},[query,composing]);
 const onSearch=(value:string)=>{cancel();setLoading(false);setQuery([...value].slice(0,100).join(''));};
 return {items,next,loading,error,retrySeconds,onSearch,onCompositionStart:()=>{cancel();setComposing(true);},onCompositionEnd:()=>setComposing(false),more:()=>void request(true),retry:()=>void request(!!cursor.current&&!error?.restart)};
}
export const uaWellLabel=(well:UAWell)=>`${well.number===null?'':`№ ${well.number} · `}ID Pulse ${well.well_id}`;
export function UATaskWellSelect({value=[],onChange,visibility,assigneeID,initial=[],id,disabled=false}:{value?:string[];onChange?:(ids:string[])=>void;visibility:'personal'|'managed';assigneeID?:string;initial?:UAWell[];id?:string;disabled?:boolean}){
 const enabled=visibility==='personal'||!!assigneeID;
 const d=useUADirectory<UATaskWellOption>((search,cursor,signal)=>uaApi.taskWells({visibility,assignee_id:visibility==='managed'?assigneeID:undefined,search:search||undefined,cursor},signal),v=>v.well_id,visibility+':'+(assigneeID??''),enabled,'task-wells');
 const labels=useRef(new Map(initial.map(w=>[w.well_id,uaWellLabel(w)])));for(const w of d.items)labels.current.set(w.well_id,uaWellLabel(w));
 const previousAssignee=useRef(assigneeID),[changed,setChanged]=useState(false);useEffect(()=>{if(previousAssignee.current!==assigneeID&&value.length)setChanged(true);previousAssignee.current=assigneeID;},[assigneeID]);
 const options=d.items.map(w=>({value:w.well_id,label:uaWellLabel(w),disabled:value.length>=100&&!value.includes(w.well_id),title:uaWellLabel(w),description:[w.ngdu_name,w.department_name,w.archived?'В архиве':null,!w.active?'Неактивна':null].filter(Boolean).join(' · ')}));

 return <div className="ua-stack" onCompositionStart={d.onCompositionStart} onCompositionEnd={d.onCompositionEnd}>
 <Select id={id} aria-label="Скважины" mode="multiple" showSearch filterOption={false} labelInValue value={value.map(id=>({value:id,label:labels.current.get(id)??`ID Pulse ${id}`}))} onChange={values=>{if(values.length<=100)onChange?.(values.map(v=>v.value));}} disabled={!enabled||disabled} placeholder={enabled?'Поиск по номеру или ID Pulse':'Сначала выберите исполнителя'} options={options} optionRender={o=><div className="ua-well-option"><div>{o.data.label}</div><small>{o.data.description}</small></div>} onSearch={d.onSearch} listHeight={220} maxTagCount={3} loading={d.loading} getPopupContainer={node=>node.closest('.ant-modal-content') as HTMLElement??document.body} onPopupScroll={e=>{const el=e.currentTarget;if(el.scrollTop+el.clientHeight>=el.scrollHeight-32&&d.next&&!d.loading&&!d.error)d.more();}} onInputKeyDown={e=>{if(e.key==='ArrowDown'&&d.next&&!d.loading&&!d.error)d.more();}} notFoundContent={d.loading?<Spin size="small"/>:d.error?'Не удалось загрузить каталог':'Нет доступных скважин по запросу'} dropdownRender={menu=><>{menu}{d.error&&<Button disabled={d.retrySeconds>0} onClick={d.retry}>{d.retrySeconds?`Повтор через ${d.retrySeconds} сек.`:'Повторить загрузку'}</Button>}{d.next&&!d.error&&<Button disabled={d.loading} onClick={d.more}>Загрузить ещё</Button>}</>}/>
 <p className="ua-meta">Выбрано {value.length} из 100. Общее задание с единым завершением.</p>
 {changed&&<Alert type="warning" message="Ответственный изменён. Проверьте прежний состав скважин. При сохранении сервер проверит доступ ко всему составу."/>}
 {d.error&&<Alert type="warning" message={d.error.message}/>}
 {!!value.length&&<details><summary>Выбранные скважины ({value.length})</summary><ul className="ua-selected-wells">{value.map(id=><li key={id}>{labels.current.get(id)??`ID Pulse ${id}`}<Button type="text" aria-label={`Убрать скважину ${id}`} disabled={disabled} onClick={()=>onChange?.(value.filter(v=>v!==id))}>Убрать</Button></li>)}</ul></details>}
 </div>;
}
export function UAAssigneeSelect({value,onChange,initial=[],id,disabled=false}:{value?:string;onChange?:(id:string)=>void;initial?:UAEmployee[];id?:string;disabled?:boolean}){
 const d=useUADirectory<UAEmployee>((search,cursor,signal)=>uaApi.employees('assign',cursor,signal,search||undefined),e=>e.account_id,'assign');
 const labels=useRef(new Map(initial.map(e=>[e.account_id,e.display_name])));for(const e of d.items)labels.current.set(e.account_id,e.display_name);
 return <div className="ua-stack" onCompositionStart={d.onCompositionStart} onCompositionEnd={d.onCompositionEnd}><Select id={id} disabled={disabled} aria-label="Ответственный" showSearch filterOption={false} labelInValue value={value?{value,label:labels.current.get(value)??`ID Pulse ${value}`}:undefined} onChange={v=>onChange?.(v.value)} onSearch={d.onSearch} loading={d.loading} options={d.items.filter(e=>e.active).map(e=>({value:e.account_id,label:`${e.display_name} · ID Pulse ${e.account_id}`}))} placeholder="Поиск по доступным сотрудникам" listHeight={220} getPopupContainer={node=>node.closest('.ant-modal-content') as HTMLElement??document.body} onPopupScroll={e=>{const el=e.currentTarget;if(el.scrollTop+el.clientHeight>=el.scrollHeight-32&&d.next&&!d.loading&&!d.error)d.more();}} notFoundContent={d.loading?<Spin size="small"/>:d.error?'Ошибка загрузки':'Нет доступных сотрудников'} dropdownRender={menu=><>{menu}{d.error&&<Button disabled={d.retrySeconds>0} onClick={d.retry}>{d.retrySeconds?`Повтор через ${d.retrySeconds} сек.`:'Повторить'}</Button>}{d.next&&!d.error&&<Button onClick={d.more} disabled={d.loading}>Загрузить ещё</Button>}</>}/>{d.error&&<Alert type="warning" message={d.error.message}/>}</div>;
}
