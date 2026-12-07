import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';
function nodes(value,result=[]){if(!value||typeof value!=='object')return result;if(Array.isArray(value)){value.forEach(child=>nodes(child,result));return result;}if(value.props){result.push(value);nodes(value.props.children,result);}return result;}
test('multiple selection preserves null, false, zero and string values and clears only its field',()=>{
 const jsx=(type,props)=>({type,props});
 const hooks={useMemo:fn=>fn(),useEffect:()=>{},useRef:value=>({current:value}),useState:value=>[value,()=>{}]};
 const antd={theme:{useToken:()=>({token:{}})}};for(const name of ['Alert','Button','Checkbox','Empty','Input','Pagination','Popover','Select','Space','Table','Tooltip'])antd[name]=()=>null;
 const {PulseTable}=loadDependency('@/components/common/PulseTable',new URL('../src/components/common/PulseTable.tsx',import.meta.url).pathname,{react:hooks,'react/jsx-runtime':{jsx,jsxs:jsx},antd});
 const values=[null,false,0,'0'];const fields=[{key:'state',label:'Состояние',kind:'enum',read:r=>r.state,options:values.map((value,i)=>({value,label:`Вариант ${i}`}))}];
 let query={version:1,sort:[{field:'state',direction:'asc'}],filters:[{field:'state',op:'in',values},{field:'other',op:'contains',value:'keep'}]};
 const tree=PulseTable({mode:'local',rows:[],schema:{fields,defaultSort:[],rowId:r=>r.id},columns:[{key:'state',title:'Состояние'}],query,onQueryChange:next=>{query=next;},pagination:{page:1,pageSize:20,onPageChange:()=>{}}});
 const column=nodes(tree).find(node=>node.type===antd.Table).props.columns[1];const owner=nodes(column.children[0].title).find(node=>node.props.fields);const field=nodes(owner.type(owner.props)).find(node=>node.props.field);const select=nodes(field.type(field.props)).find(node=>node.type===antd.Select);
 assert.ok(select,'enum uses the native multiple Select');assert.equal(select.props.mode,'multiple');assert.equal(select.props.maxTagCount,'responsive');
 assert.equal(new Set(select.props.value).size,4);select.props.onChange(select.props.value);assert.deepEqual(query.filters[1],{field:'state',op:'in',values});
 select.props.onChange([]);assert.deepEqual(query.filters,[{field:'other',op:'contains',value:'keep'}]);assert.deepEqual(query.sort,[{field:'state',direction:'asc'}]);
});
function statefulField(field,initial){
 let current,index,query={version:1,filters:initial?[initial]:[],sort:[]},focus=0;
 const slots=new Map(),jsx=(type,props)=>({type,props});
 const hooks={useMemo:fn=>fn(),useEffect:()=>{},useState:initial=>{const owner=current,i=index++;if(!(i in owner))owner[i]=typeof initial==='function'?initial():initial;return [owner[i],next=>owner[i]=typeof next==='function'?next(owner[i]):next];},useRef:initial=>{const i=index++;return current[i]??(current[i]={current:initial});}};
 const antd={theme:{useToken:()=>({token:{}})}};for(const name of ['Alert','Button','Checkbox','Empty','Input','Pagination','Popover','Select','Space','Table','Tag','Tooltip'])antd[name]=()=>null;
 const {PulseTable}=loadDependency('@/components/common/PulseTable',new URL('../src/components/common/PulseTable.tsx',import.meta.url).pathname,{react:hooks,'react/jsx-runtime':{jsx,jsxs:jsx},antd});
 const render=(id,component,props)=>{current=slots.get(id)??[];slots.set(id,current);index=0;return component(props);};
 const view=()=>{
  const tree=render('table',PulseTable,{mode:'local',rows:[],columns:[{key:field.key,title:field.label}],schema:{fields:[field],defaultSort:[],rowId:r=>r.id},query,onQueryChange:next=>query=next,pagination:false});
  const owner=nodes(nodes(tree).find(n=>n.type===antd.Table).props.columns[1].children[0].title).find(n=>n.props.fields);
  const child=nodes(render('owner',owner.type,owner.props)).find(n=>n.props.field);
  const content=render('field',child.type,child.props),popover=nodes(content).find(n=>n.type===antd.Popover);
  const trigger=popover&&nodes(popover.props.children).find(n=>n.type==='button');if(trigger)trigger.props.ref.current={focus:()=>focus++};
  return {content,popover,trigger,editor:popover?.props.content,select:nodes(content).find(n=>n.type===antd.Select)};
 };
 return {view,antd,get query(){return query;},get focus(){return focus;},replaceOptions:options=>{field={...field,options};}};
}
test('nullable Pulse ID applies immediately, mutually replaces null, rejects unsafe ID and Escape retains applied query',()=>{
 const h=statefulField({key:'id',label:'ID Pulse',kind:'pulseId',read:r=>r.id,options:[{value:null,label:'Без ID'}]});
 h.view().popover.props.onOpenChange(true);
 const input=()=>nodes(h.view().editor).find(n=>n.type===h.antd.Input);
 input().props.onChange({target:{value:'9007199254740993'}});assert.deepEqual(h.query.filters,[{field:'id',op:'contains',value:'9007199254740993'}]);
 assert.match(h.view().trigger.props['aria-label'],/9007199254740993/);
 input().props.onChange({target:{value:'9223372036854775808'}});assert.equal(h.query.filters[0].value,'9007199254740993');assert.ok(nodes(h.view().editor).some(n=>n.props.role==='alert'));
 nodes(h.view().editor).find(n=>n.type===h.antd.Checkbox).props.onChange({target:{checked:true}});assert.deepEqual(h.query.filters,[{field:'id',op:'in',values:[null]}]);assert.match(h.view().trigger.props['aria-label'],/Без ID/);
 input().props.onChange({target:{value:'42'}});assert.deepEqual(h.query.filters,[{field:'id',op:'contains',value:'42'}]);
 h.view().editor.props.onKeyDown({key:'Escape',stopPropagation(){}});assert.equal(h.view().popover.props.open,false);assert.equal(h.focus,1);assert.equal(h.query.filters[0].value,'42');
 nodes(h.view().content).find(n=>n.props.className==='pulse-table-filter-clear').props.onClick();assert.deepEqual(h.query.filters,[]);
 assert.ok(!nodes(h.view().editor).some(n=>n.props.children==='Применить'));
});
test('selected labels survive option replacement and selected typed values are excluded from candidates',()=>{
 const values=[null,false,0,'0'];const h=statefulField({key:'state',label:'Состояние',kind:'enum',read:r=>r.state,options:values.map((value,i)=>({value,label:`Сохранено ${i}`}))},{field:'state',op:'in',values});
 h.view();h.replaceOptions([{value:'next',label:'Следующая страница'}]);const select=h.view().select;
 assert.deepEqual(select.props.options.map(o=>o.label),['Следующая страница']);
 for(const [i,value] of select.props.value.entries()){
  const chip=select.props.tagRender({value,closable:true,onClose(){}});assert.equal(chip.props.title,`Сохранено ${i}`);
 }
 select.props.onChange(select.props.value);assert.deepEqual(h.query.filters[0].values,values);
});
test('nullable text shares one immediate field editor and exposes full long summary',()=>{
 const h=statefulField({key:'name',label:'Название',kind:'text',read:r=>r.name,options:[{value:null,label:'Не указано'}]});
 h.view().popover.props.onOpenChange(true);const value='Длинное название '.repeat(15);
 nodes(h.view().editor).find(n=>n.type===h.antd.Input).props.onChange({target:{value}});
 assert.deepEqual(h.query.filters,[{field:'name',op:'contains',value}]);assert.equal(h.view().trigger.props.title,value);
 nodes(h.view().editor).find(n=>n.type===h.antd.Checkbox).props.onChange({target:{checked:true}});
 assert.deepEqual(h.query.filters,[{field:'name',op:'in',values:[null]}]);assert.equal(h.view().trigger.props.title,'Не указано');
});
