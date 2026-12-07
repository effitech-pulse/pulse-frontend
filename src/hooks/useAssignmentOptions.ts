import { useEffect, useMemo, useRef, useState } from 'react';
import { CancelledError, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { managementApi } from '@/api/access';
import { useAuth } from '@/auth/AuthProvider';
import { assignmentErrorStatus, assignmentItems, assignmentOptionsQuery } from '@/lib/assignmentOptions';

/** Dedicated options reader; selection values and readonly fields are outside this hook. */
export function useAssignmentOptions(kind:'roles'|'groups',disabled:boolean) {
 const {can,privateEpoch,privateBlocked,capturePrivate}=useAuth();const client=useQueryClient();
 const allowed=!disabled&&!privateBlocked&&can(kind==='roles'?'roles.read':'groups.read');
 const [input,setInput]=useState(''),[search,setSearch]=useState(''),[composing,setComposing]=useState(false);
 const [forbiddenIdentity,setForbidden]=useState<string>();const accessIdentity=`${kind}:${privateEpoch}`;
 const forbidden=forbiddenIdentity===accessIdentity;
 const ready=input===search&&!composing;
 const latest=useRef({kind,privateEpoch,allowed,input,composing});latest.current={kind,privateEpoch,allowed,input,composing};
 const options=assignmentOptionsQuery({kind,epoch:privateEpoch,search,enabled:allowed&&ready&&!forbidden,read:async(query,signal)=>{
  const ticket=capturePrivate?.();const page=await (kind==='roles'?managementApi.roles:managementApi.groups)(query,signal);
  if(ticket&&!ticket.current())throw new CancelledError({silent:true});return page;
 },current:()=>latest.current.kind===kind&&latest.current.privateEpoch===privateEpoch&&latest.current.allowed&&latest.current.input===search&&!latest.current.composing});
 const query=useInfiniteQuery(options);const status=assignmentErrorStatus(query.error);
 const key=JSON.stringify(options.queryKey);const inFlight=useRef<{key:string}|null>(null);const failed=useRef<string>();
 useEffect(()=>{if(composing)return;const timer=setTimeout(()=>setSearch(input),250);return()=>clearTimeout(timer);},[input,composing]);
 useEffect(()=>()=>{void client.cancelQueries({queryKey:options.queryKey,exact:true});},[client,kind,privateEpoch,search,allowed,ready,forbidden]);
 useEffect(()=>{if(!allowed)setForbidden(undefined);},[allowed]);
 useEffect(()=>{if(status===403&&!forbidden){setForbidden(accessIdentity);client.removeQueries({queryKey:options.queryKey,exact:true});}},[status,forbidden,accessIdentity,client,key]);
 const setSearchInput=(value:string)=>{if(value===input)return;void client.cancelQueries({queryKey:options.queryKey,exact:true});failed.current=undefined;setInput(value);};
 const compose=(value:boolean)=>{if(value)void client.cancelQueries({queryKey:options.queryKey,exact:true});setComposing(value);};
 const loadMore=(explicit=false)=>{
  if(!allowed||!ready||forbidden||status===403||status===409||!query.hasNextPage||query.isFetching||inFlight.current?.key===key||(!explicit&&(query.isError||failed.current===key)))return;
  const token={key};inFlight.current=token;
  return query.fetchNextPage({cancelRefetch:false}).then(result=>{if(inFlight.current===token&&result.isError)failed.current=key;return !result.isError;}).finally(()=>{if(inFlight.current===token)inFlight.current=null;});
 };
 const retry=async()=>{
  if(!allowed||!ready||forbidden||status===403)return false;failed.current=undefined;
  if(status===409){await client.resetQueries({queryKey:options.queryKey,exact:true});return client.getQueryState(options.queryKey)?.status==='success';}
  if(query.isFetchNextPageError)return (await loadMore(true))??false;
  return !(await query.refetch({cancelRefetch:false})).isError;
 };
 const visible=allowed&&ready&&!forbidden&&status!==403&&status!==409;
 const items=useMemo(()=>visible?assignmentItems(query.data?.pages):[],[visible,query.data?.pages]);
 return {items,search:input,setSearch:setSearchInput,compose,allowed,forbidden:forbidden||status===403,
  isPending:!ready||query.isPending,isFetching:query.isFetching,isFetchingNextPage:query.isFetchingNextPage,
  isError:query.isError,error:query.error,status,hasMore:visible&&!!query.hasNextPage,loadMore:()=>loadMore(),retry,
  labelIdentity:accessIdentity,labelsAllowed:allowed&&!forbidden&&status!==403,
 };
}
