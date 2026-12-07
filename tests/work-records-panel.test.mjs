import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {readFileSync} from 'node:fs';
import {loadDependency} from './load-dependency.mjs';
const fixture=name=>JSON.parse(readFileSync(new URL(`./fixtures/work-records/${name}.json`,import.meta.url),'utf8'));
globalThis.requestAnimationFrame=callback=>{callback();return 0;};
globalThis.window={addEventListener:()=>{},removeEventListener:()=>{}};
const file=new URL('../src/components/work-records/WorkRecordsPanel.tsx',import.meta.url).pathname;
function scenario({permissions=['wells.read','work_records.read','work_records.update','work_records.import','work_records.export'],blocked=false}={}){
 const slots=[];let cursor=0;const requests=[],queries=[],downloads=[],invalidations=[],removed=[];let exportError=null;const access=new Set(permissions);let current=true;
 const hooks={...React,useEffect:(effect,deps)=>{const i=cursor++;if(!slots[i]||!deps||deps.some((dep,index)=>dep!==slots[i].deps?.[index])){slots[i]={deps};effect();}},useCallback:fn=>{cursor++;return fn;},useMemo:fn=>{const i=cursor++;if(!slots[i])slots[i]={value:fn()};return slots[i].value;},useRef:initial=>{const i=cursor++;if(!slots[i])slots[i]={value:{current:initial}};return slots[i].value;},useState:initial=>{const i=cursor++;if(!slots[i])slots[i]={value:typeof initial==='function'?initial():initial};return [slots[i].value,value=>{slots[i].value=typeof value==='function'?value(slots[i].value):value;}];}};
 const table={state:{query:{version:1,filters:[{field:'description',op:'contains',value:'полная выборка'}],sort:[{field:'description',direction:'asc'},{field:'completed_on',direction:'desc'}]},setQuery:()=>{}},data:{items:[],next_cursor:null},pagination:{canPrevious:false,onPrevious:()=>{},onNext:()=>{}},isFetching:false,isError:false,refreshDisabled:false,refresh:()=>{}};
 const preview=fixture('apply-preview');preview.expires_at='2099-01-01T00:00:00Z';const receipt=fixture('apply-receipt');let commits=0;
 const boundary={react:hooks,'@/auth/AuthProvider':{useAuth:()=>({mode:'local',principal:{mechanism:'session',access_model:'rbac_v1',account_id:'8'},privateEpoch:3,privateBlocked:blocked,can:key=>access.has(key),capturePrivate:()=>({current:()=>current})})},'@tanstack/react-query':{useQueryClient:()=>({invalidateQueries:options=>{invalidations.push(options);return Promise.resolve();},cancelQueries:()=>Promise.resolve(),removeQueries:options=>removed.push(options),setQueryData:()=>{}}),useQuery:options=>{queries.push(options);return {data:options.queryKey[0]==='work-record-capabilities'?{mode:'active',generation:'1'}:options.queryKey[0]==='work-record-well'?{revision:'9007199254740994',archived_at:null}:undefined};}},'@/hooks/useServerTable':{useServerTable:(_key,_fields,_read,enabled)=>{requests.push({enabled});return table;}},'@/api/workRecords':{readWorkCapabilities:()=>{},readWorkRecords:()=>{},prepareWorkRecords:async(input,signal)=>{requests.push({input,signal});return preview;},commitWorkRecords:async(input,signal)=>{requests.push({commit:input,signal});if(commits++===0)throw new Error('response lost');return receipt;},exportWorkRecords:async(input,signal)=>{if(exportError)throw exportError;downloads.push({input,signal});return new Blob(['workbook']);}},'@/api/client':{apiClient:{},toApiError:error=>({message:error.message})},'react-router-dom':{useLocation:()=>({pathname:'/wells/9007199254740993',search:'?tab=history&run_id=7',hash:'#detail'}),useNavigate:()=>()=>{}}};
 const {WorkRecordsPanel}=loadDependency('@/components/work-records/WorkRecordsPanel',file,boundary);
 const render=()=>{cursor=0;return WorkRecordsPanel({wellId:'9007199254740993'});};
 const nodes=tree=>{const result=[];const visit=node=>React.Children.forEach(node,child=>{if(React.isValidElement(child)){result.push(child);visit(child.props.children);}});visit(tree);return result;};
 const find=predicate=>nodes(render()).find(predicate);const click=label=>{const node=find(node=>node.props.children===label&&node.props.onClick);assert.ok(node,`action ${label}`);node.props.onClick();};
 return {render,nodes,find,click,requests,queries,downloads,table,invalidations,removed,denyExport:()=>{exportError={isAxiosError:true,response:{status:403,data:{message:'denied'}}};},revoke:()=>{current=false;}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('actual React owner → prepare → unknown retry uses same UUID and refreshes only affected resources',async()=>{
 const view=scenario();view.render();view.click('Добавить работу');view.click('Внести архивный факт');let editor=view.find(node=>node.type.name==='WorkRecordEditor');assert.ok(editor);editor.props.onChange({...editor.props.row,description:'Работа',duration_hours:'0'});editor=view.find(node=>node.type.name==='WorkRecordEditor');editor.props.onCheck();await flush();
 let preview=view.find(node=>node.type.name==='WorkRecordPreview');assert.ok(preview);preview.props.onCommit(true);await flush();preview=view.find(node=>node.type.name==='WorkRecordPreview');assert.equal(preview.props.unknown,true);preview.props.onCommit(false);await flush();
 const calls=view.requests.filter(request=>request.commit);assert.equal(calls.length,2);assert.deepEqual(calls[0].commit,calls[1].commit);assert.ok(view.find(node=>node.type.name==='WorkRecordReceipt'));assert.ok(view.invalidations.some(value=>value.queryKey[1]==='work-records.1'));assert.ok(!view.invalidations.some(value=>value.queryKey.length===1));
});
test('actual export sends ordered full server query and revokes Blob URL after click',async()=>{
 const oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL,oldDocument=globalThis.document;const revoked=[];let clicked=0;
 URL.createObjectURL=()=> 'blob:private';URL.revokeObjectURL=url=>revoked.push(url);globalThis.document={createElement:()=>({click:()=>clicked++})};
 try{const view=scenario();view.render();view.click('Экспорт Excel');await flush();assert.equal(view.downloads.length,1);assert.equal(view.downloads[0].input.query,view.table.state.query);assert.deepEqual(view.downloads[0].input.well_ids,['9007199254740993']);assert.equal(clicked,1);assert.deepEqual(revoked,['blob:private']);}finally{URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;globalThis.document=oldDocument;}
});
test('work reader without equipment rights has no enabled equipment request; unavailable owner has no enabled reads',()=>{
 const reader=scenario({permissions:['wells.read','work_records.read']});reader.render();assert.ok(reader.queries.filter(query=>query.queryKey[0]==='equipment-passport').every(query=>!query.enabled));assert.ok(!reader.nodes(reader.render()).some(node=>node.props.children==='Добавить работу'));
 const denied=scenario({permissions:['wells.read']});denied.render();assert.ok(denied.queries.every(query=>query.enabled===false));assert.ok(denied.requests.every(request=>request.enabled===false));
});
test('scoped403 cancels own shared passport cache and rejects late private reads before I/O',async()=>{
 const view=scenario();view.render();const lateRead=view.queries.find(query=>query.queryKey[0]==='work-record-well').queryFn;
 view.denyExport();view.click('Экспорт Excel');await flush();view.render();
 assert.ok(view.removed.some(options=>options.predicate({queryKey:['equipment-passport',3,'9007199254740993']})));
 assert.ok(!view.removed.some(options=>options.predicate({queryKey:['equipment-passport',3,'other-well']})));
 await assert.rejects(lateRead({signal:new AbortController().signal}),error=>error.name==='AbortError');
});
test('local invalid physical decimal reaches actual editor inline issues and summary control target',async()=>{
 const view=scenario();view.render();view.click('Добавить работу');view.click('Внести архивный факт');let editor=view.find(node=>node.type.name==='WorkRecordEditor');
 editor.props.onChange({...editor.props.row,description:'Замена',kind:'replacement',intent:'apply_replacement',completed_on:null,replacement:{row_key:'manual-1',well_id:'9007199254740993',expected_well_revision:'2',expected_passport_revision:'3',slot:'pump',action:'replace',component_id:'6',installation_id:'7',change_reason:'',source_reference:'',pump_nominal_flow_m3_day:'abc'}});
 editor=view.find(node=>node.type.name==='WorkRecordEditor');editor.props.onCheck();await flush();editor=view.find(node=>node.type.name==='WorkRecordEditor');
 assert.ok(editor.props.issues.some(issue=>issue.field==='pump_nominal_flow_m3_day'),'typed local validation issues must survive panel normalization');
 const oldDocument=globalThis.document;let focused=0;const control={parentElement:null,focus:()=>focused++};globalThis.document={getElementById:id=>id==='work-new-pump_nominal_flow_m3_day'?control:null};
 try{const summary=view.nodes(view.find(node=>node.props.role==='alert').props.children.props.description).find(node=>node.props.onClick&&React.Children.toArray(node.props.children).join('').includes('pump_nominal_flow_m3_day'));assert.ok(summary);assert.equal(summary.props.href,undefined);await summary.props.onClick();assert.equal(focused,1);}finally{globalThis.document=oldDocument;}

});

test('read-only work records preserve the list but require the existing export grant for table export',()=>{
 for(const allowed of [false,true]){
  const view=scenario({permissions:['wells.read','work_records.read',...(allowed?['work_records.export']:[])]});
  const table=view.find(node=>node.props.exportSpec?.reportKey==='workrecords');
  assert.ok(table);assert.equal(table.props.exportSpec.enabled,allowed);assert.equal(view.requests.at(-1).enabled,true);
  assert.equal(table.props.rowActions({id:'7'})[0].label,'Открыть');
 }
});
