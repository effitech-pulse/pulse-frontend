import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import * as Ant from 'antd';
import dayjs from 'dayjs';
import {readFileSync} from 'node:fs';
import {createRequire,Module} from 'node:module';
import path from 'node:path';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';
const parent=new URL('../src/components/telemetry/TelemetryWorkspace.tsx',import.meta.url).pathname;
function nodes(tree){const result=[];React.Children.forEach(tree,node=>{if(React.isValidElement(node)){result.push(node);result.push(...nodes(node.props.children));}});return result;}

// Executes the actual ordinary workspace/import functions with persistent hook
// frames and their effects. This source harness is not React DOM/browser proof.
function ordinaryHarness({loaded=false,visible=true}={}){
 const actions=[],views=[];let mode='parameters',frame,cursor=0,queries=[];let ordinary,imported,importKey;
 const dialogFrame={state:[],effects:[],pending:[]};
 const empty=()=>({state:[],effects:[],pending:[]});
 const hooks={...React,useMemo:fn=>fn(),useState(initial){const i=cursor++;if(!frame.state[i])frame.state[i]={value:typeof initial==='function'?initial():initial};const slot=frame.state[i];return [slot.value,value=>slot.value=typeof value==='function'?value(slot.value):value];},useRef(initial){const i=cursor++;return frame.state[i]??(frame.state[i]={current:initial});},useEffect(fn,deps){const owner=frame,i=cursor++,old=owner.effects[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j])))owner.pending.push(()=>{old?.cleanup?.();owner.effects[i]={deps,cleanup:fn()};});}};
 const require=createRequire(import.meta.url);const dialogFile=require.resolve('rc-dialog/lib/DialogWrap.js');
 const dialogModule=new Module(dialogFile);dialogModule.filename=dialogFile;dialogModule.paths=Module._nodeModulePaths(path.dirname(dialogFile));dialogModule.require=id=>id==='react'?hooks:createRequire(dialogFile)(id);dialogModule._compile(readFileSync(dialogFile,'utf8'),dialogFile);const DialogWrap=dialogModule.exports.default;
 const invoke=(component,props,owner)=>{frame=owner;cursor=0;const tree=component(props);const effects=owner.pending.splice(0);effects.forEach(fn=>fn());return tree;};
 const {TelemetryWorkspace}=loadDependency('@/components/telemetry/TelemetryWorkspace',parent,{'@/lib/uaIntents':{recordUAUse:a=>actions.push(a),recordUARead:a=>actions.push(a),uaOperationHeaders:()=>({})},'@/hooks/useUA':{useUAView:(...args)=>views.push(args)},
  react:hooks,antd:{...Ant,App:{useApp:()=>({message:{success(){},error(){}}})}},
  '@/api/integrations':{integrationsApi:{ingest:async()=>{}}},
  'react-router-dom':{useSearchParams:()=>[new URLSearchParams(`tab=telemetry&daily_mode=${mode}`)],useLocation:()=>({pathname:'/wells/1004',hash:''}),useNavigate:()=>()=>{},Link:()=>null},
  '@tanstack/react-query':{useQueryClient:()=>({invalidateQueries:async()=>{}}),useQuery:options=>{queries.push(options);return options.queryKey[0]==='telemetry'&&loaded?{data:{points:[]},isLoading:false,isError:false}:{data:undefined};}},
 });
 function render(){queries=[];const root=TelemetryWorkspace({wellId:'1004',visible});const p=nodes(root).find(node=>node.type?.name==='ParametersWorkspace');if(!p){ordinary=undefined;imported=undefined;return {root,param:null,importTree:null,queries};}
  ordinary??=empty();const param=invoke(p.type,p.props,ordinary);const modal=nodes(param).find(node=>node.props.title==='Импорт телеметрии');
  const importElement=modal?.props.children;
  // Drive the actual installed dialog's animation state, including the first
  // reopen render before its visible-effect restores animatedVisible.
  const wrapped=invoke(DialogWrap,{visible:modal.props.open,destroyOnClose:modal.props.destroyOnClose,children:importElement},dialogFrame);
  const afterLeave=wrapped?.props.children.props.children.props.afterClose;
  if(importKey!==importElement.key){imported=undefined;importKey=importElement.key;}
  if(wrapped&&(modal.props.open||imported)){imported??=empty();}else imported=undefined;
  const importTree=imported?invoke(importElement.type,importElement.props,imported):null;
  return {root,param,modal,importTree,queries,afterLeave};
 }
 return {actions,views,render,mode:value=>{mode=value;return render();},settle:()=>{render();return render();}};
}
test('FE-R1 ordinary compare period/channels/zoom and import draft survive daily and history return',async()=>{
 const h=ordinaryHarness();h.settle();let snapshot=h.render();
 const get=(predicate)=>{const found=nodes(h.render().param).find(predicate);assert.ok(found);return found;};
 get(n=>n.props['aria-label']==='Вид телеметрии').props.onChange('compare');h.settle();
 const ranges=nodes(h.render().param).filter(n=>n.type===Ant.DatePicker.RangePicker);
 ranges[0].props.onChange([dayjs('2026-08-01'),dayjs('2026-08-31')]);ranges.at(-1).props.onChange([dayjs('2026-07-01'),dayjs('2026-07-31')]);h.settle();
 get(n=>n.type===Ant.Checkbox.Group).props.onChange(['Ia','F_out']);h.settle();get(n=>n.props['aria-label']==='Временной интервал графика').props.onChange([200,800]);
 get(n=>n.props.menu?.items?.some(x=>x.key==='import')).props.menu.onClick({key:'import'});snapshot=h.settle();assert.ok(snapshot.importTree);
 nodes(snapshot.importTree).find(n=>n.props['aria-label']==='Кодировка CSV').props.onChange('windows-1251');
 nodes(snapshot.importTree).find(n=>n.props['aria-label']==='Разделитель CSV').props.onChange(';');
 const assertPreserved=()=>{const s=h.render();assert.ok(s.param,'ordinary workspace must retain its mounted instance');const list=nodes(s.param);assert.equal(list.find(n=>n.props['aria-label']==='Вид телеметрии').props.value,'compare');const range=list.filter(n=>n.type===Ant.DatePicker.RangePicker);assert.equal(range[0].props.value[0].format('YYYY-MM-DD'),'2026-08-01');assert.equal(range.at(-1).props.value[0].format('YYYY-MM-DD'),'2026-07-01');assert.deepEqual(list.find(n=>n.type===Ant.Checkbox.Group).props.value,['Ia','F_out']);assert.deepEqual(list.find(n=>n.props['aria-label']==='Временной интервал графика').props.value,[200,800]);assert.ok(s.importTree);assert.equal(nodes(s.importTree).find(n=>n.props['aria-label']==='Кодировка CSV').props.value,'windows-1251');assert.equal(nodes(s.importTree).find(n=>n.props['aria-label']==='Разделитель CSV').props.value,';');return s;};
 h.mode('daily');snapshot=assertPreserved();assert.ok(nodes(snapshot.root).some(n=>n.props.hidden===true),'inactive ordinary subtree must be hidden');assert.ok(snapshot.queries.every(q=>q.enabled===false));assert.equal(snapshot.modal.props.open,false);
 snapshot.afterLeave();h.render();h.mode('parameters');assertPreserved();
 // The same URL state changes are used by browser back/forward.
 snapshot=h.mode('daily');snapshot.afterLeave();h.render();h.mode('parameters');snapshot=assertPreserved();assert.equal(snapshot.modal.props.open,true);
 // Explicit user cancel must still discard the draft, even though mode hiding retains it.
 snapshot.modal.props.onCancel();snapshot=h.render();snapshot.afterLeave?.();h.render();
 nodes(h.render().param).find(n=>n.props.menu?.items?.some(x=>x.key==='import')).props.menu.onClick({key:'import'});snapshot=h.settle();
 assert.equal(nodes(snapshot.importTree).find(n=>n.props['aria-label']==='Кодировка CSV').props.value,'utf-8');assert.equal(nodes(snapshot.importTree).find(n=>n.props['aria-label']==='Разделитель CSV').props.value,',');
 nodes(snapshot.importTree).find(n=>n.props['aria-label']==='Кодировка CSV').props.onChange('windows-1251');
 await snapshot.modal.props.children.props.onImport([]);snapshot=h.render();snapshot.afterLeave?.();h.render();
 nodes(h.render().param).find(n=>n.props.menu?.items?.some(x=>x.key==='import')).props.menu.onClick({key:'import'});snapshot=h.settle();
 assert.equal(nodes(snapshot.importTree).find(n=>n.props['aria-label']==='Кодировка CSV').props.value,'utf-8','successful import discards its completed draft');
});
test('FE-R2 real Ant SSR exposes named radio groups and native checked radio labels',()=>{
 const {DailyChoice}=loadDependency('@/components/telemetry/DailyFlowPanel',parent);
 for(const [label,value,options] of [['Режим телеметрии','daily',[{value:'parameters',label:'Параметры'},{value:'daily',label:'Суточный дебит'}]],['Период суточного дебита',30,[{value:7,label:'7 дней'},{value:30,label:'30 дней'},{value:90,label:'90 дней'}]]]){
  const html=renderToStaticMarkup(React.createElement(DailyChoice,{label,value,options,onChange:()=>{}}));
  assert.ok([...html.matchAll(/<[^>]+>/g)].some(([tag])=>/role="radiogroup"/.test(tag)&&tag.includes(`aria-label="${label}"`)),`missing semantic group: ${label}`);
  assert.equal((html.match(/type="radio"/g)??[]).length,options.length);assert.equal((html.match(/checked=""/g)??[]).length,1);for(const option of options)assert.ok(html.includes(option.label));
 }
});

