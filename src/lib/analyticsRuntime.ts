import type {AnalyticsScope, Predicate, Runtime, Sort, Target, WidgetDefinition} from '../api/analyticsBoardTypes.ts';
import {analyticsCanonical} from './analyticsSubmission.ts';
export const targetKey=(target:Target)=>`${target.kind}:${target.id}`;
export interface EffectiveRuntime {where:Predicate[]; having:Predicate[]; filters:Predicate[]; sorts:Sort[]}
/** Resolve controls for presentation only. The server independently enforces saved policy. */
export function resolveRuntime(widget:WidgetDefinition,runtime:Runtime):EffectiveRuntime {
 const permissions=new Map(widget.interactions.map(i=>[targetKey(i.target),i]));
 const filters=new Map<string,Predicate>();
 for(const i of widget.interactions)if(i.default_filter!=null)filters.set(targetKey(i.target),{target:i.target,filter:i.default_filter});
 const seen=new Set<string>();
 for(const p of runtime.filters){const key=targetKey(p.target);if(seen.has(key))throw new Error('invalid_filter');seen.add(key);const permission=permissions.get(key);
  if(!permission)throw new Error('invalid_filter');
  if(!permission.can_filter){if(p.filter===null)continue;throw new Error('invalid_filter');}
  if(p.filter===null)filters.delete(key);else filters.set(key,p as Predicate);
 }
 const sorts=runtime.sorts===undefined?widget.default_sort:runtime.sorts;
 if(runtime.sorts!==undefined){const seenSorts=new Set<string>();for(const s of sorts){const key=targetKey(s.target);if(!permissions.get(key)?.can_sort||seenSorts.has(key))throw new Error('invalid_sort');seenSorts.add(key);}}
 return structuredClone({where:widget.query.where,having:widget.query.having,filters:[...filters.values()],sorts});
}
export function analyticsKey(scope:AnalyticsScope,branch:string,identity:unknown={}) {
 return ['analytics',scope.epoch,scope.namespace,scope.scope_revision,scope.catalog_revision,branch,analyticsCanonical(identity)] as const;
}
export function analyticsAbort():DOMException{return new DOMException('Stale analytics request','AbortError');}
/** One queue per private analytics session, shared by every mounted widget/preview. */
export class AnalyticsRequestQueue {
 private active=0;
 private waiting=new Set<()=>void>();
 async run<T>(work:()=>Promise<T>,signal:AbortSignal):Promise<T>{
  // React StrictMode can tear down and resubscribe in the same task.
  // Let cancellation win before dispatching an abandoned HTTP request.
  await Promise.resolve();
  if(signal.aborted)throw analyticsAbort();
  if(this.active>=4)await new Promise<void>((resolve,reject)=>{
   const wake=()=>{if(this.active>=4)return;this.waiting.delete(wake);signal.removeEventListener('abort',abort);this.active++;resolve();};
   const abort=()=>{this.waiting.delete(wake);reject(analyticsAbort());};
   this.waiting.add(wake);signal.addEventListener('abort',abort,{once:true});
  });else this.active++;
  try{if(signal.aborted)throw analyticsAbort();const value=await work();if(signal.aborted)throw analyticsAbort();return value;}
  finally{this.active--;for(const wake of this.waiting){if(this.active>=4)break;wake();}}
 }
}
export async function analyticsDebounce(signal:AbortSignal,ms=400):Promise<void>{
 if(signal.aborted)throw analyticsAbort();
 await new Promise<void>((resolve,reject)=>{const abort=()=>{clearTimeout(timer);reject(analyticsAbort());};const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},ms);signal.addEventListener('abort',abort,{once:true});});
}
