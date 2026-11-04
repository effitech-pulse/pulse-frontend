import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
function harness(){
 let pointer=0,effects=[],query={isPending:false,isError:false,isFetching:false,data:{items:[],next_cursor:null,total_visible:0}},queries=[];
 const state=[];
 const boundaries={
  react:{useId:()=> 'assignment-tags-test',useRef(initial){const index=pointer++;if(!(index in state))state[index]={current:initial};return state[index];},useState(initial){const index=pointer++;if(!(index in state))state[index]=initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useEffect(fn){effects.push(fn);}},
  antd:{Alert:'Alert',Button:'Button',Card:'Card',Input:'Input',Select:'Select',Skeleton:'Skeleton',Space:'Space'},
  'react-router-dom':{useLocation:()=>({pathname:'/users',search:'',hash:'',state:null}),useNavigate:()=>()=>{},Link:'Link',useSearchParams:()=>[new URLSearchParams(),()=>{}]},
  '@tanstack/react-query':{useQuery:config=>{queries.push(config);return {...query,refetch(){}};}},
  '@/auth/AuthProvider':{useAuth:()=>({can:()=>true,privateEpoch:0,privateBlocked:false})},
  '@/api/access':{managementApi:{roles:async()=>{throw Error('No real network');},groups:async()=>{throw Error('No real network');}}},
  '@/components/common/ServerEntityTable':{ServerEntityTable:'ServerEntityTable'},
  './tableFields':{accountFields:()=>[]},
 };
 const {AssignmentSelector}=loadDependency('../src/components/access/UsersPanel.tsx',fileURLToPath(import.meta.url),boundaries);
 function nodes(element,out=[]){if(Array.isArray(element))element.forEach(item=>nodes(item,out));else if(element?.props){if(element.type?.name==='AssignmentPresentation'){nodes(element.type(element.props),out);return out;}out.push(element);nodes(element.props.children,out);}return out;}
 return {setPage(next){query=next;},render(props){pointer=0;effects=[];queries=[];const changes=[];const result=nodes(AssignmentSelector({kind:'roles',disabled:false,...props,onChange:value=>changes.push(value)}));const original=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=fn=>{fn();return 0;};try{effects.forEach(fn=>fn());}finally{globalThis.requestAnimationFrame=original;}return {nodes:result,changes,queries,checkboxes:result.filter(node=>node.type==='input'&&node.props.type==='checkbox'),labels:result.filter(node=>node.type==='label')};}};
}
for(const kind of ['roles','groups'])test(`${kind}: searchable multiple select owns all tags and exact string options, with full-array change semantics`,()=>{
 const h=harness();h.setPage({isPending:false,isError:false,isFetching:false,data:{items:[{id:'11',name:'Текущая'},{id:'12',name:'Новая'},{id:'11',name:'Текущая'}],next_cursor:'opaque',total_visible:3}});
 const form=h.render({kind,value:['11','9007199254740993'],labels:{'9007199254740993':'Сохранённая'}});
 const select=form.nodes.find(n=>n.type==='Select');assert.ok(select);assert.equal(select.props.mode,'multiple');assert.deepEqual(select.props.value,['11','9007199254740993']);
 assert.equal(select.props.showSearch,true);assert.equal(select.props.filterOption,false);assert.equal(select.props.autoClearSearchValue,false);
 assert.equal(select.props.labelInValue,undefined);assert.equal(select.props.searchValue,'');
 assert.deepEqual(select.props.options,[{value:'11',label:'Текущая'},{value:'12',label:'Новая'},{value:'9007199254740993',label:'Сохранённая'}]);
 select.props.onChange(['12']);assert.deepEqual(form.changes,[['12']]);
 select.props.onSearch('нов');const searched=h.render({kind,value:['11','9007199254740993']});assert.equal(searched.nodes.find(n=>n.type==='Select').props.searchValue,'нов');
 assert.equal(form.nodes.some(n=>n.type==='Input'||n.props.type==='checkbox'||n.props.className==='access-chip'),false);
});
test('pending, refetch and failed menus retain selected cached or fallback options without stale unselected options',()=>{
 const h=harness();h.setPage({isPending:false,isError:false,data:{items:[{id:'1',name:'Запомненная'}]}});h.render({value:['1']});
 for(const status of [{isPending:true,isFetching:true},{isPending:false,isFetching:true},{isError:true,error:Error('Controlled')}]){
  h.setPage({...status,data:{items:[{id:'2',name:'Устаревшая'}]}});const form=h.render({value:['1','9007199254740993']});const select=form.nodes.find(n=>n.type==='Select');
  assert.deepEqual(select.props.options,[{value:'1',label:'Запомненная'},{value:'9007199254740993',label:'ID 9007199254740993'}]);
  assert.equal(select.props.loading,!!(status.isPending||status.isFetching));
  select.props.onChange(['9007199254740993']);assert.deepEqual(form.changes.at(-1),['9007199254740993']);
  const popup=select.props.dropdownRender('MENU');const popupChildren=popup.props.children;assert.equal(popupChildren[0],'MENU');
  const footer=popupChildren[1];const children=footer.props.children.flat().filter(Boolean);
  assert.ok(children.some(n=>n.type?.name==='PageControls'));
  if(status.isError)assert.ok(children.some(n=>n.type?.name==='AccessError'));
  let prevented=false,stopped=false;footer.props.onMouseDown({target:{closest:()=>null},preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});assert.equal(prevented,true);assert.equal(stopped,true);
  prevented=false;stopped=false;footer.props.onMouseDown({target:{closest:()=>({tagName:'BUTTON'})},preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});assert.equal(prevented,false);assert.equal(stopped,false);
  footer.props.onKeyDown({key:'Escape',stopPropagation(){stopped=true;}});assert.equal(stopped,false);footer.props.onKeyDown({key:'Enter',stopPropagation(){stopped=true;}});assert.equal(stopped,true);
 }
});
test('disabled multiselect exposes only selected labels and prevents reads; pagination and search stay inside editable popup',()=>{
 const h=harness();h.setPage({isPending:false,isError:false,data:{items:[{id:'2',name:'Не выбрана'}]}});
 h.setPage({isPending:true,isFetching:false});const form=h.render({disabled:true,value:['1'],labels:{1:'Назначена'}});const select=form.nodes.find(n=>n.type==='Select');
 assert.equal(select.props.disabled,true);assert.equal(select.props.loading,false);assert.deepEqual(select.props.options,[{value:'1',label:'Назначена'}]);assert.equal(form.queries[0].enabled,false);
 assert.equal(h.render({disabled:true,value:[]}).nodes.find(n=>n.type==='Select').props.placeholder,'Нет назначений');
 assert.equal(form.nodes.some(n=>n.type==='Input'||n.type?.name==='PageControls'),false);
});

test('open multiselect Tab preserves selections and native focus, footer pagination keeps popup open and Escape restores combobox focus',()=>{
 const h=harness(),props={value:['11']};let form=h.render(props),select=form.nodes.find(n=>n.type==='Select');
 select.props.onDropdownVisibleChange(true);form=h.render(props);select=form.nodes.find(n=>n.type==='Select');assert.equal(select.props.open,true);
 const wrapper=form.nodes[0];let stopped=false,prevented=false;
 wrapper.props.onKeyDownCapture({key:'Tab',stopPropagation(){stopped=true;},preventDefault(){prevented=true;}});assert.equal(stopped,true);assert.equal(prevented,false);assert.deepEqual(form.changes,[]);
 const popup=select.props.dropdownRender('MENU'),footer=popup.props.children[1];let focused=0;select.ref.current={focus(){focused++;}};
 footer.props.onClickCapture({target:{closest:()=>({tagName:'BUTTON'})}});assert.equal(focused,1);assert.equal(h.render(props).nodes.find(n=>n.type==='Select').props.open,true);
 const original=globalThis.document;globalThis.document={activeElement:{tagName:'BUTTON'}};footer.ref.current={contains:()=>true};
 try{select.props.onDropdownVisibleChange(false);assert.equal(h.render(props).nodes.find(n=>n.type==='Select').props.open,true);}finally{globalThis.document=original;}
 wrapper.props.onKeyDownCapture({key:'Escape',stopPropagation(){},preventDefault(){}});assert.equal(focused,2);assert.equal(h.render(props).nodes.find(n=>n.type==='Select').props.open,false);
 select.props.onDropdownVisibleChange(true);form=h.render(props);form.nodes[0].props.onBlurCapture({currentTarget:{contains:()=>false},relatedTarget:{}});assert.equal(h.render(props).nodes.find(n=>n.type==='Select').props.open,false);
 assert.equal(select.props.getPopupContainer({parentElement:wrapper}),wrapper);
});

for(const kind of ['roles','groups'])test(`${kind}: inline overflow reveals every selected value without opening options or changing IDs`,()=>{
 const h=harness(),props={kind,value:['11','9007199254740993']};let form=h.render(props);let select=form.nodes.find(n=>n.type==='Select');const overflow=select.props.maxTagPlaceholder([{value:'9007199254740993'}]);
 assert.equal(typeof overflow.props.onExpand,'function');overflow.props.onExpand();form=h.render(props);select=form.nodes.find(n=>n.type==='Select');assert.equal(select.props.maxTagCount,undefined);assert.equal(select.props.open,false);assert.deepEqual(select.props.value,props.value);assert.deepEqual(form.changes,[]);
 select.props.onSearch('поиск');form=h.render(props);select=form.nodes.find(n=>n.type==='Select');assert.equal(select.props.searchValue,'поиск');assert.equal(select.props.maxTagCount,undefined);
 select.props.onDropdownVisibleChange(true);form=h.render(props);select=form.nodes.find(n=>n.type==='Select');assert.equal(select.props.open,true);form.nodes[0].props.onKeyDownCapture({key:'Escape',stopPropagation(){}});form=h.render(props);select=form.nodes.find(n=>n.type==='Select');assert.equal(select.props.open,false);assert.equal(select.props.maxTagCount,undefined,'menu Escape does not collapse chips');
 form.nodes.find(n=>n.props.className==='access-assignment-collapse').props.onClick({stopPropagation(){}});form=h.render(props);assert.equal(form.nodes.find(n=>n.type==='Select').props.maxTagCount,'responsive');assert.deepEqual(form.changes,[]);
 const locked=h.render({...props,disabled:true});const lockedSelect=locked.nodes.find(n=>n.type==='Select');lockedSelect.props.maxTagPlaceholder([{value:'9007199254740993'}]).props.onExpand();const expandedLocked=h.render({...props,disabled:true}).nodes.find(n=>n.type==='Select');assert.equal(expandedLocked.props.disabled,true);assert.equal(expandedLocked.props.maxTagCount,undefined);assert.equal(expandedLocked.props.open,false);
});

test('expanded assignments keep selected IDs and labels across a new options page and explicit removal',()=>{
 const h=harness(),labels={'11':'Первая','9007199254740993':'Вне страницы','0':'Нулевая'};let value=['11','9007199254740993','0'];let form=h.render({value,labels});let select=form.nodes.find(n=>n.type==='Select');select.props.maxTagPlaceholder([{value:'0'}]).props.onExpand();form=h.render({value,labels});select=form.nodes.find(n=>n.type==='Select');select.props.onChange(['9007199254740993','0']);assert.deepEqual(form.changes,[['9007199254740993','0']]);value=form.changes[0];h.setPage({isPending:false,isError:false,isFetching:false,data:{items:[{id:'99',name:'Другая страница'}],next_cursor:null,total_visible:1}});form=h.render({value,labels});select=form.nodes.find(n=>n.type==='Select');assert.equal(select.props.maxTagCount,undefined);assert.deepEqual(select.props.value,['9007199254740993','0']);assert.equal(select.props.options.find(o=>o.value==='9007199254740993').label,'Вне страницы');assert.equal(select.props.options.find(o=>o.value==='0').label,'Нулевая');assert.deepEqual(form.changes,[]);
});
