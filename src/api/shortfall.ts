import {apiClient} from './client';
import {validateShortfall,type ShortfallQuery} from '../lib/shortfall';
export async function readShortfall(query:ShortfallQuery,signal?:AbortSignal){const response=await apiClient.get<unknown>('/api/v1/fund/daily-shortfall',{params:query,signal});return validateShortfall(response.data,query);}
