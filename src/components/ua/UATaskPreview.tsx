import {Drawer} from 'antd';
import {useEffect,useRef} from 'react';
import {Link} from 'react-router-dom';
import {UATaskPage} from '../../pages/UATaskPage';
import {uaID,uaTaskLink} from '../../lib/uaLinks';
/** The deep route and preview render the same current task, history, actions and exact sources. */
export function UATaskPreview({id,submissionID,onClose,onClosed}:{id:string|null;submissionID?:string;onClose:()=>void;onClosed:()=>void}){
 const selected=submissionID;let deep=id?uaTaskLink(id):'';if(selected){try{deep+='?submission='+uaID(selected);}catch{/* Ignore unsafe submission. */}}
 const higherLayer=useRef(false),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{if(!id)return;const capture=(event:KeyboardEvent)=>{if(event.key==='Escape')higherLayer.current=!!document.querySelector('.ant-modal-wrap:not([style*="display: none"]),.ant-select-dropdown:not(.ant-select-dropdown-hidden),.ant-picker-dropdown:not(.ant-picker-dropdown-hidden),.ant-dropdown:not(.ant-dropdown-hidden)');};const keydown=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!event.isComposing&&!event.defaultPrevented&&!higherLayer.current&&(event.target as Element|null)?.closest?.('.ua-task-preview')){event.preventDefault();event.stopPropagation();close.current();}};document.addEventListener('keydown',capture,true);document.addEventListener('keydown',keydown);return()=>{document.removeEventListener('keydown',capture,true);document.removeEventListener('keydown',keydown);};},[id]);

 return <Drawer rootClassName="ua-task-preview" width={1024} title={<div className="ua-preview-title"><span>Задание № {id}</span>{id&&<Link to={deep}>Открыть отдельно</Link>}</div>} open={id!==null} onClose={onClose} keyboard={false} destroyOnClose afterOpenChange={open=>{if(!open)onClosed();}}><div>{id&&<UATaskPage taskID={id} preview/>}</div></Drawer>;
}
