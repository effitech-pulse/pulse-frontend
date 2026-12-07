import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
test('Tab leaves source choices unchanged and commits an IN tag without losing selected columns',()=>{
 let pointer=0,tree,value={columns:[],presence:[],query:{version:1,filters:[],sort:[]}};const slots=[];const hooks={...React,useState(initial){const i=pointer++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}};
 const {SourceFieldsControls}=loadDependency('@/components/operating/SourceFieldsControls',fileURLToPath(import.meta.url),{react:hooks});const field={field_id:'s:load',source_id:'s',key:'load',name:'Нагрузка',type:'number',unit:'%',column_enabled:true,filter_enabled:true,sort_enabled:false,operators:['in']};
 const walk=n=>!n||typeof n!=='object'?[]:[n,...React.Children.toArray(n.props?.children).flatMap(walk)];const render=()=>{pointer=0;tree=SourceFieldsControls({fields:[field],value,onChange:v=>value=v,asOf:'',onAsOf(){},loading:false,error:'',onRefresh(){}});};const select=label=>walk(tree).find(n=>n.props?.['aria-label']===label),labelFor=label=>walk(tree).find(n=>n.type==='label'&&walk(n).some(c=>c.props?.['aria-label']===label));let stopped=0;const tab={key:'Tab',stopPropagation(){stopped++;}};
 render();select('Колонки по источникам').props.onOpenChange(true);render();labelFor('Колонки по источникам').props.onKeyDownCapture(tab);render();assert.equal(select('Колонки по источникам').props.open,false);assert.deepEqual(value.columns,[]);select('Колонки по источникам').props.onChange(['s:load']);render();assert.deepEqual(value.columns,['s:load']);
 select('Поле для фильтра источника').props.onChange('s:load');render();select('Значения фильтра источника').props.onSearch('0');render();labelFor('Значения фильтра источника').props.onKeyDownCapture(tab);render();assert.deepEqual(select('Значения фильтра источника').props.value,['0']);assert.equal(select('Значения фильтра источника').props.open,false);walk(tree).find(n=>n.props?.children==='Применить условие поля').props.onClick();assert.deepEqual(value.query.filters,[{field:'s:load',op:'in',values:[0]}]);assert.deepEqual(value.columns,['s:load']);assert.equal(stopped,2);
});
