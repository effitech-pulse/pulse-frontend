import type {Account, PermissionDefinition, UserChange} from '../api/access';
import {actionLabel} from './rolePrivileges';
interface GroupRow {id:string;name:string;roles:string[]|null}
interface SourceRow {id:string;label:string}
interface PermissionRow {key:string;name:string;displayName:string;description:string|null;sources:SourceRow[]|null}
function record(value:unknown):Record<string,unknown>|null {return value !== null && typeof value === 'object' && !Array.isArray(value)?value as Record<string,unknown>:null;}
function strings(value:unknown):string[]|null {return Array.isArray(value) && value.every(v=>typeof v==='string')?[...new Set(value)]:null;}
function text(value:unknown,fallback:string):string {return typeof value==='string' && value.trim()?value:fallback;}
/** Localize only the exact generated action suffix, retaining the original resource base. */
export function permissionDisplayName(permission:PermissionDefinition):string {
 const name=permission.name;
 if(!name.trim())return permission.key;
 const action=permission.key.slice(permission.key.indexOf('.')+1);
 const suffix=` · ${action}`,label=actionLabel(permission);
 if(!name.endsWith(suffix)||label===name)return name;
 const base=name.slice(0,-suffix.length);
 return base.trim()?`${base} · ${label}`:name;
}
/** Read only saved wire data; missing source information never implies a direct grant. */
export function buildAccessSummary(account:Account,catalog:PermissionDefinition[]):{groups:GroupRow[]|null;permissions:PermissionRow[]|null} {
 const roleNames=new Map<string,string>(),groupNames=new Map<string,string>();
 const sourceMap=record(account.permission_sources);
 for(const roles of [account.roles,account.direct_roles,...Object.values(sourceMap??{})])if(Array.isArray(roles))for(const item of roles){const row=record(item);const id=row?.id??row?.role_id;if(typeof id==='string'&&!roleNames.has(id))roleNames.set(id,text(row?.name??row?.role_name,`ID ${id}`));}
 const savedGroups=Array.isArray(account.groups)?account.groups:null;
 if(savedGroups)for(const group of savedGroups)if(typeof group?.id==='string')groupNames.set(group.id,text(group.name,`ID ${group.id}`));
 const groups=savedGroups?savedGroups.every(g=>g&&typeof g.id==='string')?[...new Map(savedGroups.map(group=>[group.id,{id:group.id,name:groupNames.get(group.id)!,roles:strings(group.role_ids)?.map(id=>roleNames.get(id)??`ID ${id}`)??null}])).values()]:null:null;
 const keys=strings(account.permission_keys),definitions=new Map(catalog.map(item=>[item.key,item]));
 const permissions=keys?.map(key=>{
  const raw=sourceMap?.[key];let sources:SourceRow[]|null=null;
  if(Array.isArray(raw) && raw.every(item=>{const row=record(item);return typeof row?.role_id==='string'&&(row.group_id===null||typeof row.group_id==='string');})){
   const unique=new Map<string,SourceRow>();
   for(const item of raw){
    const row=record(item)!;const roleId=row.role_id as string;const role=text(row.role_name,roleNames.get(roleId)??`ID ${roleId}`);const groupId=row.group_id as string|null;const id=JSON.stringify([groupId,roleId]);
    if(!unique.has(id))unique.set(id,{id,label:groupId===null?`Прямая роль «${role}»`:`Группа «${text(row.group_name,groupNames.get(groupId)??`ID ${groupId}`)}» → роль «${role}»`});
   }
   sources=[...unique.values()];
  }
  return {key,name:definitions.get(key)?.name||key,displayName:definitions.has(key)?permissionDisplayName(definitions.get(key)!):key,description:definitions.get(key)?.description||null,sources};
 })??null;
 return {groups,permissions};
}
function sameIds(saved:unknown,draft:string[]):boolean {const ids=strings(saved);return ids===null||ids.length===new Set(draft).size&&ids.every(id=>draft.includes(id));}
export function savedAccessChanged(account:Account,value:UserChange):boolean {
 const scopeChanged=value.organization!==undefined && (value.organization?.kind!==account.organization_scope?.kind||value.organization?.ngdu_id!==account.organization_scope?.ngdu_id||value.organization?.department_id!==account.organization_scope?.department_id);
 return value.active!==account.active||!sameIds(account.role_ids,value.role_ids)||!sameIds(account.group_ids,value.group_ids)||scopeChanged;
}
