import React from 'react';

/** On narrow viewports the full-width list comes first; no extra wrapper
 * affects existing process views when no note has been supplied. */
export function ProcessNotesSplit({children,note}:{children:React.ReactNode;note?:React.ReactNode}){
 if(!note)return <>{children}</>;
 return <div className="ft-process-note-split">
  <div className="ft-process-note-columns">
   <div className="ft-process-note-main min-w-0">{children}</div>
   <aside className="ft-process-note-panel min-w-0" aria-label="Nota automática da aba" tabIndex={0}>{note}</aside>
  </div>
 </div>;
}
