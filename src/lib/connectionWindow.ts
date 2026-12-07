/** A check of the last calculation window, independent of risk and current connectivity. */
export function connectionWindowLabel(ok: boolean | null | undefined): string {
 return ok === true ? 'Признаков потери связи не обнаружено' : ok === false ? 'Обнаружены признаки потери связи в окне' : 'Нет результата проверки связи';
}
export const CONNECTION_WINDOW_HELP = 'По исходным записям до заполнения пропусков. Проверка относится к последнему окну расчёта; текущая связь, полнота каналов и качество модели оцениваются отдельно';
export function connectionWindowSummary(rows: readonly {data_ok?: boolean | null}[]): string {
 const checked = rows.filter(row => typeof row.data_ok === 'boolean');
 return `${checked.filter(row => row.data_ok === false).length} из ${checked.length} проверенных окон с признаками потери связи; без результата проверки: ${rows.length - checked.length}`;
}