test('UA FE07 explicit period A/B and channel Apply count once each; render/zoom/mode do not',()=>{const h=ordinaryHarness();h.settle();assert.deepEqual(h.actions,[]);nodes(h.render().param).find(n=>n.props['aria-label']==='Вид телеметрии').props.onChange('compare');let ranges=nodes(h.render().param).filter(n=>n.type===Ant.DatePicker.RangePicker);ranges[0].props.onChange([dayjs('2026-08-01'),dayjs('2026-08-31')]);h.settle();ranges=nodes(h.render().param).filter(n=>n.type===Ant.DatePicker.RangePicker);ranges.at(-1).props.onChange([dayjs('2026-07-01'),dayjs('2026-07-31')]);h.settle();assert.equal(h.actions.filter(a=>a==='telemetry.apply').length,2);nodes(h.render().param).find(n=>n.props.title==='Параметры телеметрии').props.extra.props.onClick();h.settle();assert.equal(h.actions.filter(a=>a==='telemetry.apply').length,3);nodes(h.render().param).find(n=>n.props['aria-label']==='Временной интервал графика').props.onChange([200,800]);h.mode('daily');h.mode('parameters');h.settle();assert.equal(h.actions.filter(a=>a==='telemetry.apply').length,3);});

test('UA FE01 retained hidden telemetry does not record a loaded view; visible empty success does',()=>{const hidden=ordinaryHarness({loaded:true,visible:false});hidden.settle();assert.equal(hidden.views.at(-1)[1],false);assert.ok(hidden.render().queries.some(q=>q.queryKey[0]==='telemetry'&&q.enabled===true),'visibility instrumentation must preserve existing query behavior');const visible=ordinaryHarness({loaded:true});visible.settle();assert.equal(visible.views.at(-1)[1],true);const pending=ordinaryHarness();pending.settle();assert.equal(pending.views.at(-1)[1],false);});
