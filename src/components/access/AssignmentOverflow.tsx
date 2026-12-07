import { Button } from 'antd';
import { useEffect, useId, useRef, useState, type FocusEventHandler, type KeyboardEventHandler, type ReactNode } from 'react';
import type { SelectProps } from 'antd';

type TagPresentation = Pick<SelectProps<string[]>, 'maxTagCount' | 'maxTagPlaceholder'>;
interface InlinePresentationProps {
 label:string;
 children:(presentation:TagPresentation)=>ReactNode;
 focusInput?:()=>boolean;
 onKeyDownCapture?:KeyboardEventHandler<HTMLDivElement>;
 onBlurCapture?:FocusEventHandler<HTMLDivElement>;
}
/** Persistent local presentation; never owns selection values or data queries. */
export function AssignmentPresentation({label,children,focusInput,onKeyDownCapture,onBlurCapture}:InlinePresentationProps) {
 const [expanded,setExpanded]=useState(false);
 const wrapper=useRef<HTMLDivElement>(null);
 const collapseButton=useRef<HTMLButtonElement>(null);
 const focusPending=useRef(false);
 const returnedTrigger=useRef<HTMLButtonElement|null>(null);
 const currentFocusInput=useRef(focusInput);
 currentFocusInput.current=focusInput;
 const triggerRef=useRef<(node:HTMLButtonElement|null)=>void>();
 if(!triggerRef.current)triggerRef.current=node=>{
  if(node)return;
  const target=returnedTrigger.current;
  returnedTrigger.current=null;
  // Responsive measurement can remove a counter AFTER the focus-return frame.
  // Recover only focus still owned by that exact node, never focus left by Tab.
  if(!target||focusPending.current||target.ownerDocument.activeElement!==target||!wrapper.current?.isConnected)return;
  if(!currentFocusInput.current?.())wrapper.current.focus();
 };
 const fieldId=useId();
 const changeExpanded=(value:boolean)=>{focusPending.current=true;setExpanded(value);};
 useEffect(()=>{
  if(!focusPending.current)return;
  // Responsive rest is measured after commit. Focus only a visible trigger,
  // otherwise use a stable field target instead of the hidden +0 measurement.
  const frame=requestAnimationFrame(()=>{
   if(expanded)collapseButton.current?.focus();
   else {
    const trigger=Array.from(wrapper.current?.querySelectorAll<HTMLButtonElement>('button.access-assignment-overflow-trigger')??[]).find(button=>!button.closest('[aria-hidden="true"]')&&button.getClientRects().length>0);
    if(trigger){returnedTrigger.current=trigger;trigger.focus();}
    else if(!focusInput?.())wrapper.current?.focus();
   }
   focusPending.current=false;
  });
  return ()=>cancelAnimationFrame(frame);
 },[expanded,focusInput]);
 return <div ref={wrapper} className={`access-assignment${expanded?' access-assignment-expanded':''}`} tabIndex={-1} role="group" aria-label={label} onKeyDownCapture={onKeyDownCapture} onBlurCapture={onBlurCapture}>
  <div id={fieldId} className="access-assignment-field">{children({maxTagCount:expanded?undefined:'responsive',maxTagPlaceholder:omitted=><AssignmentOverflow omitted={omitted} controls={fieldId} label={label} triggerRef={triggerRef.current} onExpand={()=>changeExpanded(true)}/>})}</div>
  {expanded&&<Button ref={collapseButton} type="link" className="access-assignment-collapse" aria-expanded={true} aria-controls={fieldId} onMouseDown={event=>{event.preventDefault();event.stopPropagation();}} onClick={event=>{event.stopPropagation();changeExpanded(false);}} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();changeExpanded(false);}}}>Свернуть</Button>}
 </div>;
}
/** Invisible responsive rest retains width without adding a hidden tab stop. */
export function AssignmentOverflow({omitted,controls,label,onExpand,triggerRef}:{omitted:unknown[];controls?:string;label?:string;onExpand:()=>void;triggerRef?:(node:HTMLButtonElement|null)=>void}) {
 if(omitted.length===0)return <span className="access-assignment-overflow-trigger" aria-hidden="true">+0</span>;
 return <button ref={triggerRef} type="button" className="access-assignment-overflow-trigger" aria-expanded={false} aria-controls={controls} aria-label={`Показать все выбранные: ${label??'назначения'}. Скрыто: ${omitted.length}`} onMouseDown={event=>{event.preventDefault();event.stopPropagation();}} onClick={event=>{event.stopPropagation();onExpand();}} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();onExpand();}}}>+{omitted.length}</button>;
}
