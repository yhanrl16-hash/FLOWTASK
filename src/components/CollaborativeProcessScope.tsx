import React, {useEffect, useRef} from 'react';
import type {User} from '../types';
import {useFieldPresence} from '../services/fieldPresence';

const control = (target: EventTarget | null) => target instanceof HTMLElement ? target.closest<HTMLElement>('[data-collab-field]') : null;
function editableField(element: HTMLElement | null): string | null {
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) ||
      element.matches(':disabled') ||
      ((element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) && element.readOnly) ||
      (element instanceof HTMLInputElement && ['password','file','hidden'].includes(element.type))) return null;
  return element.dataset.collabField || null;
}

export function CollaborativeProcessScope({user, processId, children}: {user: User; processId: string; children: React.ReactNode}) {
  const root = useRef<HTMLDivElement>(null);
  const {setField} = useFieldPresence(user, processId);
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const sync = () => {
      const focused = control(document.activeElement);
      setField(focused && container.contains(focused) ? editableField(focused) : null);
    };
    const observer = new MutationObserver(sync);
    observer.observe(container, {childList:true, subtree:true});
    sync();
    return () => observer.disconnect();
  }, [setField, processId]);
  return <div ref={root} className="contents"
    onFocusCapture={event => setField(editableField(control(event.target)))}
    onBlurCapture={event => {
      const next = control(event.relatedTarget);
      setField(next && root.current?.contains(next) ? editableField(next) : null);
    }}>{children}</div>;
}
