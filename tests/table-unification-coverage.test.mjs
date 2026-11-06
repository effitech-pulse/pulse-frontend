import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const root=new URL('../src/',import.meta.url).pathname;
const family=new Set(['PulseTable','LocalEntityTable','ServerEntityTable','LocalReportTable']);
function inspect(source,file){
 const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),errors=[],calls=[];
 const visit=node=>{
  if(ts.isImportDeclaration(node)&&node.moduleSpecifier.text==='antd'&&!node.importClause?.isTypeOnly){
   const bindings=node.importClause?.namedBindings;
   if(bindings&&ts.isNamedImports(bindings))for(const item of bindings.elements)if(!item.isTypeOnly&&(item.propertyName??item.name).text==='Table'&&file!=='components/common/PulseTable.tsx')errors.push('runtime Ant Table import');
  }
  if(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)){
   const name=node.tagName.getText(ast);
   if(name==='table')errors.push('native table');
   if(family.has(name))calls.push(name);
   for(const attr of node.attributes.properties)if(ts.isJsxAttribute(attr)&&attr.name.text==='variant')errors.push('alternate table skin');
  }
  if(ts.isIdentifier(node)&&node.text==='filterKeys')errors.push('multiple field binding');
  ts.forEachChild(node,visit);
 };visit(ast);return {errors,calls};
}
function files(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(path.join(dir,entry.name)):/\.tsx?$/.test(entry.name)?[path.join(dir,entry.name)]:[]);}
test('coverage guard rejects aliased runtime Table and native JSX while accepting type/export names',()=>{
 assert.deepEqual(inspect("import type {TableProps} from 'antd'; import {TableExportButton} from './TableExportButton';",'fixture.tsx').errors,[]);
 assert.match(inspect("import {Table as AntGrid} from 'antd'; const x=<AntGrid/>;",'fixture.tsx').errors.join(),/runtime Ant Table/);
 assert.match(inspect('const x=<table/>;','fixture.tsx').errors.join(),/native table/);
});
test('all49 inventoried product table surfaces use the shared renderer and singular bindings',()=>{
 let count=0;const errors=[];
 for(const file of files(root)){
  const name=path.relative(root,file),source=readFileSync(file,'utf8'),result=inspect(source,name);
  errors.push(...result.errors.map(error=>`${name}: ${error}`));
  if(!name.startsWith('components/common/'))count+=result.calls.length;
  assert.doesNotMatch(source,/pulse-table-compound|pulse-table-alerts/);
 }
 assert.deepEqual(errors,[]);assert.equal(count,49,'inventory surfaces must be explicitly updated when the product changes');
});
