import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadDependency as loadActualDependency} from './load-dependency.mjs';
const loadDependency=(id,parent,boundaries={})=>loadActualDependency(id,parent,{'@/hooks/useTableState':{useTableState:()=>({query:{version:1,filters:[],sort:[]},page:1,pageSize:20,setPage:()=>{},selectionLink:()=>"https://pulse.test/wells/1004"})},...boundaries});
const parent=new URL('../src/lib/tableReport.ts',import.meta.url).pathname;
const {tableExportSchemas,tableExportSchemaSHA256}=loadDependency('@/lib/tableExportSchemas.generated',parent,{});
const fixture=JSON.parse(readFileSync(new URL('./fixtures/table-export-schemas.json',import.meta.url),'utf8'));
test('committed registry and standalone golden snapshot have exact ordered schema parity',()=>{
 assert.match(tableExportSchemaSHA256,/^[a-f0-9]{64}$/);assert.equal(fixture.source_sha256,tableExportSchemaSHA256);
 assert.ok(tableExportSchemas.reports.length>=30);const ids=new Set();
 for(const [index,report] of tableExportSchemas.reports.entries()){
  const id=`${report.report_key}/${report.view}`;assert.ok(!ids.has(id));ids.add(id);
  assert.deepEqual(fixture.reports[index].columns,report.columns);
  assert.equal(new Set(report.columns.map(c=>c.key)).size,report.columns.length);
  for(const column of report.columns){assert.ok(column.header.length);assert.ok(['text','number','boolean','int64','date','datetime'].includes(column.kind));}
 }
});
test('explicit visual descriptors reject missing schema keys and preserve multiline columns',()=>{
 const {reportColumns}=loadDependency('@/lib/tableReport',parent,{});
 const {tableExportColumns}=loadDependency('@/lib/tableExportRegistry',parent,{});
 assert.throws(()=>reportColumns([{title:'Составная'}],[]),/не совпадает/);
 const columns=reportColumns([{title:'Скважина',render:()=>null}],[{key:'well',read:r=>`№ ${r.number}\nID Pulse ${r.id}`}]);
 assert.equal(columns.length,1);assert.equal(columns[0].export.read({number:'001',id:'9223372036854775807'}),'№ 001\nID Pulse 9223372036854775807');
 const spec={reportKey:'wells',view:'fund',schemaVersion:1,columns:columns.map(c=>c.export)};
 assert.deepEqual(tableExportColumns(spec).map(c=>c.header),['Скважина']);
 assert.throws(()=>tableExportColumns({...spec,columns:[{key:'not-a-column',read:()=>null}]}),/Неизвестная колонка/);
});
test('real raw-result wrapper preserves immutable SHAP ranking in UI query and exported file',async()=>{
 const React=await import('react'),{renderToStaticMarkup}=await import('react-dom/server');let captured;
 const {LocalReportTable}=loadDependency('@/components/common/LocalReportTable',parent,{'./PulseTable':{PulseTable:props=>{captured=props;return null;}}});
 const rows=[{feature:'z_rank_first',value:0},{feature:'a_rank_second',value:2}];
 renderToStaticMarkup(React.createElement(LocalReportTable,{reportKey:'file-contributions',readPermission:'filechecks.read',rowKey:'feature',dataSource:rows,columns:[{title:'Признак'},{title:'Значение'}],descriptors:[{key:'feature',read:r=>r.feature},{key:'value',read:r=>r.value}]}));
 assert.equal(captured.mode,'static');assert.deepEqual(captured.rows.map(r=>r.feature),['z_rank_first','a_rank_second']);
 let exportInput;const {PulseTable}=loadDependency('@/components/common/PulseTable',parent,{'../../hooks/useTableExport':{useTableExport:input=>{exportInput=input;return {};}}});
 renderToStaticMarkup(React.createElement(PulseTable,captured));
 assert.equal(captured.rowKey(rows[0]),'z_rank_first');let document;
 const {createTableExportController}=loadDependency('@/lib/tableExport',parent,{});
 await createTableExportController({encode:async value=>{document=value;return new Blob(['ok']);},download:()=>{}}).start({spec:{...captured.exportSpec,enabled:true,columns:captured.columns.map(c=>c.export)},schema:exportInput.schema,query:exportInput.query,columns:[{key:'feature',header:'Признак',kind:'text'},{key:'value',header:'Значение',kind:'number'}],ticket:{current:()=>true},format:'csv'});
 assert.deepEqual(document.rows,[['z_rank_first',0],['a_rank_second',2]]);
});
test('a missing visual descriptor is an explicit table error instead of a silently omitted column',async()=>{
 const React=await import('react'),{renderToStaticMarkup}=await import('react-dom/server');
 const {PulseTable}=loadDependency('@/components/common/PulseTable',parent,{});
 const html=renderToStaticMarkup(React.createElement(PulseTable,{mode:'local',rows:[{id:'1'}],schema:{fields:[],defaultSort:[],rowId:r=>r.id},columns:[{key:'id',title:'ID Pulse',dataIndex:'id'}],query:{version:1,filters:[],sort:[]},onQueryChange:()=>{},pagination:{page:1,pageSize:25,onPageChange:()=>{}},exportSpec:{reportKey:'ngdu',view:'default',schemaVersion:1,columns:[],enabled:true,source:{kind:'local',complete:true,rows:[]}}}));
 assert.match(html,/Не все колонки отчёта описаны для экспорта/);
});
test('disabled export retains its exact name and exposes a real accessible reason for empty, rights and loading states',async()=>{
 const React=await import('react'),{renderToStaticMarkup}=await import('react-dom/server');
 const {TableExportButton}=loadDependency('@/components/common/TableExportButton',parent,{});
 for(const reason of ['Нет данных для экспорта','Недостаточно прав для экспорта','Дождитесь загрузки данных','Не удалось загрузить данные. Повторите загрузку']){
  const html=renderToStaticMarkup(React.createElement(TableExportButton,{controller:{busy:false,start:()=>{}},disabled:true,disabledReason:reason}));
  const button=html.match(/<button[^>]*aria-label="Экспорт текущей выборки"[^>]*>/)?.[0];assert.ok(button);assert.match(button,/disabled/);
  const id=button.match(/aria-describedby="([^"]+)"/)?.[1];assert.ok(id);assert.ok(html.includes(`id="${id}"`));assert.ok(html.includes(reason));
 }
});

