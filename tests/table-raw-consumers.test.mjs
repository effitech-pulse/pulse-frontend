import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as Ant from 'antd';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency as loadActualDependency} from './load-dependency.mjs';
const loadDependency=(id,parent,boundaries={})=>loadActualDependency(id,parent,{'@/hooks/useTableState':{useTableState:()=>({query:{version:1,filters:[],sort:[]},page:1,pageSize:20,setPage:()=>{},selectionLink:()=>"https://pulse.test/wells/1004"})},...boundaries});
const parent=new URL(import.meta.url).pathname;
const nodes=(tree,out=[])=>{React.Children.forEach(tree,n=>{if(React.isValidElement(n)){out.push(n);nodes(n.props.children,out);}});return out;};
test('daily static table keeps row headers, all dates and one export without query controls or pagination',()=>{
 const view=JSON.parse(readFileSync(new URL('./fixtures/daily-flow/gaps-1004.json',import.meta.url)));
 const {DailyFlowTable}=loadDependency('../src/components/telemetry/DailyFlowTable.tsx',parent);
 const html=renderToStaticMarkup(React.createElement(DailyFlowTable,{view}));
 assert.equal((html.match(/data-daily-date=/g)??[]).length,30);assert.equal((html.match(/scope="row"/g)??[]).length,30);
 assert.doesNotMatch(html,/pulse-table-filter-row|pulse-table-pagination/);assert.match(html,/Суточный дебит по дням/);
 const tree=DailyFlowTable({view}),region=nodes(tree).find(n=>n.props.role==='region');let scrolled;
 const target={querySelector:selector=>{assert.equal(selector,'.ant-table-body');return {scrollBy:options=>scrolled=options};}};let prevented=false;
 region.props.onKeyDown({key:'ArrowRight',target,currentTarget:target,preventDefault(){prevented=true;}});assert.deepEqual(scrolled,{left:80,top:0});assert.equal(prevented,true);
 scrolled=undefined;region.props.onKeyDown({key:'ArrowDown',target:{},currentTarget:target});assert.equal(scrolled,undefined);
});
test('import mapping preserves original index, zero values, stable keys and full commit beyond first five preview rows',async()=>{
 let cursor=0;const states=[];
 const hooks={...React,useState(initial){const i=cursor++;states[i]??={value:typeof initial==='function'?initial():initial};return[states[i].value,v=>states[i].value=typeof v==='function'?v(states[i].value):v];}};
 const points=Array.from({length:7},(_,i)=>({well_id:'42',timestamp:String(i),values:{F_out:0}}));let committed;
 const boundaries={react:hooks,antd:{...Ant,App:{useApp:()=>({message:{success(){}}})}},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,capturePrivate:()=>({current:()=>true})})},'@/lib/telemetryFiles':{readTelemetryFile:async()=>[{well_id:'42',timestamp:'x',F_out:0,Ia:2}]},'@/lib/telemetry':{channels:[{key:'F_out'},{key:'Ia'}],mapRecords:()=>({points,errors:[]})},'@/components/common/PulseTable':{PulseTable:'PulseTable'}};
 const {ImportTelemetry}=loadDependency('../src/components/telemetry/ImportTelemetry.tsx',parent,boundaries);
 const render=()=>{cursor=0;return nodes(ImportTelemetry({onImport:async rows=>committed=rows}));};
 await render().find(n=>n.type===Ant.Upload.Dragger).props.beforeUpload({name:'test.csv'});
 let tables=render().filter(n=>n.type==='PulseTable');assert.equal(tables.length,2);
 const editor=()=>render().find(n=>n.type==='PulseTable');
 let t=editor();assert.equal(t.props.mode,'static');assert.equal(t.props.pagination,false);assert.equal(t.props.rows[1].field,'Ia');
 const key=t.props.rowKey(t.props.rows[1],1);
 t.props.columns.find(c=>c.key==='scale').render(null,t.props.rows[1],1).props.onChange(0);
 t=editor();assert.equal(t.props.rows[0].scale,1);assert.equal(t.props.rows[1].scale,0);assert.equal(t.props.rowKey(t.props.rows[1],1),key);
 t.props.columns.find(c=>c.key==='delete').render(null,t.props.rows[0],0).props.onClick();
 t=editor();t.props.columns.find(c=>c.key==='missing').render(null,t.props.rows[0],0).props.onChange({target:{value:'9999'}});
 assert.equal(editor().props.rows[0].field,'Ia');assert.equal(editor().props.rows[0].missing,'9999');
 assert.equal(render().filter(n=>n.type==='PulseTable')[1].props.rows.length,5);
 await render().find(n=>n.props.children==='Подтвердить импорт').props.onClick();assert.equal(committed.length,7);
});

