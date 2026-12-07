import {useRef,useState} from 'react';
import {App,Button,Input,Modal,Tooltip} from 'antd';
import type {TextAreaRef} from 'antd/es/input/TextArea';
import {CopyOutlined} from '@ant-design/icons';
import {useAuth} from '@/auth/AuthProvider';

interface Props {
 getLink:()=>string;
 disabled?:boolean;
 clipboard?:Pick<Clipboard,'writeText'>|null;
}
/** A link is constructed only after an explicit user action. */
export function CopyTableSelectionButton({getLink,disabled=false,clipboard}:Props){
 const auth=useAuth(),{message}=App.useApp();
 const [pending,setPending]=useState(false),[fallback,setFallback]=useState('');
 const linkInput=useRef<TextAreaRef>(null);
 const copy=async()=>{
  if(disabled||pending||auth.privateBlocked)return;
  const ticket=auth.capturePrivate(),link=getLink();setPending(true);
  try {
   const target=clipboard===undefined?navigator.clipboard:clipboard;
   if(!target)throw new Error('Clipboard unavailable');
   await target.writeText(link);
   if(ticket.current())message.success('Ссылка на выборку скопирована');
  }catch{if(ticket.current())setFallback(link);}
  finally{if(ticket.current())setPending(false);}
 };
 return <>
  <span className="pulse-table-share-owner" onClick={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}><Tooltip title="Скопировать параметры выборки" trigger={['hover','focus']}><Button type="text" aria-label="Скопировать параметры выборки" className="pulse-table-selection-copy" icon={<CopyOutlined aria-hidden="true" />} disabled={disabled||auth.privateBlocked||pending} loading={pending} onClick={copy}/></Tooltip></span>
  <Modal title="Не удалось скопировать ссылку" open={!!fallback&&!auth.privateBlocked} onCancel={()=>setFallback('')}
   footer={<Button onClick={()=>setFallback('')}>Закрыть</Button>} focusTriggerAfterClose
   afterOpenChange={open=>{if(open)linkInput.current?.focus();}}>
   <p>Выделите ссылку и скопируйте её вручную.</p>
   <Input.TextArea ref={linkInput} aria-label="Ссылка на выборку" readOnly value={fallback} autoSize={{minRows:3,maxRows:8}} onFocus={event=>event.target.select()} />
  </Modal>
 </>;
}
