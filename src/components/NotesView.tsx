import React,{useState} from 'react';
import {Plus,Trash2,StickyNote} from 'lucide-react';
type Note={id:string;title:string;content:string;color:string;updatedAt:string};
const KEY='flowtask_calendar_notes_v1';
const colors=[{name:'Amarelo',value:'#fde68a'},{name:'Verde',value:'#a7f3d0'},{name:'Azul',value:'#bfdbfe'},{name:'Rosa',value:'#fbcfe8'},{name:'Roxo',value:'#ddd6fe'},{name:'Laranja',value:'#fed7aa'}];
const validColor=(v:string)=>colors.some(c=>c.value===v)?v:colors[0].value;
function load():Note[]{try{const data:unknown=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(data)?data.filter((v):v is Note=>Boolean(v&&typeof v.id==='string'&&typeof v.title==='string'&&typeof v.content==='string'&&typeof v.color==='string')):[];}catch{return [];}}
export function NotesView(){
 const [notes,setNotes]=useState<Note[]>(load);
 const [error,setError]=useState('');
 const store=(next:Note[])=>{try{localStorage.setItem(KEY,JSON.stringify(next));setNotes(next);setError('');}catch{setError('Não foi possível salvar as notas neste navegador.');}};
 const update=(id:string,change:Partial<Note>)=>store(notes.map(n=>n.id===id?{...n,...change,updatedAt:new Date().toISOString()}:n));
 const add=()=>store([{id:typeof crypto!=='undefined'&&'randomUUID'in crypto?crypto.randomUUID():Date.now().toString(36),title:'',content:'',color:colors[0].value,updatedAt:new Date().toISOString()},...notes]);
 return <section className="space-y-4" aria-label="Blocos de notas">
  <div className="flex flex-wrap justify-between items-center gap-3"><div><h2 className="text-xl font-bold">Blocos de notas</h2><p className="text-xs opacity-75">Anotações rápidas com cores personalizadas. Salvas automaticamente neste navegador.</p></div><button type="button" onClick={add} className="flex items-center gap-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white"><Plus size={16}/>Nova nota</button></div>
  {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
  {!notes.length&&<p className="rounded-xl border border-dashed p-8 text-center text-sm opacity-75"><StickyNote className="mx-auto mb-2"/>Adicione um bloco colorido para começar.</p>}
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{notes.map(note=><article key={note.id} className="ft-color-note flex min-h-52 flex-col gap-3 rounded-2xl border border-black/10 p-4 shadow-sm" style={{'--ft-note-color':validColor(note.color),backgroundColor:validColor(note.color),color:'#172033'} as React.CSSProperties}>
   <div className="flex items-center justify-between gap-2"><input aria-label="Título da nota" maxLength={100} placeholder="Título da nota" value={note.title} onChange={e=>update(note.id,{title:e.target.value})} style={{backgroundColor:validColor(note.color),color:"#172033"}} className="min-w-0 flex-1 border-0 border-b border-black/15 text-sm font-bold outline-none placeholder:text-slate-600"/>
   <button type="button" aria-label="Excluir nota" title="Excluir nota" onClick={()=>{if(window.confirm('Excluir esta nota?'))store(notes.filter(n=>n.id!==note.id));}} className="rounded-md p-1.5" style={{backgroundColor:validColor(note.color)}}><Trash2 size={16}/></button></div>
   <textarea aria-label="Conteúdo da nota" placeholder="Escreva sua anotação..." value={note.content} onChange={e=>update(note.id,{content:e.target.value})} rows={5} style={{backgroundColor:validColor(note.color),color:"#172033"}} className="w-full flex-1 resize-y border-none text-sm outline-none placeholder:text-slate-600"/>
   <div className="flex flex-wrap items-center gap-2" aria-label="Cores da nota">{colors.map(c=><button key={c.value} type="button" title={c.name} aria-label={'Cor '+c.name} aria-pressed={validColor(note.color)===c.value} onClick={()=>update(note.id,{color:c.value})} className={'h-6 w-6 rounded-full border border-black/20 '+(validColor(note.color)===c.value?'ring-2 ring-slate-800 ring-offset-2':'')} style={{backgroundColor:c.value}}/>)}</div>
  </article>)}</div>
  <p className="text-xs opacity-70">As notas são privadas deste navegador; não são compartilhadas pelo Firestore nem enviadas ao Google Calendar.</p>
 </section>;
}
