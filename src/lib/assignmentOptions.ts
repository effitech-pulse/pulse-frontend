import { CancelledError } from '@tanstack/react-query';
import axios from 'axios';
import type { AccessPage, PageQuery } from '@/api/access';
export interface AssignmentOption {id:string;name:string}
export interface AssignmentPageParam {cursor?:string;graph_revision?:string}
export function assignmentErrorStatus(error:unknown):number|undefined {
 return axios.isAxiosError(error)?error.response?.status:error instanceof Error&&'status' in error?Number(error.status):undefined;
}
export function assignmentItems(pages:AccessPage<AssignmentOption>[]=[]):AssignmentOption[] {
 const items=new Map<string,AssignmentOption>();for(const page of pages)for(const item of page.items)if(!items.has(item.id))items.set(item.id,item);return [...items.values()];
}
/** Cursor/revision belongs to each query's pageParam, never to another search. */
export function assignmentOptionsQuery({kind,epoch,search,enabled,read,current=()=>true}:{kind:'roles'|'groups';epoch:number;search:string;enabled:boolean;read:(query:PageQuery,signal:AbortSignal)=>Promise<AccessPage<AssignmentOption>>;current?:()=>boolean}) {
 return {queryKey:['access','assignment-options',kind,epoch,enabled,search,5] as const,enabled,initialPageParam:{} as AssignmentPageParam,
  queryFn:async({pageParam,signal}:{pageParam:AssignmentPageParam;signal:AbortSignal})=>{
   if(!enabled||signal.aborted||!current())throw new CancelledError({silent:true});
   const page=await read({limit:5,search,cursor:pageParam.cursor,graph_revision:pageParam.graph_revision},signal);
   if(!enabled||signal.aborted||!current())throw new CancelledError({silent:true});
   if(pageParam.graph_revision!==undefined&&page.graph_revision!==pageParam.graph_revision)throw Object.assign(new Error('Список вариантов изменился'),{status:409});
   return page;
  },
  getNextPageParam:(last:AccessPage<AssignmentOption>,_pages:AccessPage<AssignmentOption>[],_lastParam:AssignmentPageParam,params:AssignmentPageParam[])=>last.next_cursor!==null&&!params.some(p=>p.cursor===last.next_cursor)?{cursor:last.next_cursor,graph_revision:last.graph_revision}:undefined,
  retry:false as const,refetchOnWindowFocus:false,refetchOnReconnect:false,gcTime:0,
 };
}
export function assignmentAtBottom(target:{scrollTop:number;scrollHeight:number;clientHeight:number}):boolean {return target.scrollHeight-target.scrollTop-target.clientHeight<=8;}
/** rc-select resets active index on appended options; restore hover activation, never selection. */
export function restoreAssignmentActive(popup:HTMLElement,items:AssignmentOption[],id:string):void {
 const index=items.findIndex(item=>item.id===id);if(index<0)return;
 const row=popup.querySelectorAll<HTMLElement>('.ant-select-item-option')[index];if(!row)return;
 const MouseEventType=row.ownerDocument.defaultView?.MouseEvent;
 if(MouseEventType)row.dispatchEvent(new MouseEventType('mousemove',{bubbles:true}));
 row.scrollIntoView({block:'nearest'});
}
