import type { Workplace } from '@/api/people';
import { displayWorkplace } from '@/lib/workplace';
export function WorkplaceDetails({workplace}:{workplace:Workplace}) {
 const place=displayWorkplace(workplace);
 return <><dl>{([['Организация',place.organization],[place.linked?'НГДУ':'Подразделение',place.division],[place.linked?'ЦДНГ':'Отдел',place.department]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value??'Не указано'}</dd></div>)}</dl>
 {place.linked?<><h3>Текстовые сведения</h3><dl><div><dt>Подразделение (текст)</dt><dd>{workplace.division??'Не указано'}</dd></div><div><dt>Отдел (текст)</dt><dd>{workplace.department??'Не указано'}</dd></div></dl></>:<p className="access-note">Не связано со справочником</p>}</>;
}
