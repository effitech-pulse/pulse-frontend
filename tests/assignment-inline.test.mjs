import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const parent=fileURLToPath(import.meta.url);
const ids=['9007199254740993','0','-9007199254740995'];
function harness(){
 const state=[];let pointer=0,effects=[],frames=[],overflowVisible=true;const focused=[];const doc={body:{name:'BODY'},activeElement:null};doc.activeElement=doc.body;let registeredRef=null;
 const boundaries={react:{useState(initial){const index=pointer++;if(!(index in state))state[index]=initial;return [state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef(initial){const index=pointer++;if(!(index in state))state[index]={current:initial};return state[index];},useId:()=> 'assignment-inline-test',useEffect(fn){effects.push(fn);}},antd:{Button:'Button'}};
 const {AssignmentPresentation,AssignmentOverflow}=loadDependency('@/components/access/AssignmentOverflow',parent,boundaries);
 assert.equal(typeof AssignmentPresentation,'function','stable presentation owner is required above disappearing overflow placeholder');
 function nodes(element,out=[]){if(Array.isArray(element))element.forEach(item=>nodes(item,out));else if(element?.props){out.push(element);nodes(element.props.children,out);}return out;}
 const trigger={ownerDocument:doc,closest:()=>null,getClientRects:()=>[{}],focus(){focused.push('overflow');doc.activeElement=trigger;}};
 const wrapper={isConnected:true,ownerDocument:doc,querySelectorAll:()=>overflowVisible?[trigger]:[],focus(){focused.push('wrapper');doc.activeElement=wrapper;}};
 return {focused,focusInput(){focused.push('input');doc.activeElement={name:'input'};return true;},active:()=>doc.activeElement===wrapper?'wrapper':doc.activeElement===trigger?'overflow':doc.activeElement?.name,tabAway(){doc.activeElement={name:'other-control'};},settleOverflow(){if(registeredRef)registeredRef(null);registeredRef=null;overflowVisible=false;if(doc.activeElement===trigger)doc.activeElement=doc.body;},setOverflowVisible(value){overflowVisible=value;},flush(){const queue=frames;frames=[];queue.forEach(fn=>fn());},render(extra={}){
  pointer=0;effects=[];const tree=AssignmentPresentation({label:'Назначенные роли',children:props=>React.createElement('Select',{...props,value:ids}),...extra});const all=nodes(tree);all[0].ref.current=wrapper;const collapse=all.find(n=>n.props.className==='access-assignment-collapse');if(collapse)collapse.ref.current={focus(){focused.push('collapse');doc.activeElement={name:'collapse'};}};
  const selected=all.find(n=>n.type==='Select');const rest=selected.props.maxTagCount==='responsive'?AssignmentOverflow(selected.props.maxTagPlaceholder([{value:ids[1]}]).props):null;const nextRef=rest?.type==='button'?rest.ref:null;if(registeredRef!==nextRef){if(registeredRef)registeredRef(null);registeredRef=nextRef;if(registeredRef)registeredRef(trigger);}
  const original=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=fn=>{frames.push(fn);return frames.length;};try{effects.forEach(fn=>fn());}finally{globalThis.requestAnimationFrame=original;}
  const select=all.find(n=>n.type==='Select');return {nodes:all,select,collapse,expand(){const node=select.props.maxTagPlaceholder([{value:ids[1]}]);const button=AssignmentOverflow(node.props);button.props.onClick({stopPropagation(){}});}};
 }};
}
for(const mode of ['readonly','editor'])test(`${mode}: expansion survives placeholder removal and keeps all IDs until explicit collapse`,()=>{
 const h=harness();const props={children:presentation=>React.createElement('Select',{...presentation,value:ids,disabled:mode==='readonly'})};let form=h.render(props);assert.equal(form.select.props.disabled,mode==='readonly');assert.equal(form.select.props.maxTagCount,'responsive');assert.equal(form.collapse,undefined);form.expand();form=h.render(props);assert.equal(form.select.props.disabled,mode==='readonly');assert.equal(form.select.props.maxTagCount,undefined);assert.deepEqual(form.select.props.value,ids);assert.ok(form.collapse);assert.deepEqual(h.focused,[],'focus waits for committed DOM');h.flush();assert.deepEqual(h.focused,['collapse']);
 form=h.render(props);assert.equal(form.select.props.maxTagCount,undefined,'ordinary rerender does not auto-collapse');form.collapse.props.onClick({stopPropagation(){}});form=h.render(props);assert.equal(form.select.props.maxTagCount,'responsive');h.flush();assert.deepEqual(h.focused,['collapse','overflow']);assert.deepEqual(form.select.props.value,ids);
});
test('collapse Escape restores visible overflow, otherwise uses editor input or stable readonly wrapper',()=>{
 for(const editable of [false,true]){const h=harness();const props=editable?{focusInput:()=>h.focusInput()}:{};let form=h.render(props);form.expand();form=h.render(props);h.flush();h.setOverflowVisible(false);let prevented=false;form.collapse.props.onKeyDown({key:'Escape',preventDefault(){prevented=true;},stopPropagation(){}});assert.equal(prevented,true);form=h.render(props);h.flush();assert.equal(h.focused.at(-1),editable?'input':'wrapper');}
});
test('inline overflow click/Enter/Space only expands and has no popup semantics or native title',()=>{
 const {AssignmentOverflow}=loadDependency('@/components/access/AssignmentOverflow',parent,{});let expanded=0;const button=AssignmentOverflow({omitted:[{value:ids[1]}],controls:'selected-tags',label:'Назначенные роли',onExpand:()=>expanded++});assert.equal(button.type,'button');assert.equal(button.props['aria-haspopup'],undefined);assert.equal(button.props['aria-controls'],'selected-tags');assert.equal(button.props.title,undefined);const event=key=>({key,preventDefault(){},stopPropagation(){}});button.props.onClick(event());button.props.onKeyDown(event('Enter'));button.props.onKeyDown(event(' '));assert.equal(expanded,3);assert.equal(button.props['aria-expanded'],false);
});

for(const editable of [false,true])test(`late responsive measurement removing the returned counter restores stable ${editable?'editor':'readonly'} focus`,()=>{
 const h=harness();const props=editable?{focusInput:()=>h.focusInput()}:{};let form=h.render(props);form.expand();form=h.render(props);h.flush();form.collapse.props.onClick({stopPropagation(){}});form=h.render(props);h.flush();assert.equal(h.active(),'overflow','first frame can focus the stale responsive count');h.settleOverflow();assert.equal(h.active(),editable?'input':'wrapper','late button removal needs a stable fallback, not BODY');assert.equal(h.focused.at(-1),editable?'input':'wrapper');
});
test('late responsive counter removal never takes focus back after the user tabs away',()=>{
 const h=harness();let form=h.render();form.expand();form=h.render();h.flush();form.collapse.props.onClick({stopPropagation(){}});form=h.render();h.flush();h.tabAway();const before=[...h.focused];h.settleOverflow();assert.equal(h.active(),'other-control');assert.deepEqual(h.focused,before);
});
test('ordinary rerender keeps the existing returned counter focused instead of detaching its ref',()=>{
 const h=harness();let form=h.render();form.expand();form=h.render();h.flush();form.collapse.props.onClick({stopPropagation(){}});form=h.render();h.flush();assert.equal(h.active(),'overflow');form=h.render();h.flush();assert.equal(h.active(),'overflow');assert.deepEqual(h.focused,['collapse','overflow']);
});

test('late counter removal uses the current disabled fallback without detaching focus on rerender',()=>{
 const h=harness();let form=h.render({focusInput:()=>h.focusInput()});form.expand();form=h.render({focusInput:()=>h.focusInput()});h.flush();form.collapse.props.onClick({stopPropagation(){}});form=h.render({focusInput:()=>h.focusInput()});h.flush();assert.equal(h.active(),'overflow');form=h.render({focusInput:()=>false});h.flush();assert.equal(h.active(),'overflow','changing the input capability cannot detach the stable trigger ref');h.settleOverflow();assert.equal(h.active(),'wrapper','a newly disabled editor needs the stable wrapper, not its old input callback');assert.deepEqual(h.focused,['collapse','overflow','wrapper']);
});
