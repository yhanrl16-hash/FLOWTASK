import React from 'react';

/** On narrow viewports the full-width list comes first; no extra wrapper
 * affects existing process views when no note has been supplied. */
export function ProcessNotesSplit({children,note,metrics=false}:{children:React.ReactNode;note?:React.ReactNode;metrics?:boolean}){
 if(!note)return <>{children}</>;
 return <div className="ft-process-note-split">
  <div className={'ft-process-note-columns'+(metrics?' ft-process-note-metrics':'')}>
   <div className="ft-process-note-main min-w-0">{children}</div>
   <aside className="ft-process-note-panel min-w-0" aria-label="Nota automática da aba" tabIndex={0}>{note}</aside>
  </div>
 </div>;
}
