import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/lib/tableExport.ts',import.meta.url).pathname;
const {createTableExportController}=loadDependency('@/lib/tableExport',parent,{});
const options=()=>({spec:{reportKey:'people',view:'default',schemaVersion:1,columns:[],source:{kind:'server',context:{}},enabled:true},schema:{fields:[],defaultSort:[],rowId:r=>r.id},query:{version:1,filters:[],sort:[]},columns:[{key:'name',header:'Сотрудник',kind:'text'}],ticket:{current:()=>true},format:'xlsx'});
test('server export sends one captured query and ordered keys without browser rows or pagination',async()=>{
 let request,release,downloads=0;
 const c=createTableExportController({server:(report,body,signal)=>{request={report,body,signal};return new Promise(resolve=>release=()=>resolve({blob:new Blob(['server']),filename:'Сотрудники.xlsx'}));},download:()=>downloads++});
 const input=options();input.spec.source.context={graph_revision:'9223372036854775807'};input.query.filters=[{field:'active',op:'in',values:[false,null]}];
 const running=c.start(input);input.query.filters=[];input.spec.source.context.graph_revision='2';
 assert.deepEqual(request.body,{format:'xlsx',schema_version:1,view:'default',table_query:{version:1,filters:[{field:'active',op:'in',values:[false,null]}],sort:[]},columns:['name'],context:{graph_revision:'9223372036854775807'}});
 c.cancel();assert.equal(request.signal.aborted,true);release();await running;assert.equal(downloads,0);
});
test('late server completion cannot download after a new export or private denial',async()=>{
 const pending=[],downloads=[];let current=true;
 const c=createTableExportController({server:(_,request,signal)=>new Promise(resolve=>pending.push({request,signal,resolve})),download:(_,name)=>downloads.push(name)});
 const old=c.start(options());const input=options();input.ticket={current:()=>current};const next=c.start(input);
 pending[0].resolve({blob:new Blob(['old']),filename:'old.xlsx'});await old;assert.equal(pending[0].signal.aborted,true);assert.deepEqual(downloads,[]);
 current=false;pending[1].resolve({blob:new Blob(['new']),filename:'new.xlsx'});await next;assert.deepEqual(downloads,[]);
});
test('server wrapper captures the graph revision of the displayed access page for export',async()=>{
 const React=await import('react'),{renderToStaticMarkup}=await import('react-dom/server');let captured;
 const table={data:{items:[],next_cursor:null,graph_revision:'9223372036854775807'},state:{query:{version:1,filters:[],sort:[]},setQuery:()=>{}},pagination:{canPrevious:false,onPrevious:()=>{},onNext:()=>{}},refresh:()=>{},refreshDisabled:false,isFetching:false};
 const {ServerEntityTable}=loadDependency('@/components/common/ServerEntityTable',parent,{'../../hooks/useServerTable':{useServerTable:()=>table},'./PulseTable':{PulseTable:props=>{captured=props;return null;}}});
 const spec={reportKey:'access-users',view:'default',schemaVersion:1,enabled:true,columns:[],source:{kind:'server',context:{}}};
 renderToStaticMarkup(React.createElement(ServerEntityTable,{tableKey:'users',fields:[],read:async()=>table.data,columns:[],exportSpec:spec}));
 assert.equal(captured.exportSpec.source.graphRevision,'9223372036854775807');
 let body;await createTableExportController({server:async(_,request)=>{body=request;return null;}}).start({...options(),spec:captured.exportSpec});
 assert.equal(body.context.graph_revision,'9223372036854775807');assert.deepEqual(spec.source.context,{});
});