test('read-only equipment and work history keep rows and menus available while export is denied with a reason',async()=>{
 const React=await import('react'),{renderToStaticMarkup}=await import('react-dom/server');
 for(const [name,path,extra] of [['EquipmentPassportHistory','equipment/EquipmentPassportHistory',{canUpdate:false,onEdit:()=>{}}],['WorkRecordHistory','work-records/WorkRecordHistory',{workId:'7'}]]){
  for(const allowed of [false,true]){
   let captured;
   const table={state:{query:{version:1,filters:[],sort:[]},setQuery:()=>{}},data:{items:[{id:'7'}],next_cursor:null},pagination:{page:1,pageSize:25,onPageChange:()=>{}},refresh:()=>{}};
   const {PulseTable}=loadDependency('@/components/common/PulseTable',parent,{});
   const component=loadDependency(`@/components/${path}`,parent,{'@/hooks/useServerTable':{useServerTable:()=>table},'@/components/common/PulseTable':{PulseTable:props=>{captured=props;return React.createElement(PulseTable,{...props,page:{items:[],next_cursor:null}});}}})[name];
   const html=renderToStaticMarkup(React.createElement(component,{wellId:'3',canExport:allowed,busy:false,onExport:()=>{},onBack:()=>{},onFailure:()=>{},...extra}));
   assert.equal(captured.exportSpec.enabled,allowed,name);assert.equal(captured.rowActions({id:'7'})[0].label,'Открыть');
   if(!allowed)assert.match(html,/Недостаточно прав для экспорта/);
  }
 }
});
