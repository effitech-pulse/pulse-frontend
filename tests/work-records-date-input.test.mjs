import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadDependency} from './load-dependency.mjs';
import {toWorkChangeSet} from '../src/lib/workRecordDraft.ts';
const file=new URL('../src/components/work-records/WorkRecordEditor.tsx',import.meta.url).pathname;
const initial={row_key:'date-1',action:'create',intent:'historical_fact',well_id:'9007199254740993',expected_well_revision:'2',expected_revision:'0',source_namespace:'manual:1',source_record_key:'stable-date',kind:'inspection',description:'Осмотр',started_on:null,completed_on:null,reason:''};
function form(start,original){
 let row=start;const {WorkRecordEditor}=loadDependency('@/components/work-records/WorkRecordEditor',file,{react:{...React,useEffect:()=>{},useRef:()=>({current:null})}});
 const nodes=tree=>{const result=[];function visit(node){React.Children.forEach(node,child=>{if(React.isValidElement(child)){result.push(child);visit(child.props.children);}});}visit(tree);return result;};
 const render=()=>WorkRecordEditor({row,original,canEquipment:false,busy:false,blocked:false,issues:[],onChange:next=>{row=next;},onCheck:()=>{},onBack:()=>{}});
 return {get row(){return row;},input:field=>nodes(render()).find(node=>node.props.id===`work-${field}`),checkbox:field=>{const item=nodes(render()).find(node=>node.props.htmlFor===`work-${field}`);return React.Children.toArray(item.props.children).find(node=>node.props?.checked!==undefined);}};
}
for(const intent of ['historical_fact','apply_replacement'])for(const field of ['started_on','completed_on'])test(`${intent} ${field}: native partial/empty event cannot silently choose unknown and disable input`,()=>{
 const view=form({...initial,intent});view.checkbox(field).props.onChange({target:{checked:false}});assert.equal(view.row[field],'');assert.equal(view.input(field).props.disabled,false);
 // Native date controls expose value='' while their calendar segments are incomplete.
 view.input(field).props.onChange({target:{value:''}});assert.equal(view.row[field],'');assert.equal(view.input(field).props.disabled,false);assert.equal(view.checkbox(field).props.checked,false);
 assert.throws(()=>toWorkChangeSet([view.row]),/дат/,'incomplete CREATE must not become a saved unknown');
 view.input(field).props.onChange({target:{value:'2026-10-25'}});assert.equal(toWorkChangeSet([view.row]).rows[0][field],'2026-10-25');
 view.checkbox(field).props.onChange({target:{checked:true}});assert.equal(view.row[field],null);assert.equal(view.input(field).props.disabled,true);assert.equal(toWorkChangeSet([view.row]).rows[0][field],null);
});
for(const field of ['started_on','completed_on'])test(`CORRECT ${field}: blank stays editable but preserves PATCH; checkbox alone sends clear`,()=>{
 const original={...initial,[field]:'2026-10-24',effect:'none'};const row={...initial,action:'correct',work_id:'9007199254740997'};delete row.started_on;delete row.completed_on;
 const view=form(row,original);view.input(field).props.onChange({target:{value:''}});
 assert.equal(view.input(field).props.value,'');assert.equal(view.input(field).props.disabled,false);assert.equal(view.checkbox(field).props.checked,false);assert.equal(Object.hasOwn(toWorkChangeSet([view.row]).rows[0],field),false);
 view.input(field).props.onChange({target:{value:'2026-10-25'}});assert.equal(toWorkChangeSet([view.row]).rows[0][field],'2026-10-25');
 view.checkbox(field).props.onChange({target:{checked:true}});assert.equal(toWorkChangeSet([view.row]).rows[0][field],null);assert.equal(view.input(field).props.disabled,true);
 view.checkbox(field).props.onChange({target:{checked:false}});assert.equal(Object.hasOwn(toWorkChangeSet([view.row]).rows[0],field),false);assert.equal(view.input(field).props.value,'2026-10-24');assert.equal(view.input(field).props.disabled,false);
});
