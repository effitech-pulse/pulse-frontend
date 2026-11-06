import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
function harness(deferFrames=false){
 const frames=[]; const schedule=fn=>{if(deferFrames)frames.push(fn);else fn();return frames.length;};
 let pointer=0,effects=[],page={isPending:false,isError:false,isFetching:false,data:{items:[],next_cursor:null}},more=0,retries=0;
 const state=[];
 const react={useId:()=> 'assignment-tags-test',useRef(initial){const index=pointer++;if(!(index in state))state[index]={current:initial};return state[index];},useState(initial){const index=pointer++;if(!(index in state))state[index]=initial;return [state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useEffect(fn){effects.push(fn);}};
 const boundaries={react,antd:{Alert:'Alert',Button:'Button',Card:'Card',Input:'Input',Select:'Select',Space:'Space'},'react-router-dom':{useLocation:()=>({pathname:'/users',search:'',hash:'',state:null}),useNavigate:()=>()=>{},Link:'Link',useSearchParams:()=>[new URLSearchParams(),()=>{}]},'@tanstack/react-query':{useQuery:()=>page},'@/auth/AuthProvider':{useAuth:()=>({can:()=>true,privateEpoch:0,privateBlocked:false})},'@/hooks/useAssignmentOptions':{useAssignmentOptions(kind,disabled){const [search,setSearch]=react.useState('');return {items:disabled||page.forbidden?[]:page.data?.items??[],search,setSearch,compose(){},allowed:!disabled,forbidden:!!page.forbidden,labelIdentity:`${kind}:0`,labelsAllowed:!disabled&&!page.forbidden,isPending:page.isPending,isError:page.isError,isFetching:page.isFetching,isFetchingNextPage:false,hasMore:!!page.data?.next_cursor,loadMore(){more++;},retry:async()=>{retries++;return true;}};}},'@/api/client':{toApiError:e=>e},'@/components/common/ServerEntityTable':{ServerEntityTable:'ServerEntityTable'},'./tableFields':{accountFields:()=>[]}};
 const {AssignmentSelector}=loadDependency('../src/components/access/UsersPanel.tsx',fileURLToPath(import.meta.url),boundaries);
 function nodes(element,out=[]){if(Array.isArray(element))element.forEach(item=>nodes(item,out));else if(element?.props){if(element.type?.name==='AssignmentPresentation'){nodes(element.type(element.props),out);return out;}out.push(element);nodes(element.props.children,out);}return out;}
 return {flushFrame(){const fn=frames.shift();if(!fn)return;const original=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=schedule;try{fn();}finally{globalThis.requestAnimationFrame=original;}},setPage(next){page=next;},more:()=>more,retries:()=>retries,render(props){pointer=0;effects=[];const changes=[];const result=nodes(AssignmentSelector({kind:'roles',disabled:false,...props,onChange:value=>changes.push(value)}));const original=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=schedule;try{effects.forEach(fn=>fn());}finally{globalThis.requestAnimationFrame=original;}return {nodes:result,changes,dropdown:select=>nodes(select.props.dropdownRender('MENU'))};}};
}
for(const kind of ['roles','groups'])test(`${kind}: only server options enter dropdown, while off-page chips keep full string IDs and labels`,()=>{
 const h=harness();h.setPage({isPending:false,isError:false,isFetching:false,data:{items:[{id:'11',name:'Текущая'},{id:'12',name:'Новая'}],next_cursor:'opaque'}});const form=h.render({kind,value:['11','9007199254740993'],labels:{'9007199254740993':'Сохранённая'}});const select=form.nodes.find(n=>n.type==='Select');assert.deepEqual(select.props.options,[{value:'11',label:'Текущая'},{value:'12',label:'Новая'}]);assert.equal(select.props.labelRender({value:'9007199254740993'}),'Сохранённая');assert.equal(select.props.labelInValue,undefined);select.props.onChange(['11','9007199254740993','12']);assert.deepEqual(form.changes,[['11','9007199254740993','12']]);select.props.onSearch('нов');assert.equal(h.render({kind,value:select.props.value}).nodes.find(n=>n.type==='Select').props.searchValue,'нов');assert.equal(select.props.filterOption,false);
});
test('tag labels remember accepted pages, while access loss clears variants and ignores cached option labels',()=>{
 const h=harness();h.setPage({data:{items:[{id:'1',name:'Запомненная'}]},isPending:false});h.render({value:['1']});h.setPage({data:{items:[]},isError:true});let form=h.render({value:['1','9007199254740993']});let select=form.nodes.find(n=>n.type==='Select');assert.deepEqual(select.props.options,[]);assert.equal(select.props.labelRender({value:'1'}),'Запомненная');assert.equal(select.props.labelRender({value:'9007199254740993'}),'ID 9007199254740993');h.setPage({forbidden:true,data:{items:[{id:'2',name:'Закрытая'}]}});form=h.render({value:['1'],labels:{1:'Сохранённая'}});select=form.nodes.find(n=>n.type==='Select');assert.deepEqual(select.props.options,[]);assert.equal(select.props.labelRender({value:'1'}),'Сохранённая');
});
test('wheel intent and final ArrowDown load a page without selection, while Space remains untouched',()=>{
 const h=harness();h.setPage({data:{items:[{id:'1',name:'Одна'}],next_cursor:'next'},isPending:false});let form=h.render({value:['9007199254740993']});let select=form.nodes.find(n=>n.type==='Select');select.props.onDropdownVisibleChange(true);form=h.render({value:select.props.value});select=form.nodes.find(n=>n.type==='Select');const popup=form.dropdown(select)[0];popup.ref.current={scrollTop:0,scrollHeight:220,clientHeight:220,querySelectorAll:()=>[{classList:{contains:()=>true}}]};popup.props.onWheelCapture({deltaY:1});assert.equal(h.more(),1);let prevented=false;select.props.onInputKeyDown({key:'ArrowDown',nativeEvent:{isComposing:false},preventDefault(){prevented=true;},stopPropagation(){}});assert.equal(prevented,true);assert.equal(h.more(),2);prevented=false;select.props.onInputKeyDown({key:' ',nativeEvent:{isComposing:false},preventDefault(){prevented=true;},stopPropagation(){}});assert.equal(prevented,false);assert.deepEqual(form.changes,[]);
});
test('open menu preserves native Tab and Escape focus behavior and has no pager',()=>{
 const h=harness();let form=h.render({value:['11']}),select=form.nodes.find(n=>n.type==='Select');select.props.onDropdownVisibleChange(true);form=h.render({value:['11']});select=form.nodes.find(n=>n.type==='Select');const wrapper=form.nodes[0];let stopped=false;wrapper.props.onKeyDownCapture({key:'Tab',stopPropagation(){stopped=true;}});assert.equal(stopped,true);let focused=0;select.ref.current={focus(){focused++;}};wrapper.props.onKeyDownCapture({key:'Escape',stopPropagation(){}});assert.equal(focused,1);assert.equal(h.render({value:['11']}).nodes.find(n=>n.type==='Select').props.open,false);assert.ok(form.dropdown(select).every(node=>node.type?.name!=='PageControls'));
});
for(const kind of ['roles','groups'])test(`${kind}: inline expansion survives new server page and removal without opening options`,()=>{
 const h=harness(),labels={'9007199254740993':'Вне страницы'};let form=h.render({kind,value:['11','9007199254740993'],labels});let select=form.nodes.find(n=>n.type==='Select');select.props.maxTagPlaceholder([{value:'9007199254740993'}]).props.onExpand();form=h.render({kind,value:select.props.value,labels});select=form.nodes.find(n=>n.type==='Select');assert.equal(select.props.maxTagCount,undefined);assert.equal(select.props.open,false);select.props.onChange(['9007199254740993']);assert.deepEqual(form.changes,[['9007199254740993']]);h.setPage({data:{items:[{id:'99',name:'Другая страница'}]},isPending:false});form=h.render({kind,value:['9007199254740993'],labels});select=form.nodes.find(n=>n.type==='Select');assert.equal(select.props.maxTagCount,undefined);assert.equal(select.props.labelRender({value:'9007199254740993'}),'Вне страницы');assert.deepEqual(select.props.options,[{value:'99',label:'Другая страница'}]);assert.deepEqual(form.changes,[]);
});


test('outer scroll reaching bottom preserves the active exact ID across the third page append',()=>{
 const h=harness();const items=Array.from({length:15},(_,i)=>({id:String(i+1),name:`Роль ${i+1}`}));
 h.setPage({data:{items:items.slice(0,10),next_cursor:'third'},isPending:false});
 let form=h.render({value:['9007199254740993']}),select=form.nodes.find(n=>n.type==='Select');select.props.onDropdownVisibleChange(true);
 form=h.render({value:select.props.value});select=form.nodes.find(n=>n.type==='Select');const popup=form.dropdown(select)[0],events=[];
 const rows=items.map((item,index)=>({classList:{contains:name=>name==='ant-select-item-option-active'&&index===9},ownerDocument:{defaultView:{MouseEvent:class{constructor(type){this.type=type;}}}},dispatchEvent:event=>events.push([item.id,event.type]),scrollIntoView:()=>{}}));
 const holder={scrollTop:100,scrollHeight:440,clientHeight:220,querySelectorAll:()=>rows};popup.ref.current=holder;
 popup.props.onWheelCapture({deltaY:120});assert.equal(h.more(),0,'wheel precedes the actual bottom');
 holder.scrollTop=220;popup.props.onScroll({currentTarget:holder});assert.equal(h.more(),1);
 h.setPage({data:{items,next_cursor:null},isPending:false});form=h.render({value:select.props.value});
 assert.deepEqual(events,[['10','mousemove']],'append restores the previously active ID without clicking');
 assert.deepEqual(form.changes,[]);
});


test('explicit next-page retry captures the current active ID after pointer movement cleared its old anchor',async()=>{
 const h=harness();const items=Array.from({length:10},(_,i)=>({id:String(i+1),name:`Роль ${i+1}`}));
 h.setPage({isError:true,isFetching:false,data:{items:items.slice(0,5),next_cursor:'next'}});
 let form=h.render({value:['9007199254740993']}),select=form.nodes.find(n=>n.type==='Select');select.props.onDropdownVisibleChange(true);
 form=h.render({value:select.props.value});select=form.nodes.find(n=>n.type==='Select');const nodes=form.dropdown(select),popup=nodes[0],events=[];
 const rows=items.map((item,index)=>({classList:{contains:name=>name==='ant-select-item-option-active'&&index===3},ownerDocument:{defaultView:{MouseEvent:class{constructor(type){this.type=type;}}}},dispatchEvent:event=>events.push([item.id,event.type]),scrollIntoView:()=>{}}));
 popup.ref.current={querySelectorAll:()=>rows};popup.props.onMouseMoveCapture();
 const retry=nodes.find(node=>node.type==='Button');assert.ok(retry);retry.props.onClick();await Promise.resolve();assert.equal(h.retries(),1);
 h.setPage({data:{items,next_cursor:null},isPending:false});form=h.render({value:select.props.value});
 assert.deepEqual(events,[['4','mousemove']]);assert.deepEqual(form.changes,[]);
});


test('append activation waits for the child reset commit before dispatching native move',()=>{
 const h=harness(true);const items=Array.from({length:15},(_,i)=>({id:String(i+1),name:`Роль ${i+1}`}));
 h.setPage({data:{items:items.slice(0,10),next_cursor:'third'},isPending:false});
 let form=h.render({value:[]}),select=form.nodes.find(n=>n.type==='Select');select.props.onDropdownVisibleChange(true);
 form=h.render({value:[]});select=form.nodes.find(n=>n.type==='Select');const popup=form.dropdown(select)[0],events=[];let oldChildClosure=true;
 const rows=items.map((item,index)=>({classList:{contains:name=>name==='ant-select-item-option-active'&&index===9},ownerDocument:{defaultView:{MouseEvent:class{constructor(type){this.type=type;}}}},dispatchEvent:event=>{if(!oldChildClosure)events.push([item.id,event.type]);},scrollIntoView:()=>{}}));
 const holder={scrollTop:220,scrollHeight:440,clientHeight:220,querySelectorAll:()=>rows};popup.ref.current=holder;popup.props.onScroll({currentTarget:holder});
 h.setPage({data:{items,next_cursor:null},isPending:false});h.render({value:[]});
 h.flushFrame();oldChildClosure=false;h.flushFrame();
 assert.deepEqual(events,[['10','mousemove']],'mousemove must run after the queued rc-select reset has committed');
});
