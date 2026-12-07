import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Card,Checkbox,Space} from 'antd';
import type {WorkDiff,WorkPreview,WorkRecord,WorkReceipt} from '../../api/workRecords';
import {PASSPORT_PRESERVED,workContentLabels,workKindLabels,workPreviewRows} from '../../lib/workRecordDraft';
import {createEmptyTableQuery} from '../../lib/tableQuery';
import {PulseTable} from '../common/PulseTable';
import {PassportFullDiff} from '../equipment/EquipmentPassportDiff';
import {slotLabel} from '../../lib/equipmentPassportDraft';
export function workValue(field:string,value:unknown):string{
 if(value==null)return 'Не указано';if(field==='kind')return workKindLabels[value as keyof typeof workKindLabels]??String(value);
 if(field==='input_channel')return value==='excel'?'Excel':'Вручную';
 if(field==='origin')return value==='passport_replace'?'Из паспортной замены':value==='work_record'?'Из журнала работ':String(value);
 if(field==='state')return value==='voided'?'Аннулирована':'Внесена';
 if(field==='effect')return ({none:'Архивный факт · паспорт не изменён',existing_installation:'Связь с установкой',existing_replacement:'Связь с заменой',applied_replacement:'Замена применена в паспорте'} as Record<string,string>)[String(value)]??String(value);
 if((field==='started_on'||field==='completed_on')&&typeof value==='string')return value.split('-').reverse().join('.');
 return typeof value==='object'?JSON.stringify(value):String(value);
}
export function WorkRecordDetails({record}:{record:WorkRecord}){
 return <><dl className="passport-values">{Object.entries(workContentLabels).filter(([field])=>!['source_namespace','source_record_key','revision','origin','input_channel'].includes(field)).map(([field,label])=><div key={field}><dt>{label}</dt><dd>{workValue(field,record[field as keyof WorkRecord])}</dd></div>)}</dl>
 {record.equipment_redacted?<Alert type="info" message="Сведения об оборудовании недоступны"/>:record.equipment?<><h4>Оборудование · {slotLabel[record.equipment.slot]}</h4><dl className="passport-metadata">{Object.entries(record.equipment).filter(([key])=>!['slot','applied_snapshot'].includes(key)).map(([key,value])=><div key={key}><dt>{({old_model:'Снято · модель',old_serial:'Снято · серийный номер',new_model:'Установлено · модель',new_serial:'Установлено · серийный номер',target_installation_id:'Связанная установка',old_installation_id:'Снятая установка',new_installation_id:'Новая установка',passport_event_id:'Паспортное событие'} as Record<string,string>)[key]??key}</dt><dd>{value??'Не указано'}</dd></div>)}</dl>{record.equipment.applied_snapshot?<details><summary>Снимок исходной замены</summary><PassportFullDiff diff={record.equipment.applied_snapshot}/></details>:null}</>:null}
 <details><summary>Источник и сведения операции</summary><dl className="passport-metadata">{['source_namespace','source_record_key','revision','origin','input_channel'].map(field=><div key={field}><dt>{workContentLabels[field]}</dt><dd>{workValue(field,record[field as keyof WorkRecord])}</dd></div>)}</dl></details>
 {record.state==='voided'&&record.effect!=='none'?<Alert type="warning" message={PASSPORT_PRESERVED}/>:null}
 </>;
}
export function WorkFullDiff({diff}:{diff:WorkDiff}){
 return <section><h4>{diff.row_key} · ID Pulse {diff.after.well_id}</h4><div className="passport-diff-fields">{Object.entries(workContentLabels).map(([field,label])=><div className="passport-diff-field" key={field}><strong>{label}</strong><div>Было: {diff.before?workValue(field,diff.before[field as keyof WorkRecord]):'Не было'}</div><div>Станет: {workValue(field,diff.after[field as keyof WorkRecord])}</div></div>)}</div>
 {diff.before?.equipment||diff.after.equipment?<div className="work-two-columns"><section><h4>Оборудование · было</h4>{diff.before?<WorkEquipmentDetails record={diff.before}/>:<p>Не было</p>}</section><section><h4>Оборудование · станет</h4><WorkEquipmentDetails record={diff.after}/>{diff.after.equipment?.applied_snapshot?<details><summary>Снимок исходной замены</summary><PassportFullDiff diff={diff.after.equipment.applied_snapshot}/></details>:null}</section></div>:diff.after.equipment_redacted?<p>Сведения об оборудовании недоступны</p>:null}</section>;
}
function WorkEquipmentDetails({record}:{record:WorkRecord}){return record.equipment_redacted?<p>Сведения об оборудовании недоступны</p>:<dl className="passport-values">{Object.entries(record.equipment??{}).filter(([key])=>key!=='applied_snapshot').map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value??'Не указано'}</dd></div>)}</dl>;}
export function WorkRecordReceipt({receipt,onBack}:{receipt:WorkReceipt;onBack:()=>void}){
 const heading=useRef<HTMLHeadingElement>(null);useEffect(()=>heading.current?.focus(),[receipt.id]);
 return <Card className="passport-surface"><h3 ref={heading} tabIndex={-1}>Квитанция операции {receipt.id}</h3><p>{receipt.changed_count===0?'Завершено без изменений':'Изменения сохранены'} · {receipt.changed_count} изменений · {receipt.unchanged_count} без изменений</p>
 <dl className="passport-metadata"><dt>Автор внесения</dt><dd>{receipt.actor.name} · {receipt.actor.account_id}</dd><dt>Время записи</dt><dd>{receipt.recorded_at}</dd><dt>Способ внесения</dt><dd>{receipt.input_channel==='excel'?'Excel':'Вручную'}</dd><dt>Request ID</dt><dd>{receipt.request_id}</dd></dl>
 {receipt.rows.map(row=><section key={row.row_key}><h4>{row.row_key} · Работа {row.work.id} · редакция {row.work.revision}</h4>{row.passport_preserved?<Alert type="warning" message={PASSPORT_PRESERVED}/>:null}<WorkRecordDetails record={row.work}/></section>)}
 {receipt.passport?<section><h4>Паспорт · та же операция</h4><p>Квитанция {receipt.passport.id}</p>{receipt.passport.wells.map(well=><p key={well.well_id}>ID Pulse {well.well_id} · версия {well.before_revision} → {well.after_revision}</p>)}</section>:null}
 <Button type="primary" onClick={onBack}>К списку работ</Button></Card>;
}
export function WorkRecordPreview({preview,busy,unknown,onCommit,onBack,onRecover,onEditIssue}:{preview:WorkPreview;busy:boolean;unknown:boolean;onCommit:(ack:boolean)=>void;onBack:()=>void;onRecover?:()=>void;onEditIssue?:(issue:import('../../api/equipmentPassports').PassportIssue)=>void}){
 const heading=useRef<HTMLHeadingElement>(null);const fullHeading=useRef<HTMLHeadingElement>(null);
 const [expanded,setExpanded]=useState(false),[ack,setAck]=useState(false),[confirmed,setConfirmed]=useState(false),[query,setQuery]=useState(createEmptyTableQuery),[pagination,setPagination]=useState({page:1,pageSize:25}),[expired,setExpired]=useState(()=>Date.now()>=Date.parse(preview.expires_at));
 useEffect(()=>{heading.current?.focus();const timer=setInterval(()=>setExpired(Date.now()>=Date.parse(preview.expires_at)),1000);return()=>clearInterval(timer);},[preview.id]);
 const rows=workPreviewRows(preview),errors=preview.issues.filter(issue=>issue.severity==='error'),warnings=preview.issues.filter(issue=>issue.severity==='warning');
 const noop=!errors.length&&preview.changed_count===0;const physical=preview.passport_diff.length>0;
 return <><Card className="passport-surface"><h3 tabIndex={-1} ref={heading}>Проверить все изменения</h3><Alert type="info" message={physical?'Одна операция для работы и паспорта':'Проверка записи работы'} description={`${rows.length} строк · ${preview.changed_count} изменений · ${preview.unchanged_count} без изменений. Изменения ещё не сохранены.`}/>
 {noop?<Alert type="info" message="Все значения совпадают. Получение квитанции не изменит версии."/>:null}
 {expired&&!unknown?<Alert type="warning" message="Предпросмотр истёк. Повторите проверку."/>:null}{onRecover&&(expired||unknown)?<Button disabled={busy} onClick={onRecover}>Проверить состояние пакета</Button>:null}
 <PulseTable mode="local" rows={rows} rowKey="row_key" query={query} onQueryChange={next=>{setQuery(next);setPagination(value=>({...value,page:1}));}} pagination={{...pagination,onPageChange:(page,pageSize)=>setPagination({page,pageSize})}} schema={{fields:[{key:'well_id',label:'ID Pulse',kind:'pulseId',read:row=>row.well_id},{key:'action',label:'Действие',kind:'text',read:row=>row.action}],defaultSort:[],rowId:row=>row.row_key}} columns={[
 {key:'well_id',title:'Строка / скважина',render:(_,row)=><span>{row.row_key} · {row.well_id}</span>},{key:'action',title:'Действие',render:(_,row)=>({create:'Внести',correct:'Исправить',void:'Аннулировать'})[row.action]},
 {key:'result',title:'Результат проверки',render:(_,row)=><div>{row.issues.some(issue=>issue.severity==='error')?'Ошибка':row.diff?'Изменится':noop&&preview.unchanged_count===rows.length?'Без изменений':'Diff не подготовлен'}{row.issues.map((issue,index)=><p key={index}>{issue.field} · {issue.message}</p>)}</div>}]}/>
 {errors.length?<Alert type="error" message="Ошибки блокируют весь пакет" description={errors.map((issue,index)=><p key={index}><Button type="link" onClick={()=>{
  if(onEditIssue){onEditIssue(issue);return;}
  const index=preview.commands.rows.findIndex(row=>row.row_key===issue.row_key);setQuery(createEmptyTableQuery());setPagination(value=>({...value,page:Math.floor(Math.max(0,index)/value.pageSize)+1}));
  requestAnimationFrame(()=>{const root=heading.current?.closest('.ant-card');const row=Array.from(root?.querySelectorAll<HTMLTableRowElement>('tr[data-row-key]')??[]).find(row=>row.getAttribute('data-row-key')===issue.row_key);if(row){row.tabIndex=-1;row.focus();}});
 }}>{issue.row_key} · {issue.field} · {issue.message}</Button></p>)}/>:null}
 <Button aria-expanded={expanded} aria-controls="work-complete-diff" onClick={()=>{setExpanded(value=>!value);requestAnimationFrame(()=>fullHeading.current?.focus());}}>Раскрыть полный diff</Button>
 <p>Все поля работы, обе установки, номиналы и изготовитель. Фильтры меняют только отображение; сохраняется весь пакет.</p>
 {expanded?<section id="work-complete-diff"><h4 tabIndex={-1} ref={fullHeading}>Полный пакет изменений</h4>{preview.work_diff.map(diff=><WorkFullDiff key={diff.row_key} diff={diff}/>)}{preview.passport_diff.map(diff=><section key={diff.row_key}><h4>Паспорт · {slotLabel[diff.slot]}</h4><PassportFullDiff diff={diff}/></section>)}{preview.commands.rows.map(row=><p key={row.row_key}>{row.row_key} · Причина: {row.reason||'Не указана'}</p>)}</section>:null}
 {warnings.length?<><Alert type="warning" message="Предупреждения" description={warnings.map((issue,index)=><p key={index}>{issue.row_key} · {issue.message}</p>)}/><Checkbox disabled={!expanded||busy||unknown} checked={ack} onChange={event=>setAck(event.target.checked)}>Я ознакомился со всеми предупреждениями</Checkbox></>:null}
 <Checkbox disabled={!expanded||busy||unknown} checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}>{physical?'Подтверждаю сохранение работы вместе с паспортной заменой':preview.commands.rows.some(row=>row.action==='void')?'Понимаю: аннулируется запись работы, замена в паспорте сохраняется':'Подтверждаю сохранение всего пакета'}</Checkbox>
 <Space wrap><Button disabled={busy||unknown} onClick={onBack}>Вернуться к вводу</Button><Button type="primary" danger={preview.commands.rows.some(row=>row.action==='void')} loading={busy} disabled={busy||(!unknown&&(expired||!!errors.length||!expanded||!confirmed||warnings.length>0&&!ack))} onClick={()=>onCommit(ack)}>{errors.length?'Исправьте ошибки':unknown?'Повторить тот же commit':noop?'Получить квитанцию':physical?'Сохранить обе части':'Сохранить пакет'}</Button></Space>
 </Card></>;
}
