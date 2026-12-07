import type {UATask} from '../api/ua.ts';
import {uaID,uaURL} from './uaLinks.ts';
export function taskWellSummary(task:UATask):string {const wells=task.wells??[];if(!wells.length)return 'Без привязки к скважинам';return `${wells.length} ${wells.length===1?'скважина':wells.length<5?'скважины':'скважин'} · ${wells.slice(0,2).map(w=>w.number===null?`ID Pulse ${w.well_id}`:`№ ${w.number}`).join(', ')}${wells.length>2?`, +${wells.length-2}`:''}`;}
/** Current permitted member metadata only; immutable history deliberately has no such field. */
export function taskLocationLabels(task:UATask):string[] {if(!task.wells?.length)return ['Без привязки к скважинам'];if(!task.well_locations)return ['Сведения об области недоступны'];const rows=new Map<string,string>();for(const l of task.well_locations){const key=l.ngdu_id+':'+l.department_id;rows.set(key,`${l.ngdu_name??`НГДУ · ID ${l.ngdu_id}`} · ${l.department_name??`Цех · ID ${l.department_id}`}`);}return [...rows.values()];}
export function taskLocationSummary(task:UATask):string {const labels=taskLocationLabels(task);if(labels.length===1)return labels[0];const ngdus=new Set(task.well_locations?.map(l=>l.ngdu_id));return `${ngdus.size} НГДУ · ${labels.length} областей по текущим скважинам`;}
export function taskInitials(name:string|undefined|null){return name?.trim().split(/\s+/).slice(0,2).map(s=>[...s][0]).join('')||'—';}

export const taskConclusionLabels={confirmed:'Сигнал подтверждён',not_confirmed:'Сигнал не подтверждён',inconclusive:'Недостаточно данных'};
export function taskSourceLabel(task:UATask):string {return task.source_kind==='model_alert'?'Модель':'Вручную';}
export function taskPriorityLabel(task:UATask):string {return task.priority==='high'?'Высокий':'Обычный';}
export function taskMetadata(task:UATask):string {return `${taskSourceLabel(task)} · ${taskPriorityLabel(task)} приоритет`;}
export function taskAssigneeLabel(task:UATask):string {return task.assignment_required?'Требуется назначение':task.assignee?.display_name??'Ответственный недоступен';}
/** Only the immutable initial tuple in the permitted single-well task can be opened. */
export function taskModelSourceLink(task:UATask):string|null {const source=task.source;if(task.source_kind!=='model_alert'||source?.availability!=='available'||task.wells.length!==1||!source.first_alert_id||!source.first_run_id)return null;try{return uaURL('/wells/'+uaID(task.wells[0].well_id)+'/alerts/'+uaID(source.first_alert_id),{run_id:uaID(source.first_run_id)});}catch{return null;}}
