import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/components/common/PageSpin.tsx',import.meta.url).pathname;
for(const [loading,error] of [[true,undefined],[false,{response:{status:500,data:{message:'retry'}}}]])test(`report header remains available on permitted loading=${loading}/500`,()=>{
 const {PageSpin}=loadDependency('@/components/common/PageSpin',parent,{});
 const html=renderToStaticMarkup(React.createElement(PageSpin,{keepReport:true,loading,error},React.createElement('button',null,'copy-report')));
 assert.match(html,/copy-report/);assert.match(html,loading?/ant-spin/:/ant-alert/);
});
for(const status of [401,403,404])test(`report header remains closed on ${status}`,()=>{
 const {PageSpin}=loadDependency('@/components/common/PageSpin',parent,{});
 const html=renderToStaticMarkup(React.createElement(PageSpin,{keepReport:true,loading:false,error:{response:{status}}},React.createElement('button',null,'copy-report')));assert.doesNotMatch(html,/copy-report/);
});
test('private boundary closes report header even with cached rows',()=>{
 const {PageSpin}=loadDependency('@/components/common/PageSpin',parent,{'@/auth/AuthProvider':{useAuth:()=>({privateBlocked:true})}});
 const html=renderToStaticMarkup(React.createElement(PageSpin,{keepReport:true,loading:true},React.createElement('button',null,'copy-report')));assert.doesNotMatch(html,/copy-report/);
});
test('empty saved event keeps both report actions and original empty copy',async()=>{
 const {readFileSync}=await import('node:fs'),{MemoryRouter}=await import('react-router-dom');
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/events-examples.json',import.meta.url)));
 const data=structuredClone(fixture.responses.details.map(item=>item.response.body).find(item=>item.detail.kind==='check'));
 data.detail.result.timeline=[];data.detail.result.contributions=[];
 const {EventDetailView}=loadDependency('@/components/events/EventDetailView',parent,{});
 const html=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:['/events/'+data.event.event_id]},React.createElement(EventDetailView,{data})));
 const regions=html.split('aria-label="Сохранённые вклады признаков"');assert.equal(regions.length,2);for(const region of regions)assert.match(region,/<button[^>]*aria-label="Скопировать параметры выборки"/);
 assert.match(html,/Сохранённых окон нет/);assert.match(html,/Сохранённых вкладов нет/);
});
