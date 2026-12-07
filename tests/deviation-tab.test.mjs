import test from 'node:test';import assert from 'node:assert/strict';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {MemoryRouter} from 'react-router-dom';import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/pages/OperatingReportsPage.tsx',import.meta.url).pathname;
const auth={privateEpoch:1,privateBlocked:false,can:()=>true,capturePrivate:()=>({current:()=>true}),refreshSession:async()=>{}};
const state={capabilities:{enabled:true,can_read:true},report:null,reportFresh:false,pending:'',error:null,denied:false,draft:null,receipt:null};
const owner={state,set(){}};
function load(effects){
 return loadDependency('@/pages/OperatingReportsPage',parent,{'@/auth/AuthProvider':{useAuth:()=>auth},'../auth/AuthProvider':{useAuth:()=>auth},'../../auth/AuthProvider':{useAuth:()=>auth},'@/hooks/useOperatingReports':{useOperatingReports:()=>({state,owner})},react:{...React,useEffect:effect=>{effects.push(effect);}}});
}
const render=(url,element)=>renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:[url]},element));

test('the separate fund link is gone and the deviations tab opens the default form until a fund is chosen',()=>{
 const {OperatingReportsRoute}=load([]);
 const html=render('/operating-reports',React.createElement(OperatingReportsRoute));
 assert.doesNotMatch(html,/Проверить выбранный фонд/);
 assert.match(html,/href="\/operating-reports\?view=deviations"[^>]*>Отклонения от уставок/);
});

test('the operating page hands the chosen fund to the deviations tab',()=>{
 const effects=[],sent=[];
 const {OperatingReportsPage}=load(effects);
 const selection={table:{version:1,sort:[],filters:[{field:'ngdu_id',op:'in',values:['901']}]}};
 render('/operating-reports?selection='+encodeURIComponent(JSON.stringify(selection)),React.createElement(OperatingReportsPage,{onDeviationSearch:search=>sent.push(search)}));
 for(const effect of effects){try{effect();}catch{/* прочие эффекты страницы требуют браузера */}}
 assert.equal(sent.length,1);
 const fund=JSON.parse(new URLSearchParams(sent[0]).get('deviation_fund'));
 assert.deepEqual(fund.selection.ngdu_ids,['901']);
});
