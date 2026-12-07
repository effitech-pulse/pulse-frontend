import type { MlRun } from '../api/ml';
export type RunState = 'queued'|'running'|'success'|'failed'|'unknown';
export const runStateLabels:Record<RunState,string>={queued:'В очереди',running:'Выполняется',success:'Успешно',failed:'Ошибка',unknown:'Состояние неизвестно'};
export function runState(run:MlRun):RunState {
 if(run.state!==undefined)return ['queued','running','success','failed'].includes(run.state)?run.state:'unknown';
 return run.status==='done'?'success':run.status==='error'?'failed':run.status==='running'?'running':run.status==='queued'?'queued':'unknown';
}
export function runStartedAt(run:MlRun):string|null {
 return runState(run)==='queued'?null:run.execution_started_at!==undefined?run.execution_started_at:run.started_at;
}
export function runDuration(run:MlRun,now=Date.now()):number|null {
 const state=runState(run),start=runStartedAt(run);
 if(!start||state==='queued'||state==='unknown')return null;
 const duration=(state==='running'?now:Date.parse(run.finished_at??''))-Date.parse(start);
 return Number.isFinite(duration)&&duration>=0?duration:null;
}
export function formatRunDuration(duration:number|null):string {
 if(duration===null)return '—';
 const seconds=Math.floor(duration/1000),hours=Math.floor(seconds/3600);
 return `${hours?`${hours}:`:''}${String(Math.floor(seconds/60)%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
}
export function runResultLocation(run:MlRun):string|null {
 return runState(run)==='success'&&typeof run.snapshot_id==='string'&&run.snapshot_id.length>0&&Number.isSafeInteger(run.id)&&run.id>0?`/calculation-runs?run_id=${run.id}`:null;
}
export function runResultSummary(run:MlRun):string {
 const state=runState(run);
 return state==='queued'?'Ожидает запуска':state==='running'?'Обрабатываются данные':state==='failed'?'Не удалось выполнить расчёт':state==='success'?`${run.wells_scored??'—'} скважин с оценкой · ${run.alerts_count??'—'} тревог`:'Состояние недоступно';
}
