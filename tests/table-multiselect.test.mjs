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
 const column=nodes(tree).find(node=>node.type===antd.Table).props.columns[0];const owner=nodes(column.children[0].title).find(node=>node.props.fields);const field=nodes(owner.type(owner.props)).find(node=>node.props.field);const select=nodes(field.type(field.props)).find(node=>node.type===antd.Select);
 assert.ok(select,'enum uses the native multiple Select');assert.equal(select.props.mode,'multiple');assert.equal(select.props.maxTagCount,undefined);
 assert.equal(new Set(select.props.value).size,4);select.props.onChange(select.props.value);assert.deepEqual(query.filters[1],{field:'state',op:'in',values});
 select.props.onChange([]);assert.deepEqual(query.filters,[{field:'other',op:'contains',value:'keep'}]);assert.deepEqual(query.sort,[{field:'state',direction:'asc'}]);
});
