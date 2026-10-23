/** Stable serialization for cache identity and immutable mutation payload identity. */
export function analyticsCanonical(value:unknown):string {
 if(value===undefined)return 'null';
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return `[${value.map(analyticsCanonical).join(',')}]`;
 return `{${Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${JSON.stringify(k)}:${analyticsCanonical(v)}`).join(',')}}`;
}
export type MutationRequest<T extends object = object> = T & {request_id:string};
/** Reset is an explicit new operation, never a recovery action for a network error or 409. */
export class StableAnalyticsSubmission {
 private operation?:string;
 private identity?:string;
 private prepared?:object;
 private pending?:Promise<unknown>;
 prepare<T extends object>(operation:string,payload:T):MutationRequest<T>{
  const identity=analyticsCanonical(payload);
  if(this.prepared){if(operation!==this.operation||identity!==this.identity)throw new Error('new_operation_required');return structuredClone(this.prepared) as MutationRequest<T>;}
  this.operation=operation;this.identity=identity;
  this.prepared={...structuredClone(payload),request_id:crypto.randomUUID()};
  return structuredClone(this.prepared) as MutationRequest<T>;
 }
 submit<T extends object,R>(operation:string,payload:T,send:(request:MutationRequest<T>)=>Promise<R>):Promise<R>{
  const request=this.prepare(operation,payload);
  if(this.pending)return this.pending as Promise<R>;
  // Send synchronously so even a same-tick double click observes the in-flight operation.
  const pending=send(request);this.pending=pending;
  void pending.finally(()=>{if(this.pending===pending)this.pending=undefined;}).catch(()=>{});
  return pending;
 }
 reset(){if(this.pending)throw new Error('operation_in_flight');this.operation=undefined;this.identity=undefined;this.prepared=undefined;}
}
