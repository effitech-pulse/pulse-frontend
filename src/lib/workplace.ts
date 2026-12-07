import type { Workplace, WorkplaceReference } from '../api/people';
/** Signed canonical database IDs remain strings, including zero and negative IDs. */
export function isWorkplaceId(value: unknown): value is string {
 if(typeof value !== 'string' || !/^(0|-?[1-9][0-9]*)$/.test(value) || value.length > 20)return false;
 const id=BigInt(value);return id >= -9223372036854775808n && id <= 9223372036854775807n;
}
export function displayWorkplace(workplace: Workplace): {organization:string|null;division:string|null;department:string|null;linked:boolean} {
 const ref=workplace.reference;
 return ref == null ? {organization:workplace.organization,division:workplace.division,department:workplace.department,linked:false} : {
  organization:workplace.organization,division:workplace.reference_names?.ngdu ?? `ID ${ref.ngdu_id}`,
  department:ref.department_id === null ? 'ЦДНГ не указан' : workplace.reference_names?.department ?? `ID ${ref.department_id}`,linked:true,
 };
}
/** An explicit user event changes only workplace reference, never access scope. */
export function workplaceNgdu(reference: WorkplaceReference|null|undefined, ngdu: string|undefined): WorkplaceReference|null {
 if(ngdu === undefined)return null;
 return {ngdu_id:ngdu,department_id:reference?.ngdu_id === ngdu ? reference.department_id : null};
}
export function workplaceSupported(existing: boolean, workplace: Workplace, optionsReady: boolean): boolean {
 return Object.hasOwn(workplace,'reference') || (!existing && optionsReady);
}
