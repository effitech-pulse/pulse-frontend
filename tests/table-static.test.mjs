import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';
const here=new URL('../src/components/common/PulseTable.tsx',import.meta.url).pathname;
const {PulseTable}=loadDependency('@/components/common/PulseTable',here,{});
const rows=Array.from({length:12},(_,i)=>({id:i===0?'20':String(i),name:`ROW-${i}`}));
const columns=[{key:'name',title:'Имя',dataIndex:'name'}];
const render=props=>renderToStaticMarkup(React.createElement(PulseTable,{mode:'static',rows,rowKey:'id',columns,...props}));
test('static preserves input order with no controls, utility, extra header or footer',()=>{
 const html=render();assert.ok(html.indexOf('ROW-0')<html.indexOf('ROW-1'));
 assert.equal((html.match(/<thead[\s\S]*?<\/thead>/)?.[0].match(/<tr/g)??[]).length,1);
 assert.doesNotMatch(html,/pulse-table-filter-cell|pulse-table-pagination|pulse-table-sort|pulse-table-first/);
 assert.match(html,/ROW-11/);
});
test('static pagination slices input and retains business row keys, clamping out-of-range page',()=>{
 const html=render({pagination:{page:2,pageSize:8,onPageChange:()=>{},showSizeChanger:false}});
 assert.doesNotMatch(html,/ROW-7</);assert.match(html,/data-row-key="8"/);assert.match(html,/ROW-11/);
 assert.match(render({pagination:{page:99,pageSize:8,onPageChange:()=>{}}}),/ROW-8/);
});
test('local false pagination shows every matching row without footer; explicit false binding disables inference',()=>{
 const html=render({mode:'local',schema:{fields:[{key:'name',label:'Имя',kind:'text',read:r=>r.name}],defaultSort:[],rowId:r=>r.id},query:{version:1,filters:[],sort:[]},onQueryChange:()=>{},pagination:false,columns:[{...columns[0],filterKey:false,sortKey:false}]});
 assert.match(html,/ROW-11/);assert.doesNotMatch(html,/pulse-table-pagination|class="pulse-table-sort"|Фильтр: Имя/);
});
test('entity bindings preserve explicit false and reject ambiguous inference with all keys',()=>{
 const {entityColumns}=loadDependency('@/components/common/LocalEntityTable',here,{});
 const fields=[{key:'one',label:'Общее',kind:'text',read:r=>r.one},{key:'two',label:'Общее',kind:'text',read:r=>r.two}];
 assert.throws(()=>entityColumns([{key:'both',title:'Общее'}],fields),error=>/both/.test(error.message)&&/one/.test(error.message)&&/two/.test(error.message));
 const [column]=entityColumns([{key:'both',title:'Общее',filterKey:'two',sortKey:false}],fields);
 assert.equal(column.filterKey,'two');assert.equal(column.sortKey,false);
});
test('static export schema keeps business IDs20 then1 in the complete source order',async()=>{
 let captured,document;
 const {PulseTable:ExportTable}=loadDependency('@/components/common/PulseTable',here,{'../../hooks/useTableExport':{useTableExport:input=>{captured=input;return {};}}});
 const rows=[{id:'20',name:'FIRST'},{id:'1',name:'SECOND'}];
 const spec={reportKey:'ngdu',view:'default',schemaVersion:1,enabled:true,source:{kind:'local',complete:true,rows}};
 renderToStaticMarkup(React.createElement(ExportTable,{mode:'static',rows,rowKey:'id',columns:[{key:'id',title:'ID',dataIndex:'id',export:{key:'id',read:r=>r.id}},{key:'name',title:'Имя',dataIndex:'name',export:{key:'name',read:r=>r.name}}],exportSpec:spec,pagination:{page:2,pageSize:1,onPageChange:()=>{}}}));
 const {createTableExportController}=loadDependency('@/lib/tableExport',here,{});
 await createTableExportController({encode:async value=>{document=value;return new Blob(['ok']);},download:()=>{}}).start({...captured,columns:[{key:'id',header:'ID',kind:'int64'},{key:'name',header:'Имя',kind:'text'}],ticket:{current:()=>true},format:'csv'});
 assert.deepEqual(document.rows,[['20','FIRST'],['1','SECOND']]);
});
test('explicit export block reason disables the native action without a loading spinner',()=>{
 const rows=[{id:'20',name:'FIRST'}],reason='Дождитесь загрузки актуальных данных';
 const html=render({rows,exportDisabledReason:reason,columns:[{...columns[0],export:{key:'name',read:r=>r.name}}],exportSpec:{reportKey:'ngdu',view:'default',schemaVersion:1,enabled:true,source:{kind:'local',complete:true,rows}}});
 assert.match(html,new RegExp(reason));
 assert.match(html,/<button[^>]*aria-label="Экспорт текущей выборки"[^>]*disabled/);
 assert.doesNotMatch(html,/ant-btn-loading|aria-busy="true"/);
});
