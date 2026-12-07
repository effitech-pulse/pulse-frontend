import type {EquipmentFinding,EquipmentView} from '@/api/equipmentDiagnostics';
import {formatSnapshotTime} from '@/lib/displayTime';
import acceptedPolicy from '@/lib/policies/equipment_policy_v1.json';
import {EQUIPMENT_POLICY_SHA} from '@/lib/equipmentDiagnostics';
import './EquipmentDiagnostics.css';
// Exact immutable version map: never substitute the current policy for an unknown SHA.
const policies=Object.freeze({[EQUIPMENT_POLICY_SHA]:acceptedPolicy});
const labels={OK:'Срабатываний нет',WARN:'Предупреждение',ALARM:'Критическое срабатывание',SKIP:'Не проверено'};
const shown=(n:number|null|undefined,unit='')=>n==null?'Не передано':`${String(n)}${unit?` ${unit}`:''}`;
function FindingEvidence({finding,known}:{finding:EquipmentFinding;known:boolean}) {
 const i=finding.insulation,v=finding.vfd,c=policies[EQUIPMENT_POLICY_SHA].rules_config;
 return <div className="pulse-equipment-evidence">
  {i?<><p>Минимум R: {shown(i.min_r_kohm,'кОм')}</p><small>Валидных R: {i.valid_r_rows} из {i.total_rows} · валидных I: {i.valid_i_rows} · max I: {shown(i.max_i_disbalance_percent,'%')}</small>
   {known?<small>Условия: R &lt; {c.insulation.alarm_below} кОм — критическое срабатывание; R &lt; {c.insulation.warn_below} кОм — предупреждение. Дисбаланс I &gt; {c.insulation.i_disbalance_warn_above} % — дополнительное свидетельство; необходим валидный R.</small>:null}</>:null}
  {v?<><p>max U: {shown(v.max_u_percent,'%')} · max фазовое отношение: {shown(v.max_phase_ratio)}</p>
   <small>Напряжение доступно: {v.voltage_available?'Да':'Нет'} · фазы доступны: {v.phase_available?'Да':'Нет'}. Валидных U: {v.valid_u_rows} из {v.total_rows} · фаз: {v.valid_phase_rows}</small>
   <small>U &gt; 10 %: {v.u_above_10_rows} из {v.total_rows} · доля {shown(v.frac_u_above_10)}; U &gt; 5 %: {v.u_above_5_rows} из {v.total_rows} · доля {shown(v.frac_u_above_5)}; фазы &gt; 0.10: {v.phase_above_0_10_rows} из {v.total_rows} · доля {shown(v.frac_phase_above_0_10)}</small>
   {known?<small>Условия: при доступном напряжении U &gt; {c.vfd.u_disbalance_alarm_above} % с долей &gt; {c.vfd.min_fraction_above} — критическое срабатывание; U &gt; {c.vfd.u_disbalance_warn_above} % или доступное фазовое отношение &gt; 0.10 с долей &gt; {c.vfd.min_fraction_above} — предупреждение.</small>:null}
   <small>Доли считаются по всем обработанным отсчётам, включая пропуски в знаменателе; это не вероятность и не доля времени.</small></>:null}
  {!known?<small>Порог для этой версии правила недоступен</small>:null}
 </div>;
}
/** Один сохранённый результат. Никаких запросов, вычисления severity или кэша между пользователями. */
export function EquipmentDiagnostics({view}:{view:EquipmentView}) {
 const d=view.diagnostics,q=d?.quality[0],reliable=d?.assessment_validity==='valid'&&q?.validity==='VALID';
 return <section className="pulse-equipment-container" aria-label="Диагностика оборудования и качество данных"><div className="pulse-equipment">
  <h2>Диагностика оборудования по правилам</h2>
  {d?<>
   <small>Окно: {formatSnapshotTime(d.identity.window_start).replace(/ МСК$/,'')} — {formatSnapshotTime(d.identity.window_end)}</small>
   {q?.validity==='INVALID'?<p className="pulse-equipment-notice">Недостоверные данные. Заключение по оборудованию недостоверно. Сохранённые свидетельства — ниже.</p>:null}
   {d.equipment.map((finding,index)=><div className="pulse-equipment-finding" key={finding.detector_id}>
    <div className="pulse-equipment-identity"><h3>{index===0?'Изоляция · правило №11':'ЧРЭП и сеть · правило №12'}</h3>
     <p className={reliable&&finding.assessment_validity==='valid'?(finding.severity==='ALARM'?'pulse-danger':finding.severity==='WARN'?'pulse-warning':undefined):undefined}>{finding.assessment_validity==='unavailable'?'Не проверено':labels[finding.severity]}{q?.validity==='INVALID'?' · недостоверно':!reliable?' · качество не подтверждено':''}</p>
    </div><FindingEvidence finding={finding} known={view.policyKnown}/>
   </div>)}
  </>:<p>Диагностика недоступна</p>}
  <h2>Качество данных</h2>
  <p>{q?.validity==='VALID'?'Проверка связи пройдена':q?.validity==='INVALID'?'Недостоверные данные':'Качество не определено'}</p>
  <small>Последнее окно до заполнения пропусков. Не подтверждает полноту всех каналов.</small>
  {d?<details><summary><img src="/equipment-disclosure.svg" alt="" width="16" height="16"/>Сведения о диагностике</summary><div className="pulse-equipment-provenance">
   <p>Источник: детерминированные правила · {d.source_kind}</p><p>Схема: {d.schema_version}</p><p>Детекторы: {d.equipment.map(f=>f.detector_id).join(' · ')}</p>
   <p>Policy: {d.policy_id} · SHA256: {d.policy_sha256}</p><p>Подготовка: {d.preprocessing_recipe_sha256}</p>
   <p>Input SHA: {d.identity.input_sha256} · {d.identity.input_kind}</p><p>Input snapshot: {d.identity.input_snapshot_id??'Не передан'}</p><p>Source SHA: {d.identity.source_manifest_sha256}</p>
   <p>Вычислено: {d.identity.computed_at} · as_of: {d.identity.as_of}</p><p>Номинальное окно: {d.identity.window_start} — {d.identity.window_end}</p>
   <p>Наблюдаемое окно: {d.sampling.observed_start??'Не передано'} — {d.sampling.observed_end??'Не передано'}</p>
   <p>Отсчётов: {d.sampling.total_rows} · знаменатель: {d.sampling.denominator} · интервал: {shown(d.sampling.min_interval_seconds,'с')} — {shown(d.sampling.max_interval_seconds,'с')}</p>
   <p>Связь: {q?.code} · записей: {shown(q?.record_rows)} · доля тишины: {shown(q?.silence_fraction)} · max разрыв: {shown(q?.max_gap_minutes,'мин')} · порог тишины: {shown(q?.silence_threshold_minutes,'мин')}</p>
   <p>Работа: {shown(q?.running_span_minutes,'мин')} · длительность: {shown(q?.span_minutes,'мин')}</p>
  </div></details>:null}
  <small>Правила описывают измеренные условия в этом окне. Это не прогноз отказа.</small>
 </div></section>;
}
