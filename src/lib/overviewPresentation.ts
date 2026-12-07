import type {MlDisplayWell} from '../api/ml';
export function overviewResultLabel(row:MlDisplayWell):string {
 if(row.status==='insufficient')return 'Недостаточно данных';
 if(row.status==='error')return 'Ошибка обработки';
 if(row.status==='archived')return 'В архиве';
 if(row.status==='inactive')return 'Неактивна';
 return row.tier==='alert'?'Тревога':row.tier==='watch'?'Наблюдение':'Рассчитано';
}
export function overviewResultColor(row:MlDisplayWell):'red'|'gold'|undefined {
 return row.tier==='alert'?'red':row.tier==='watch'?'gold':undefined;
}
export function overviewReason(row:MlDisplayWell):string {
 if(row.rule_findings.length)return row.rule_findings.join(' · ');
 if(row.status==='insufficient')return 'Недостаточно данных для оценки';
 if(row.status==='error')return 'Результат не сформирован';
 return row.windows_total!==null?`${row.windows_fired??'—'} из ${row.windows_total} окон выше порога`:row.reason_code??'Сохранённый результат';
}

/** Findings describe deterministic rules, independently of the model risk. */
export function ruleFindingsCaption(row: Pick<MlDisplayWell, 'rule_findings'>): string | null {
 return row.rule_findings.length ? 'Сработавшие правила' : null;
}
