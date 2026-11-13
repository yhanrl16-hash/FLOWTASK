import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import type {User} from '../types';
import {useFieldPresence} from '../services/fieldPresence';
import {editorColor} from '../utils/fieldPresence';
import type {FieldEditor} from '../utils/fieldPresence';

type Marker = {element: HTMLElement; field: string; top: number; left: number; width: number; height: number; editors: FieldEditor[]};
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
  const {field, setField, editors, ready, unavailable, errorMessage, reconnect} = useFieldPresence(user, processId);
  const [markers, setMarkers] = useState<Marker[]>([]);
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    let frame = 0;
    const measure = () => {
      const next: Marker[] = [];
      const focused = control(document.activeElement);
      setField(focused && container.contains(focused) ? editableField(focused) : null);
      for (const element of container.querySelectorAll<HTMLElement>('[data-collab-field]')) {
        resize.observe(element);
        const key = element.dataset.collabField;
        const peers = editors.filter(editor => editor.field === key);
        if (!key || !peers.length || !element.getClientRects().length) continue;
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        if (hit !== element && !element.contains(hit)) continue;
        let top = 0, bottom = window.innerHeight, left = 0, right = window.innerWidth;
        // Do not paint a field over the modal header/footer when its form scrolls.
        for (let parent = element.parentElement; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent), box = parent.getBoundingClientRect();
          if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) { top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom); }
          if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) { left = Math.max(left, box.left); right = Math.min(right, box.right); }
        }
        if (rect.bottom <= top || rect.top >= bottom || rect.right <= left || rect.left >= right) continue;
        next.push({element, field: key, top: Math.max(top, rect.top), left: Math.max(left, rect.left),
          width: Math.min(right, rect.right) - Math.max(left, rect.left), height: Math.min(bottom, rect.bottom) - Math.max(top, rect.top), editors: peers});
      }
      setMarkers(next);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new MutationObserver(schedule);
    observer.observe(container, {childList: true, subtree: true, attributes: true});
    const resize = new ResizeObserver(schedule); resize.observe(container);
    window.addEventListener('scroll', schedule, true); window.addEventListener('resize', schedule);
    schedule();
    return () => {cancelAnimationFrame(frame); observer.disconnect(); resize.disconnect(); window.removeEventListener('scroll', schedule, true); window.removeEventListener('resize', schedule);};
  }, [editors]);
  const conflicts = editors.filter(editor => editor.field === field);
  return <div ref={root} className="contents"
    onFocusCapture={event => {
      const element = control(event.target);
      setField(editableField(element));
    }}
    onBlurCapture={event => {
      const next = control(event.relatedTarget);
      if (!next || !root.current?.contains(next)) setField(null);
    }}>
    <div role="status" className={`border-b px-4 py-2 text-xs ${unavailable || conflicts.length ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-indigo-100 bg-indigo-50 text-indigo-900'}`}>
      {unavailable ? <span className="inline-flex flex-wrap items-center gap-2"><span>{errorMessage || 'Marcação por campo indisponível. Verifique a conexão e a publicação das regras do Firebase.'}</span><button type="button" onClick={reconnect} className="rounded border border-amber-400 px-2 py-0.5 font-bold hover:bg-amber-100">Reconectar marcação</button></span>
        : !ready ? 'Conectando marcação por campo...'
        : conflicts.length ? `${conflicts.map(editor => editor.name).join(', ')} também está neste campo. Confira as alterações antes de salvar.`
        : editors.length ? `${[...new Set(editors.map(editor => editor.name))].join(', ')} com campo(s) selecionado(s) neste processo.`
        : 'Presença por campo ativa: os nomes aparecem junto aos campos selecionados por outras pessoas.'}
    </div>
    {children}
    {typeof document !== 'undefined' && createPortal(<div className="pointer-events-none fixed inset-0 z-[100]" aria-hidden="true">
      {markers.map((marker, index) => <div key={`${marker.field}:${index}`} className="fixed rounded-md border-2" style={{top: marker.top, left: marker.left, width: marker.width, height: marker.height, borderColor: editorColor(marker.editors[0].uid)}}>
        <div className="absolute bottom-full right-0 flex max-w-[260px] flex-wrap justify-end gap-0.5 pb-0.5">
          {marker.editors.map(editor => <span key={editor.uid} className="max-w-[150px] truncate rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow" style={{backgroundColor: editorColor(editor.uid)}}>{editor.name}</span>)}
        </div>
      </div>)}
    </div>, document.body)}
  </div>;
}
