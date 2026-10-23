import {apiClient} from './client';
import {parseAnalyticsJSON} from '../lib/analyticsDefinition.ts';
import type {BoardList, BoardResponse, Capabilities, Catalog, CreateRequest, DeleteRequest, MutationReceipt, OptionRequest, OptionResponse, PreviewRequest, QueryResult, SavedQueryRequest, UpdateRequest} from './analyticsBoardTypes.ts';
const root='/api/v1/analytics';
const config=(signal?:AbortSignal)=>({signal,transformResponse:[parseAnalyticsJSON]});
const path=(id:string)=>`${root}/boards/${encodeURIComponent(id)}`;
export const analyticsBoardsApi={
 capabilities:async(signal?:AbortSignal)=>(await apiClient.get<Capabilities>(`${root}/capabilities`,config(signal))).data,
 catalog:async(signal?:AbortSignal)=>(await apiClient.get<Catalog>(`${root}/catalog`,config(signal))).data,
 options:async(request:OptionRequest,signal?:AbortSignal)=>(await apiClient.post<OptionResponse>(`${root}/catalog/options`,request,config(signal))).data,
 list:async(page:{limit?:number; cursor?:string}={},signal?:AbortSignal)=>(await apiClient.get<BoardList>(`${root}/boards`,{...config(signal),params:page})).data,
 read:async(id:string,signal?:AbortSignal)=>(await apiClient.get<BoardResponse>(path(id),config(signal))).data,
 create:async(request:CreateRequest,signal?:AbortSignal)=>(await apiClient.post<MutationReceipt>(`${root}/boards`,request,config(signal))).data,
 update:async(id:string,request:UpdateRequest,signal?:AbortSignal)=>(await apiClient.put<MutationReceipt>(path(id),request,config(signal))).data,
 remove:async(id:string,request:DeleteRequest,signal?:AbortSignal)=>(await apiClient.delete<MutationReceipt>(path(id),{...config(signal),data:request})).data,
 preview:async(request:PreviewRequest,signal?:AbortSignal)=>(await apiClient.post<QueryResult>(`${root}/queries/preview`,request,config(signal))).data,
 queryWidget:async(id:string,wid:string,request:SavedQueryRequest,signal?:AbortSignal)=>(await apiClient.post<QueryResult>(`${path(id)}/widgets/${encodeURIComponent(wid)}/query`,request,config(signal))).data,
};
