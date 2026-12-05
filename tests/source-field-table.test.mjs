import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';
const field={field_id:'a:temperature',source_id:'a',source_name:'Модуль',key:'temperature',name:'Температура',type:'number',unit:'°C',column_enabled:true,filter_enabled:true,sort_enabled:false};
function table(fresh=true){const {OperatingReportTable}=loadDependency('@/components/operating/OperatingReportTable',fileURLToPath(import.meta.url));const report={schema_version:'operating-report-v1',normalized_query:{mode:'current'},totals:{well_count:'1'},source_columns:[field],items:[],groups:[]};return OperatingReportTable({report,fresh,pending:false,query:{version:1,filters:[],sort:[]},onQueryChange(){},onOpen(){},selectionLink(){return 'fixture';}}).props.children;}
test('dynamic cell renders dictionary name source unit and valid zero without exposing native forbidden sort',()=>{const rendered=table(),column=rendered.props.columns.find(c=>c.key==='source:a:temperature');assert.match(column.title,/Температура.*°C.*Модуль.*a/);assert.equal(column.sortKey,false);assert.equal(column.filterKey,false);const html=renderToStaticMarkup(column.render(null,{source_values:{'a:temperature':{value:0,status:'present'}}}));assert.match(html,/0 °C/);});
test('stale or revoked dynamic report metadata is hidden with its rows',()=>{assert.equal(table(false).props.columns.some(c=>c.key.startsWith('source:')),false);assert.deepEqual(table(false).props.page.items,[]);});
