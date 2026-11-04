import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createRequire,Module} from 'node:module';import path from 'node:path';
import React from 'react';import * as Ant from 'antd';import {renderToStaticMarkup} from 'react-dom/server';
import {loadDependency} from './load-dependency.mjs';
const require=createRequire(import.meta.url);
function installedModule(id,overrides){const filename=require.resolve(id),local=createRequire(filename),mod=new Module(filename);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));mod.require=name=>Object.hasOwn(overrides,name)?overrides[name]:local(name);mod._compile(readFileSync(filename,'utf8'),filename);return mod.exports;}
for(const [mode,first]of [['create','title'],['edit','title'],['reassign','assignee_id'],['feedback-description','description'],['feedback-contact','contact_text']])test(`installed Ant validation focuses only its ${mode} form first error and ignores stale unmounted fields`,()=>{
 // Run the installed Form's actual onInternalFinishFailed and useForm focus path.
 // Only scrolling/native-element recognition and the rc submission boundary are adapted for Node.
 let submitted,own;const focus=[],frames=[];
 const hook=installedModule('antd/lib/form/hooks/useForm.js',{'scroll-into-view-if-needed':{__esModule:true,default(){}},'rc-util/lib/Dom/findDOMNode':{getDOM:ref=>ref?.nativeElement}});
 const rc=require('rc-field-form');const InstalledForm=installedModule('antd/lib/form/Form.js',{'./hooks/useForm':hook,'rc-field-form':{...rc,__esModule:true,default:props=>{submitted=props.onFinishFailed;return null;}}}).default;
 const Form=Object.assign(props=>React.createElement(InstalledForm,props),Ant.Form,{useForm:()=>{const result=hook.default();own=result[0];return result;}});
 const feedback=mode.startsWith('feedback'),name=feedback?'UAFeedbackForm':'UATaskForm';const Component=loadDependency('@/components/ua/'+name,new URL('../src/index.ts',import.meta.url).pathname,{antd:{...Ant,Form}})[name];
 renderToStaticMarkup(React.createElement(Component,{enabled:true,mode,managed:true,task:{task_id:'4',links:[]},draft:null,pending:false,onChange(){},onSubmit(){throw new Error('validation must not submit');}}));
 const previous={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame};const background={focus:()=>focus.push('feedback')},field={focus:()=>focus.push(first)},lookups=[];
 globalThis.document={querySelector:()=>background,getElementById:id=>{lookups.push(id);return null;}};globalThis.requestAnimationFrame=fn=>{frames.push(fn);return frames.length;};
 const failure={values:{},errorFields:[{name:[first],errors:['required']},{name:['due_date'],errors:['required']}],outOfDate:false};
 try{own.__INTERNAL__.itemRef(first)({nativeElement:field,focus:()=>field.focus()});submitted(failure);frames.splice(0).forEach(fn=>fn());assert.deepEqual(focus,[first],'invalid background feedback must not steal task focus');assert.equal(frames.length,0);
  focus.length=0;own.__INTERNAL__.itemRef(first)(null);submitted(failure);frames.splice(0).forEach(fn=>fn());assert.deepEqual(focus,[],'stale form callback must not focus feedback or another task form');assert.ok(lookups.every(id=>id.startsWith(own.__INTERNAL__.name+'_')),'fallback lookup stays scoped to this unique Form name');
 }finally{for(const [key,value]of Object.entries(previous))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
