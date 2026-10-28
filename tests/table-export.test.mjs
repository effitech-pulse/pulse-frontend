import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/lib/tableExport.ts',import.meta.url).pathname;
const exported=()=>loadDependency('@/lib/tableExport',parent,{});
const columns=[{key:'id',header:'ID Pulse',kind:'int64'},{key:'value',header:'Значение',kind:'number'},{key:'flag',header:'Проверка',kind:'boolean'},{key:'text',header:'Описание',kind:'text'}];
test('export codecs preserve scalar cells, exact text IDs, formula text and CSV escaping',async()=>{
 const lib=exported();assert.equal(typeof lib.encodeTableExport,'function');
 const document={columns,rows:[['9223372036854775807',0,false,' =SUM(A1);"строка"\nещё'],['2',-1.5,null,'обычный']],metadata:{reportKey:'test',query:{version:1,filters:[],sort:[]}}};
 const xlsx=await lib.encodeTableExport(document,'xlsx');
 const book=XLSX.read(await xlsx.arrayBuffer(),{type:'array'});
 assert.deepEqual(XLSX.utils.sheet_to_json(book.Sheets['Данные'],{header:1,defval:null})[1],['9223372036854775807',0,'Нет',' =SUM(A1);"строка"\nещё']);
 assert.equal(book.Sheets['Данные'].A2.t,'s');assert.equal(book.Sheets['Данные'].D2.f,undefined);
 const csv=await lib.encodeTableExport(document,'csv');const bytes=new Uint8Array(await csv.arrayBuffer());
 assert.deepEqual([...bytes.slice(0,3)],[239,187,191]);
 const text=new TextDecoder().decode(bytes);assert.ok(text.includes('0;Нет;"\' =SUM(A1);""строка""\nещё"\r\n'));assert.ok(text.includes(';-1,5;;обычный'));
});
test('controller captures full local selection synchronously and blocks stale/aborted download',async()=>{
 const lib=exported();assert.equal(typeof lib.createTableExportController,'function');
 const rows=[{id:'2',value:2},{id:'1',value:0},{id:'3',value:3}];let alive=true,downloaded=[];let finish;
 const controller=lib.createTableExportController({encode:document=>new Promise(resolve=>{finish=()=>resolve(new Blob([JSON.stringify(document)]));}),download:(...args)=>downloaded.push(args)});
 const options={spec:{reportKey:'test',view:'default',schemaVersion:1,enabled:true,columns:[{key:'id',read:r=>r.id},{key:'value',read:r=>r.value}],source:{kind:'local',complete:true,rows}},schema:{fields:[{key:'value',label:'Значение',kind:'number',read:r=>r.value}],defaultSort:[],rowId:r=>r.id},query:{version:1,filters:[{field:'value',op:'range',from:0,to:2}],sort:[{field:'value',direction:'asc'}]},columns:columns.slice(0,2),ticket:{current:()=>alive},format:'csv'};
 const first=controller.start(options);rows[1].value=99;options.query.filters=[];finish();await first;
 const captured=JSON.parse(await downloaded[0][0].text());assert.deepEqual(captured.rows,[['1',0],['2',2]]);
 downloaded=[];const second=controller.start(options);alive=false;finish();await second;assert.equal(downloaded.length,0);
 alive=true;const third=controller.start(options);controller.cancel();finish();await third;assert.equal(downloaded.length,0);
});
test('local export rejects resource limits and invalid exact IDs without partial file',async()=>{
 const {encodeTableExport}=exported();
 for(const value of ['01','9223372036854775808','1.5'])await assert.rejects(()=>encodeTableExport({columns:[columns[0]],rows:[[value]],metadata:{}},'xlsx'),/int64/);
 await assert.rejects(()=>encodeTableExport({columns:[columns[3]],rows:[['x'.repeat(32768)]],metadata:{}},'csv'),/32767/);
 await assert.rejects(()=>encodeTableExport({columns:Array.from({length:65},()=>columns[3]),rows:[],metadata:{}},'csv'),/64/);
});
test('empty local selection and server204 report no data and never download',async()=>{
 const {createTableExportController}=exported();let downloads=0;
 const options={spec:{reportKey:'test',view:'default',schemaVersion:1,enabled:true,columns:[],source:{kind:'local',complete:true,rows:[]}},schema:{fields:[],defaultSort:[],rowId:r=>r.id},query:{version:1,filters:[],sort:[]},columns:[columns[0]],ticket:{current:()=>true},format:'csv'};
 const c=createTableExportController({server:async()=>null,download:()=>downloads++});
 assert.equal(await c.start(options),'empty');options.spec.source={kind:'server',context:{}};assert.equal(await c.start(options),'empty');assert.equal(downloads,0);
});
test('local codecs enforce the shared64MiB payload and20MiB file budgets and honor cancellation',async()=>{
 const {encodeTableExport}=exported(),text='x'.repeat(32767),document={columns:[columns[3]],rows:Array.from({length:2049},()=>[text]),metadata:{}};
 await assert.rejects(()=>encodeTableExport(document,'csv'),/64 МиБ/);
 await assert.rejects(()=>encodeTableExport({...document,rows:document.rows.slice(0,641)},'csv'),/20 МиБ/);
 const controller=new AbortController();controller.abort();await assert.rejects(()=>encodeTableExport({columns:[columns[3]],rows:[['text']],metadata:{}},'xlsx',controller.signal),error=>error.name==='AbortError');
});
test('CSV keeps the canonical minimum int64 unchanged while guarding formula text',async()=>{
 const {encodeTableExport}=exported();const file=await encodeTableExport({columns:[columns[0],columns[3]],rows:[['-9223372036854775808','-SUM(A1)']],metadata:{}},'csv');
 assert.ok((await file.text()).includes("\r\n-9223372036854775808;'-SUM(A1)\r\n"));
});
