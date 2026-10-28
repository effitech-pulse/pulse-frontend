import {Link} from 'react-router-dom';
import {useEffect,useRef,useState} from 'react';
import {Button,Dropdown,Modal,Tooltip} from 'antd';
import {DownloadOutlined,MenuOutlined} from '@ant-design/icons';
export type RowAction={key:string;label:string;onClick?:()=>void;href?:string;visible?:boolean;disabled?:boolean;disabledReason?:string;danger?:boolean;confirmation?:{title:string;description?:string}};
export function TableActionMenu({label,actions,kind='row',busy=false,disabled=false}:{label:string;actions:RowAction[];kind?:'row'|'export';busy?:boolean;disabled?:boolean}){
 const [modal,contextHolder]=Modal.useModal();
 const [open,setOpen]=useState(false);const trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!open)return;const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false);trigger.current?.focus();}};document.addEventListener('keydown',escape,true);return()=>document.removeEventListener('keydown',escape,true);},[open]);
 const visible=actions.filter(action=>action.visible!==false);if(!visible.length)return null;
 const activate=(action:RowAction)=>{if(action.disabled)return;const run=()=>action.onClick?.();setOpen(false);if(action.confirmation)modal.confirm({...action.confirmation,okText:'Подтвердить',cancelText:'Отмена',onOk:run});else run();};
 const button=<Button ref={trigger} type="text" className={`pulse-table-${kind}-trigger`} aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-busy={busy||undefined} disabled={disabled||busy} loading={busy} icon={kind==='export'?<DownloadOutlined/>:<MenuOutlined/>} onClick={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}/>;
 return <span className="pulse-table-menu-owner" onClick={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}>{contextHolder}<Dropdown trigger={['click']} open={open} onOpenChange={setOpen} placement="bottomLeft" overlayClassName={`pulse-table-${kind}-menu`} menu={{items:visible.map(action=>({key:action.key,label:action.href&&!action.disabled?<Link to={action.href}>{action.label}</Link>:action.disabledReason?<Tooltip title={action.disabledReason}><span>{action.label}</span></Tooltip>:action.label,disabled:action.disabled,danger:action.danger,onClick:({domEvent})=>{domEvent.stopPropagation();activate(action);}}))}}>{kind==='export'?<Tooltip title={label}>{button}</Tooltip>:button}</Dropdown></span>;
}
