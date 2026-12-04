import React,{useEffect,useRef} from 'react';

type Props={label:string;children:React.ReactNode;wide?:boolean;onDismiss?:()=>void};

/** Native modal top layer: unaffected by transformed/filtered scrolling ancestors. */
export function IdentityViewportDialog({label,children,wide=false,onDismiss}:Props){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const dialog=ref.current;
  if(!dialog)return;
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(!dialog.open)dialog.showModal();
  return ()=>{
   if(dialog.open)dialog.close();
   if(previous?.isConnected)previous.focus({preventScroll:true});
  };
 },[]);
 return <dialog ref={ref} aria-label={label} aria-modal="true" className="ft-identity-viewport-dialog" data-wide={wide?'true':'false'}
  onCancel={event=>{event.preventDefault();onDismiss?.();}}>
  <div className="ft-identity-viewport-content">{children}</div>
 </dialog>;
}
