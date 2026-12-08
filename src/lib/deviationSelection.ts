import type { DeviationQuery } from '../api/deviations';
import type { OperatingSelection } from '../api/operatingReports';
import type { Well } from '../api/types';
import type { TableQuery } from './tableQuery';
import { operatingTimeKey, splitOperatingTableQuery } from './operatingReports.ts';
interface Option {value:string;label:string}
function validSelection(value: unknown): value is OperatingSelection {
 if(!value||typeof value!=='object')return false;
 const s=value as OperatingSelection;
 return ['well_ids','ngdu_ids','department_ids'].every(key=>Array.isArray(s[key as keyof OperatingSelection])&&(s[key as keyof OperatingSelection] as unknown[]).length<=10000&&(s[key as keyof OperatingSelection] as unknown[]).every(v=>typeof v==='string'&&/^-?\d+$/.test(v)))&&typeof s.search==='string'&&[...s.search].length<=200&&typeof s.include_archived==='boolean';
}
export function readDeviationQuery(search:string):DeviationQuery|null {
 try{const q=JSON.parse(new URLSearchParams(search).get('deviation_query')??'null');
 return q&&typeof q.as_of==='string'&&Number.isFinite(Date.parse(q.as_of))&&typeof q.pair_id==='string'&&validSelection(q.selection)&&['above','below'].includes(q.direction)&&['absolute','percent'].includes(q.mode)&&['all','checks','deviations'].includes(q.view)&&Number.isFinite(q.threshold)&&q.threshold>=0?q:null;
 }catch{return null;}
}
export function readDeviationFund(search:string):{selection:OperatingSelection;as_of?:string}|null {
 try{const params=new URLSearchParams(search.includes('?')?search.slice(search.indexOf('?')):search),fund=JSON.parse(params.get('deviation_fund')??'null');
 return fund&&validSelection(fund.selection)&&(!fund.as_of||typeof fund.as_of==='string'&&Number.isFinite(Date.parse(fund.as_of)))?fund:null;
 }catch{return null;}
}
export function deviationFundLinkProblem(table:TableQuery,asOf?:string):string|null {
 if(asOf){try{operatingTimeKey(asOf);}catch{return 'Отклонения: укажите корректный момент значений · RFC3339 с часовым поясом';}}
 const archive=table.filters.find(f=>f.field==='archived'&&f.op==='in');
 return archive?.op==='in'&&archive.values.length===1&&archive.values[0]===true?'Отклонения: сначала отключите условие «только архивные»':null;
}
export function deviationFundLink(table:TableQuery,asOf?:string):string|null {
 if(deviationFundLinkProblem(table,asOf))return null;
 const {selection}=splitOperatingTableQuery(table);
 const archive=table.filters.find(f=>f.field==='archived'&&f.op==='in');
 selection.include_archived=!(archive?.op==='in'&&archive.values.length===1&&archive.values[0]===false);
 return '?'+new URLSearchParams({view:'deviations',deviation_fund:JSON.stringify({selection,...(asOf?{as_of:asOf}:{})})});
}
/** Адрес вкладки отклонений: переносится только выбранное пользователем, иначе форма открывается с умолчаниями. */
export function deviationTabSearch(table:TableQuery,asOf?:string):string {
 const {selection}=splitOperatingTableQuery(table);
 const chosen=!!asOf||!!selection.search||[selection.well_ids,selection.ngdu_ids,selection.department_ids].some(ids=>ids.length>0)||table.filters.some(f=>f.field==='archived');
 return (chosen?deviationFundLink(table,asOf):null)??'?view=deviations';
}
/** Catalogue options come from accessible wells, never from a report page. */
export function deviationFundOptions(wells:Pick<Well,'id'|'well_number'|'ngdu'|'department'>[],ngdus:{id:number;name:string}[],departments:{id:number;name:string}[],selection:OperatingSelection){
 function retain(options:Option[],selected:string[],prefix:string){const seen=new Set(options.map(o=>o.value));return [...options,...selected.filter(id=>!seen.has(id)).map(value=>({value,label:`${prefix} ${value} · вне каталога`}))];}
 const safe=(value:number|string)=>typeof value==='string'||Number.isSafeInteger(value);
 function org(key:'ngdu'|'department',refs:{id:number;name:string}[],selected:string[]){const names=new Map(refs.map(r=>[String(r.id),r.name]));return retain([...new Set(wells.filter(w=>safe(w[key])).map(w=>String(w[key])))].map(value=>({value,label:names.get(value)??`ID ${value}`})),selected,'ID');}
 return {ngdus:org('ngdu',ngdus,selection.ngdu_ids),departments:org('department',departments,selection.department_ids),wells:retain(wells.filter(w=>safe(w.id)).map(w=>({value:String(w.id),label:`${w.well_number??'—'} · ID Pulse ${w.id}`})),selection.well_ids,'ID Pulse')};
}
