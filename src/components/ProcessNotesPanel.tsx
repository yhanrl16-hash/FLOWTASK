import React,{useState} from 'react';
import type {ProcessNote,ProcessTask} from '../types';
export const PROCESS_NOTE_CATEGORIES=['Dúvidas','Observações','Pendências','Jurídico','Financeiro','Conferência de cálculos','Tributário','Documentação','Orientações','Acompanhamento','Inconsistências','Deliberações','Lembretes','Atendimento'];
export function ProcessNotesPanel({task,author,canEdit,onSave}:{task:ProcessTask;author:string;canEdit:boolean;onSave:(notes:ProcessNote[])=>boolean|void}){
 const notes=task.processNotes||[];
 const [filter,setFilter]=useState('');
 const [editing,setEditing]=useState('');
 const [category,setCategory]=useState('Observações');
 const [title,setTitle]=useState('');
 const [content,setContent]=useState('');
 const [priority,setPriority]=useState(false);
 const [message,setMessage]=useState('');
 const reset=()=>{setEditing('');setTitle('');setContent('');setPriority(false);setCategory('Observações');};
 const save=()=>{if(!canEdit||!title.trim()||!content.trim())return;const old=notes.find(n=>n.id===editing);const now=new Date().toISOString();const note:ProcessNote={id:old?.id||crypto.randomUUID(),category,title:title.trim(),content:content.trim(),priority,author:old?.author||author,createdAt:old?.createdAt||now,updatedAt:now};if(onSave(old?notes.map(n=>n.id===old.id?note:n):[...notes,note])===false){setMessage('Não foi possível encaminhar a alteração.');return;}reset();setMessage('Alteração encaminhada para salvamento.');};
 return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
 <h3 className="font-bold text-slate-800">Notas do processo</h3>
 <label className="block text-xs">Filtrar categoria<select className="block rounded border p-2" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todas</option>{[...new Set([...PROCESS_NOTE_CATEGORIES,...notes.map(n=>n.category)])].map(c=><option key={c}>{c}</option>)}</select></label>
 {[...notes].filter(n=>!filter||n.category===filter).sort((a,b)=>Number(b.priority)-Number(a.priority)||b.updatedAt.localeCompare(a.updatedAt)).map(n=><article key={n.id} className="rounded border p-3"><p className="text-xs font-semibold">{n.category}{n.priority?' · Fixada / prioridade':''}</p><h4 className="font-bold">{n.title}</h4><p className="whitespace-pre-wrap break-words text-sm">{n.content}</p><p className="text-xs text-slate-500">{n.author} · {new Date(n.createdAt).toLocaleString('pt-BR')} · Atualização: {new Date(n.updatedAt).toLocaleString('pt-BR')}</p>{canEdit&&<div className="flex gap-3"><button type="button" onClick={()=>{setEditing(n.id);setCategory(n.category);setTitle(n.title);setContent(n.content);setPriority(n.priority);}}>Editar</button><button type="button" onClick={()=>{if(window.confirm('Excluir esta nota?')&&onSave(notes.filter(x=>x.id!==n.id))!==false)setMessage('Exclusão encaminhada.');}}>Excluir</button></div>}</article>)}
 {canEdit&&<div className="space-y-2 border-t pt-3"><h4 className="font-semibold">{editing?'Editar nota':'Nova nota'}</h4><label className="block text-xs">Categoria<input className="block w-full rounded border p-2" list="process-note-categories" value={category} onChange={e=>setCategory(e.target.value)}/><datalist id="process-note-categories">{PROCESS_NOTE_CATEGORIES.map(c=><option key={c} value={c}/>)}</datalist></label><label className="block text-xs">Título<input className="block w-full rounded border p-2" maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="block text-xs">Conteúdo<textarea className="block w-full rounded border p-2" maxLength={10000} value={content} onChange={e=>setContent(e.target.value)}/></label><label className="flex gap-2"><input type="checkbox" checked={priority} onChange={e=>setPriority(e.target.checked)}/> Fixar como prioridade</label><button type="button" disabled={!category.trim()||!title.trim()||!content.trim()} className="rounded bg-blue-700 px-3 py-2 text-white disabled:opacity-50" onClick={save}>Salvar nota</button>{editing&&<button type="button" onClick={reset}>Cancelar edição</button>}</div>}
 {message&&<p role="status" className="text-xs">{message}</p>}
 </section>;
}