function hookFrame(){let cursor=0;const slots=[];return {reset(){cursor=0;},hooks:{...React,useEffect(){},useState(initial){const i=cursor++;slots[i]??={value:typeof initial==='function'?initial():initial};return [slots[i].value,v=>slots[i].value=typeof v==='function'?v(slots[i].value):v];},useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});}}};}
test('well import edits and deletes by opaque key while committing all valid rows beyond page eight',async()=>{
 const XLSX=await import('xlsx');const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(Array.from({length:10},(_,i)=>({NGDU:'1',CEX:'1',WELL_NUMBER:String(10-i)}))),'Sheet1');
 const file={arrayBuffer:async()=>XLSX.write(book,{type:'array',bookType:'xlsx'})};const frame=hookFrame();let saved;
 const {WellImportModal}=loadDependency('../src/components/wells/WellImportModal.tsx',parent,{react:frame.hooks,antd:{...Ant,App:{useApp:()=>({message:{success(){},warning(){},error(message){throw Error(message);}}})}},'@tanstack/react-query':{useQueryClient:()=>({invalidateQueries(){}})},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,capturePrivate:()=>({current:()=>true})})},'@/api/wells':{wellsApi:{createBulk:async rows=>{saved=rows;return {created:rows.length,skipped:0,errors:[]};}}},'@/components/common/PulseTable':{PulseTable:'PulseTable'}});
 const render=()=>{frame.reset();return nodes(WellImportModal({open:true,onClose(){}}));};
 await render().find(n=>n.type===Ant.Upload.Dragger).props.beforeUpload(file);await new Promise(resolve=>setImmediate(resolve));
 const table=()=>render().find(n=>n.type==='PulseTable');let t=table();assert.equal(t.props.rows.length,10);assert.equal(t.props.rowKey,'key');assert.equal(t.props.pagination.pageSize,8);assert.equal(t.props.pagination.showSizeChanger,false);
 const original=t.props.rows.map(r=>r.key);t.props.pagination.onPageChange(2);t=table();assert.equal(t.props.pagination.page,2);
 t.props.columns.find(c=>c.key==='well_number').render(null,t.props.rows[8]).props.onChange({target:{value:'999'}});
 t=table();assert.equal(t.props.rows[8].well_number,'999');assert.deepEqual(t.props.rows.map(r=>r.key),original);
 await render().find(n=>n.type===Ant.Modal).props.onOk();assert.equal(saved.length,10);assert.equal(saved[8].well_number,'999');
 await render().find(n=>n.type===Ant.Upload.Dragger).props.beforeUpload(file);await new Promise(resolve=>setImmediate(resolve));t=table();t.props.pagination.onPageChange(2);t=table();
 t.props.columns.find(c=>c.key==='del').render(null,t.props.rows[9]).props.onClick();t=table();t.props.columns.find(c=>c.key==='del').render(null,t.props.rows[8]).props.onClick();
 assert.equal(table().props.rows.length,8);await render().find(n=>n.type===Ant.Modal).props.onOk();assert.equal(saved.length,8);assert.equal(saved[0].well_number,'10');assert.equal(saved[7].well_number,'3');
});
test('file mapping keeps field identity, zero transforms, is_set and disabled state; preview stays a fragment',async()=>{
 const frame=hookFrame();const preview={sheets:['Sheet1'],columns:['time','z','a'],rows:[['t','0','2']],total:70};
 const {FileJobUpload}=loadDependency('../src/components/telemetry/FileJobUpload.tsx',parent,{react:frame.hooks,'react-router-dom':{useSearchParams:()=>[new URLSearchParams()]},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,capturePrivate:()=>({current:()=>true})})},'@/hooks/useFileJobs':{usePrivateFileRequest:()=>()=>{},fileProblem:e=>e},'@/lib/fileJobDraft':{previewFile:async()=>preview,previewParseKey:spec=>JSON.stringify([spec.format,spec.delimiter,spec.sheet,spec.header_row]),validateFileDraft:()=>null},'@/components/common/PulseTable':{PulseTable:'PulseTable'}});
 const render=(available=true)=>{frame.reset();return nodes(FileJobUpload({available}));};
 render().find(n=>n.type===Ant.Upload).props.beforeUpload({name:'a.csv',size:30});
 await render().find(n=>n.type===Ant.Button&&n.props.children==='Просмотреть колонки').props.onClick();
 let t=render().find(n=>n.type==='PulseTable');assert.equal(t.props.rowKey,'field');assert.deepEqual(t.props.rows.map(r=>r.field),['time','z','a']);
 const edit=(label,value)=>{t=render().find(n=>n.type==='PulseTable');const column=t.props.columns.find(c=>c.title===label);column.render(null,t.props.rows[2]).props.onChange(value);};
 edit('Множитель',0);edit('Смещение',0);edit('Уставка',{target:{checked:true}});
 t=render().find(n=>n.type==='PulseTable');assert.equal(t.props.rows[2].field,'a');assert.equal(t.props.rows[2].scale,0);assert.equal(t.props.rows[2].offset,0);assert.equal(t.props.rows[2].is_set,true);
 const tables=render(false).filter(n=>n.type==='PulseTable');assert.equal(tables[1].props.rows.length,1);assert.equal(tables[1].props.rows[0][1],'0');assert.ok(tables[0].props.columns.filter(c=>c.render).every(c=>c.render(null,tables[0].props.rows[2]).props.disabled));
});

for(const [canRead,exportDisabled,reason] of [
 [true,true,'Дождитесь загрузки актуальных данных'],
 [false,false,'Недостаточно прав для экспорта'],
])test(`daily export keeps disabled reason ${reason} without a table spinner`,()=>{
 const view=JSON.parse(readFileSync(new URL('./fixtures/daily-flow/gaps-1004.json',import.meta.url)));
 const actual=loadDependency('../src/components/common/TableExportButton.tsx',parent);
 let button;
 const {DailyFlowTable}=loadDependency('../src/components/telemetry/DailyFlowTable.tsx',parent,{
  '@/auth/AuthProvider':{useAuth:()=>({can:()=>canRead,privateBlocked:false,privateEpoch:1})},
  '@/components/common/TableExportButton':{...actual,TableExportButton:props=>{button=props;return React.createElement(actual.TableExportButton,props);}},
 });
 const html=renderToStaticMarkup(React.createElement(DailyFlowTable,{view,exportDisabled}));
 assert.ok(button);assert.equal(button.disabled,true);assert.equal(button.disabledReason,reason);assert.equal(button.controller.busy,false);
 assert.doesNotMatch(html,/ant-spin-spinning|ant-table-placeholder|Подготовка файла…/);
 assert.equal((html.match(/data-daily-date=/g)??[]).length,30);
});
