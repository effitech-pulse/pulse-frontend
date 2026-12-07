import type {PassportDiff} from '../../api/equipmentPassports';
import {passportDiffFields} from '../../lib/equipmentPassportDraft';
const statusLabel:Record<string,string>={current:'Текущая',closed:'Закрыта',voided:'Аннулирована'};
export function PassportFullDiff({diff}:{diff:PassportDiff}){
 return <div className="passport-diff-fields">{passportDiffFields(diff).map(field=><div className="passport-diff-field" key={field.key}><strong>{field.episode} · {field.label}</strong><div><span className="passport-value-label">Было: </span>{field.field==='status'?(statusLabel[field.before]??field.before):field.before}</div><div><span className="passport-value-label">Станет: </span>{field.field==='status'?(statusLabel[field.after]??field.after):field.after}</div></div>)}</div>;
}
