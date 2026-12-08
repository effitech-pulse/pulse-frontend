import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deviationFundOptions,readDeviationQuery,deviationFundLink,readDeviationFund} from '../src/lib/deviationSelection.ts';
const selection={well_ids:['9007199254740993'],ngdu_ids:['-900'],department_ids:['0'],search:'А',include_archived:true};
test('fund catalogue preserves exact IDs, restricts orgs to accessible wells and retains selected unavailable IDs',()=>{
 const result=deviationFundOptions([{id:'7',well_number:'A',ngdu:-900,department:0}], [{id:-900,name:'Connector'},{id:2,name:'Hidden'}],[],selection);
 assert.deepEqual(result.ngdus,[{value:'-900',label:'Connector'}]);
 assert.deepEqual(result.departments,[{value:'0',label:'ID 0'}]);
 assert.deepEqual(result.wells,[{value:'7',label:'A · ID Pulse 7'},{value:'9007199254740993',label:'ID Pulse 9007199254740993 · вне каталога'}]);
});
test('restored query keeps fund, as_of and exact signed/string IDs while rejecting malformed selection',()=>{
 const query={as_of:'2026-12-01T00:00:00.000001Z',selection,pair_id:'temp',direction:'above',mode:'absolute',threshold:15,view:'deviations'};
 const encode=q=>'?' + new URLSearchParams({deviation_query:JSON.stringify(q)});
 assert.deepEqual(readDeviationQuery(encode(query)),query);
 for(const bad of [{...selection,well_ids:'7'},{...selection,ngdu_ids:[-900]},{...selection,include_archived:'false'}])assert.equal(readDeviationQuery(encode({...query,selection:bad})),null);
});
test('switching from operating report transfers only supported fund and explicit snapshot',()=>{
 const href=deviationFundLink({version:1,filters:[{field:'ngdu_id',op:'in',values:['-900']},{field:'department_id',op:'in',values:['0']},{field:'well_number',op:'contains',value:'А'},{field:'state',op:'in',values:['operating']}],sort:[]},'2026-12-01T00:00:00Z');
 assert.deepEqual(readDeviationFund(href),{selection:{well_ids:[],ngdu_ids:['-900'],department_ids:['0'],search:'А',include_archived:true},as_of:'2026-12-01T00:00:00Z'});
 assert.equal(href.includes('operating'),false);
});
test('current-only archive restriction is preserved and archive-only cannot silently become all wells',()=>{
 const table=values=>({version:1,filters:[{field:'archived',op:'in',values}],sort:[]});
 assert.equal(readDeviationFund(deviationFundLink(table([false]))).selection.include_archived,false);
 assert.equal(readDeviationFund(deviationFundLink(table([false,true]))).selection.include_archived,true);
 assert.equal(deviationFundLink(table([true])),null);
});
test('unsafe numeric catalogue IDs are never offered as rounded Pulse IDs',()=>{
 const result=deviationFundOptions([{id:9007199254740992,well_number:'unsafe',ngdu:9007199254740992,department:0}],[],[],{well_ids:[],ngdu_ids:[],department_ids:[],search:'',include_archived:false});
 assert.deepEqual(result.wells,[]);assert.deepEqual(result.ngdus,[]);
});
test('own fund links with an invalid snapshot are blocked instead of losing the selected fund on restore',()=>{
 const table={version:1,filters:[{field:'well_id',op:'contains',value:'7'},{field:'ngdu_id',op:'in',values:['901']},{field:'archived',op:'in',values:[false]}],sort:[]};
 for(const asOf of ['bad-time','2025-08-06','2025-08-06T18:26:27','2025-02-31T18:26:27Z'])assert.equal(deviationFundLink(table,asOf),null,asOf);
 const restored=readDeviationFund(deviationFundLink(table,'2025-08-06T18:26:27.000001Z'));
 assert.deepEqual(restored,{selection:{well_ids:['7'],ngdu_ids:['901'],department_ids:[],search:'',include_archived:false},as_of:'2025-08-06T18:26:27.000001Z'});
});

test('deviations tab carries only what the user selected; otherwise the form keeps its defaults',async()=>{
 const {deviationTabSearch}=await import('../src/lib/deviationSelection.ts');
 const table=filters=>({version:1,filters,sort:[]});
 for(const untouched of [table([]),table([{field:'state',op:'in',values:['idle']}])])assert.equal(deviationTabSearch(untouched,''),'?view=deviations');
 assert.deepEqual(readDeviationFund(deviationTabSearch(table([{field:'ngdu_id',op:'in',values:['901']}]),'')),{selection:{well_ids:[],ngdu_ids:['901'],department_ids:[],search:'',include_archived:true}});
 assert.equal(readDeviationFund(deviationTabSearch(table([{field:'archived',op:'in',values:[false]}]),'')).selection.include_archived,false);
 assert.equal(readDeviationFund(deviationTabSearch(table([]),'2025-08-06T18:26:27Z')).as_of,'2025-08-06T18:26:27Z');
 assert.equal(deviationTabSearch(table([{field:'archived',op:'in',values:[true]}]),''),'?view=deviations');
});
