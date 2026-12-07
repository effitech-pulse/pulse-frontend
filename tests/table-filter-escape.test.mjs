import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDependency} from './load-dependency.mjs';

function nodes(value,result=[]){if(!value||typeof value!=='object')return result;if(Array.isArray(value)){for(const child of value)nodes(child,result);return result;}if(value.props){result.push(value);nodes(value.props.children,result);}return result;}
function harness(kind){
 let current,index,focused=0;
 const owners=new Map();
 const hooks={useMemo:fn=>fn(),useEffect:()=>{},useRef:initial=>{const slot=index++;return current[slot]??(current[slot]={current:initial});},useState:initial=>{const owner=current,slot=index++;if(!Object.hasOwn(owner,slot))owner[slot]=typeof initial==='function'?initial():initial;return [owner[slot],next=>{owner[slot]=typeof next==='function'?next(owner[slot]):next;}];}};
 const jsx=(type,props)=>({type,props});const antd={theme:{useToken:()=>({token:{}})}};
 for(const name of ['Alert','Button','Checkbox','Empty','Input','Pagination','Popover','Space','Table','Tooltip'])antd[name]=()=>null;
 const here=new URL('../src/components/common/PulseTable.tsx',import.meta.url).pathname;
 const {PulseTable}=loadDependency('@/components/common/PulseTable',here,{react:hooks,'react/jsx-runtime':{jsx,jsxs:jsx},antd});
 function render(id,component,props){current=owners.get(id)??[];owners.set(id,current);index=0;return component(props);}
 const fields=[{key:'first',kind,label:'Первая',read:r=>r.first},];
 const tree=render('table',PulseTable,{mode:'local',rows:[],schema:{fields,defaultSort:[],rowId:r=>r.id},columns:[{key:'first',title:'Колонка',filterKey:'first'}],query:{version:1,filters:[],sort:[]},onQueryChange:()=>{},pagination:{page:1,pageSize:20,onPageChange:()=>{}}});
 const columns=nodes(tree).find(node=>node.type===antd.Table).props.columns;
 const ownerElement=nodes(columns[1].children[0].title).find(node=>node.props.fields);
 function view(){
  const ownerTree=render('owner',ownerElement.type,ownerElement.props);
  const fieldElement=nodes(ownerTree).find(node=>node.props.field);
  const fieldTree=render('field',fieldElement.type,fieldElement.props);
  const popover=nodes(fieldTree).find(node=>node.type===antd.Popover);
  const trigger=nodes(popover.props.children).find(node=>node.type==='button');
  trigger.props.ref.current={focus:()=>focused++};
  return {open:popover.props.open,setOpen:popover.props.onOpenChange,
   content:popover.props.content,owner:fieldTree,trigger};
 }
 return {view,get focused(){return focused;}};
}
function dispatch(handlers,key='Escape'){
 let stopped=false,parentEscapes=0;
 const event={key,stopPropagation(){stopped=true;}};
 for(const handler of handlers){if(stopped)break;handler?.(event);}
 if(!stopped&&key==='Escape')parentEscapes++;
 return {stopped,parentEscapes};
}

for(const kind of ['number','date','datetime'])test(`single ${kind} Escape from popup or open trigger preserves parent dialog`,()=>{
 for(const target of ['content','trigger']){
  const run=harness(kind,false);run.view().setOpen(true);
  let view=run.view();assert.deepEqual(dispatch([view[target].props.onKeyDown]),{stopped:true,parentEscapes:0},target);
  assert.equal(run.focused,1);view=run.view();assert.equal(view.open,false);
  assert.deepEqual(dispatch([view.trigger.props.onKeyDown]),{stopped:false,parentEscapes:1});
 }
});
