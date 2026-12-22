import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {processNoteCategories} from '../services/formCatalog';
import {useAccess} from './AccessGate';
import {Plus,Trash2,Printer,Pin,Settings2,StickyNote,Cloud,CloudOff,RefreshCw,LockKeyhole,Search,LayoutGrid,List,Archive,ArchiveRestore,Users,NotebookPen} from 'lucide-react';
import type {ProcessTask,Stage} from '../types';
import type {SystemPendingNote} from '../utils/systemPendingNote';
import {buildProcessStageNote,NOTE_DISTRATO_OPTIONS,type NoteDistratoFilter,type ProcessStageSystemNote} from '../utils/processStageNotes';
export type SystemNote=ProcessStageSystemNote;
type WorkflowNoteKind=Exclude<SystemNote['kind'],'pendings'>;
import {
 createUserNote,deleteUserNote,importLegacyNotesForUser,legacyNotesFromBrowser,
 moveUserNote,newUserNote,noteMigrationDone,patchUserNote,watchUserNotes,NOTE_COLORS,defaultNoteCategoryColor
} from '../services/sharedNotes';
import type {NotePatch,NoteVisibility,UserNote} from '../services/sharedNotes';

const colors=NOTE_COLORS;
const centralCategories=['Lembretes','Procedimentos','Pendências','Anotações gerais','Ideias','Checklists'];
const normalizeSearch=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
type NotesScope='all'|'private'|'public'|'system'|'archived'|'pinned';
const visibilityOf=(note:UserNote):NoteVisibility=>note.visibility??'public';
const noteKey=(note:UserNote)=>visibilityOf(note)+':'+note.id;
const validColor=(v:string)=>colors.some(c=>c.value===v)?v:colors[0].value;
export const sortNotes=(notes:UserNote[])=>notes.sort((a,b)=>Number(b.priority===true)-Number(a.priority===true)||b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
export function noteLastEditLabel(note:UserNote|SystemNote):string {
 if('systemGenerated' in note&&note.systemGenerated)
  return 'Gerada automaticamente pelo FLOWTASK · dados do processo, somente leitura';
 const time=note.updatedAt&&Number.isFinite(Date.parse(note.updatedAt))
  ?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Araguaina'}).format(new Date(note.updatedAt))
  :'Data não confirmada';
 const userAuthor='updatedByName' in note?note.updatedByName:undefined;
 return `Última alteração: ${userAuthor?.trim()||'Usuário não identificado'} · ${time}`;
}

const escapePrintHtml=(value:string)=>value.replace(/[&<>"']/g,char=>({
 '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[char]||char));

/** A impressão reúne apenas as notas já acessíveis na tela, sem consultar
 * outra fonte nem alterar o Firestore. As cores e a autoria são preservadas.
 */
export function buildUserNotesPrintHtml(notes:readonly (UserNote|SystemNote)[],all=false):string{
 const articles=notes.map(note=>{
  const color=validColor(note.color);
  const title=escapePrintHtml(note.title.trim()||'Nota sem título');
  const content=escapePrintHtml(note.content);
  const lastEdit=escapePrintHtml(noteLastEditLabel(note));
  // A regra antiga "break-inside:avoid" movia a primeira nota extensa
  // para a página seguinte, deixando a página inicial praticamente vazia.
  const lines=note.content.split(/\r?\n/).length;
  const noteSize=note.content.length>360||lines>12?'note-long':'note-short';
  return `<article class="${noteSize}" style="background-color:${color}"><h2>${title}</h2><div class="content">${content}</div><footer>${lastEdit}</footer></article>`;
 }).join('');
 const title=all?'Todas as notas - FLOWTASK':(notes[0]?.title.trim()||'Nota sem título')+' - FLOWTASK';
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/>
 <title>${escapePrintHtml(title)}</title>
 <style>
  @page{size:A4;margin:12mm}
  html,body{margin:0;padding:0}
  body{font-family:Arial,sans-serif;color:#172033;font-size:12px}
  h1{font-size:16px;margin:0 0 10px;break-after:avoid;page-break-after:avoid}
  article{box-sizing:border-box;padding:12px;border:1px solid #b1b5bd;border-radius:6px;margin:0 0 10px;break-inside:auto;page-break-inside:auto;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  article.note-short{break-inside:avoid;page-break-inside:avoid}
  article.note-long{break-inside:auto;page-break-inside:auto}
  h2{font-size:15px;margin:0 0 8px;overflow-wrap:anywhere;break-after:avoid;page-break-after:avoid}
  .content{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.32;font-size:12px;orphans:3;widows:3}
  footer{font-size:10px;margin-top:10px;border-top:1px solid #88909c;padding-top:6px;break-inside:avoid;page-break-inside:avoid}
 </style></head><body>${all?'<h1>Notas do FLOWTASK ('+notes.length+')</h1>':''}${articles}</body></html>`;
}

export function printUserNotes(notes:readonly (UserNote|SystemNote)[],all=false):void{
 if(!notes.length)return;
 const popup=window.open('','_blank','width=800,height=700');
 if(!popup){window.alert('Permita janelas pop-up para imprimir as notas.');return;}
 popup.document.open();
 popup.document.write(buildUserNotesPrintHtml(notes,all));
 popup.document.close();
 popup.focus();
 popup.print();
}

export function printUserNote(note:UserNote|SystemNote):void{
 printUserNotes([note]);
}

/** Um único título visível: o próprio input rola internamente e o h3 não editável anima. */
function NoteTitle({title,onChange}:{title:string;onChange?:(value:string)=>void}){
 const viewportRef=useRef<HTMLDivElement>(null);
 const inputRef=useRef<HTMLInputElement>(null);
 const headingRef=useRef<HTMLHeadingElement>(null);
 const [overflow,setOverflow]=useState(0);
 const [focused,setFocused]=useState(false);
 const [hovered,setHovered]=useState(false);
 useLayoutEffect(()=>{
  const viewport=viewportRef.current;
  const element=inputRef.current||headingRef.current;
  if(!viewport||!element)return;
  const measure=()=>{
   let width=element.scrollWidth;
   if(inputRef.current){
    // O scrollWidth de um input não inclui necessariamente o texto inteiro.
    // Medir a fonte real, sem criar outra cópia visível ou invisível do título.
    const style=getComputedStyle(element);
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    if(ctx){
     ctx.font=style.font||`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
     const spacing=parseFloat(style.letterSpacing);
     width=ctx.measureText(title||'Título da nota').width+
      (Number.isFinite(spacing)?Math.max(0,title.length-1)*spacing:0)+6;
    }
   }
   setOverflow(Math.max(0,Math.ceil(width-viewport.clientWidth)));
  };
  measure();
  if(typeof ResizeObserver==='undefined')return;
  const observer=new ResizeObserver(measure);
  observer.observe(viewport);
  return()=>observer.disconnect();
 },[title,onChange]);
 const scrolling=overflow>1&&!focused&&!hovered;
 useEffect(()=>{
  const input=inputRef.current;
  if(!input)return;
  if(!scrolling||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
   input.scrollLeft=0;
   return;
  }
  let frame=0,start:number|undefined;
  const duration=Math.max(6000,overflow/22*1000+3000);
  const animate=(now:number)=>{
   if(start===undefined)start=now;
   const phase=((now-start)%duration)/duration;
   const position=phase<.12?0:phase<.44?(phase-.12)/.32:
    phase<.60?1:phase<.92?1-(phase-.60)/.32:0;
   input.scrollLeft=Math.round(Math.max(0,position)*overflow);
   frame=requestAnimationFrame(animate);
  };
  frame=requestAnimationFrame(animate);
  return()=>{cancelAnimationFrame(frame);input.scrollLeft=0;};
 },[scrolling,overflow,title]);
 return <div ref={viewportRef} className="ft-note-title-viewport relative min-w-0 flex-1 overflow-hidden"
  onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)}
  title={title||undefined} style={{'--ft-title-travel':`-${overflow}px`,'--ft-title-duration':`${Math.max(5,overflow/22+3)}s`} as React.CSSProperties}>
  {onChange?<input ref={inputRef} aria-label="Título da nota" maxLength={100} placeholder="Título da nota"
    value={title} onChange={e=>onChange(e.target.value)}
    onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
    className="ft-note-title w-full min-w-0 border-0 bg-transparent text-sm font-bold outline-none placeholder:text-slate-600"/>:
   <h3 ref={headingRef} className={'ft-note-title-static min-h-5 w-max max-w-none whitespace-nowrap text-sm font-extrabold text-slate-950 '+(scrolling?'ft-note-title-scrolling':'')}>{title}</h3>}
 </div>;
}

const isLongNote=(note:UserNote)=>note.content.length>1000||note.content.split('\n').length>24;

function NoteMosaicTile({children,wide=false,kind}:{children:React.ReactNode;wide?:boolean;kind?:SystemNote['kind']}){
 const tileRef=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const tile=tileRef.current;
  const card=tile?.firstElementChild;
  if(!tile||!card||typeof ResizeObserver==='undefined')return;
  const fit=()=>{
   const spacing=parseFloat(getComputedStyle(tile).paddingBottom)||0;
   tile.style.gridRowEnd='span '+Math.ceil(card.getBoundingClientRect().height+spacing);
  };
  fit();
  const observer=new ResizeObserver(fit);
  observer.observe(card);
  return()=>observer.disconnect();
 },[]);
 return <div ref={tileRef} data-system-note-kind={kind} className={wide?'ft-note-tile ft-note-tile-wide':'ft-note-tile'}>
  {children}
 </div>;
}
function NoteTile(props:React.ComponentProps<typeof NoteCard>){
 return <NoteMosaicTile wide={isLongNote(props.note)}><NoteCard {...props}/></NoteMosaicTile>;
}

export function NoteCard({note,onChange,onDelete,onVisibilityChange,busy=false}:{
 note:UserNote;onChange:(patch:NotePatch)=>void;onDelete:()=>void;
 onVisibilityChange?:(visibility:NoteVisibility)=>void;busy?:boolean
}){
 const contentRef=useRef<HTMLTextAreaElement>(null);
 const [editingLongNote,setEditingLongNote]=useState(false);
 const [settingsOpen,setSettingsOpen]=useState(false);
 const settingsId=React.useId();
 const longNote=isLongNote(note);
 // Clicar no próprio texto (inclusive notas longas em colunas) ativa a
 // edição, mantendo o salvamento automático existente no Firestore.
 useLayoutEffect(()=>{
  if(!editingLongNote||!longNote)return;
  const textarea=contentRef.current;
  if(!textarea)return;
  textarea.focus();
  textarea.setSelectionRange(textarea.value.length,textarea.value.length);
 },[editingLongNote,longNote]);
 // O conteúdo define a altura real do cartão; não há rolagem interna.
 useEffect(()=>{
  const textarea=contentRef.current;
  if(!textarea)return;
  const resize=()=>{
   textarea.style.height='auto';
   textarea.style.height=textarea.scrollHeight+'px';
  };
  resize();
  // Recalcular quando a largura da coluna do mosaico mudar.
  let priorWidth=textarea.clientWidth;
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>{
   if(textarea.clientWidth===priorWidth)return;
   priorWidth=textarea.clientWidth;
   resize();
  });
  observer?.observe(textarea);
  return()=>observer?.disconnect();
 },[note.content,editingLongNote]);
 return <article className={"ft-color-note flex flex-col gap-2.5 rounded-2xl border border-black/10 p-4 shadow-sm"+(longNote?" ft-note-long":"")}
  style={{'--ft-note-color':validColor(note.color),backgroundColor:validColor(note.color),color:'#172033'} as React.CSSProperties}>
  <fieldset disabled={busy} className="flex min-w-0 flex-col gap-2.5">

  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-800">
   <span>{visibilityOf(note)==="private"?"Pessoal":"Equipe"}</span><span>·</span><span>{note.category||"Sem categoria"}</span>
   {note.archived?<span>· Arquivada</span>:<button type="button" title={note.priority?"Desfixar":"Fixar"} aria-label={note.priority?"Desfixar nota":"Fixar nota"} aria-pressed={note.priority===true} onClick={()=>onChange({priority:!note.priority})} className="ml-auto rounded p-1"><Pin size={16} fill={note.priority?"currentColor":"none"}/></button>}
  </div>
  <div className="flex min-w-0 items-center justify-between gap-2">
   <NoteTitle title={note.title} onChange={title=>onChange({title})}/>
   <button type="button" aria-label="Configurações da nota" title="Configurações da nota"
    aria-expanded={settingsOpen} aria-controls={settingsId}
    onClick={()=>setSettingsOpen(value=>!value)}
    className="ft-note-settings-toggle inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-lg border p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700">
    <Settings2 size={17}/>
   </button>
  </div>
  <section id={settingsId} aria-label="Configurações da nota"
   hidden={!settingsOpen} className="ft-note-settings-panel min-w-0 space-y-3 rounded-xl border p-3">
   <div className="flex flex-wrap items-center gap-2">
    <button type="button" aria-label={note.priority?'Remover prioridade da nota':'Fixar nota como prioritária'}
     title={note.priority?'Remover prioridade':'Prioridade: manter no topo'} aria-pressed={note.priority===true}
     onClick={()=>onChange({priority:!note.priority})}
     className="ft-note-priority inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold">
     <Pin size={18} fill={note.priority?'currentColor':'none'}/>{note.priority?'Desfixar':'Fixar'}
    </button>
    <button type="button" aria-label="Imprimir nota" title="Imprimir nota" onClick={()=>printUserNote(note)}
     className="ft-note-print inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold">
     <Printer size={18}/>Imprimir
    </button>
    <button type="button" onClick={()=>{if(visibilityOf(note)==="private"||window.confirm(note.archived?"Restaurar esta nota para toda a equipe?":"Arquivar esta nota para toda a equipe?"))onChange({archived:!note.archived});}} className="inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold">{note.archived?<ArchiveRestore size={17}/>:<Archive size={17}/>} {note.archived?"Restaurar":"Arquivar"}</button>
    <button type="button" aria-label="Excluir nota" title="Excluir nota" onClick={onDelete}
     className="ft-note-delete inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold">
     <Trash2 size={18}/>Excluir
    </button>
   </div>
   <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900">
    Categoria
    <select className="ft-light-input min-h-9 min-w-0 rounded-lg border px-3 py-2" value={note.category||''}
     onChange={event=>onChange({category:event.target.value,color:defaultNoteCategoryColor(event.target.value)})}>
     <option value="">Sem categoria</option>
     {[...new Set([...centralCategories,...processNoteCategories(),...(note.category?[note.category]:[])])].map(category=>
      <option key={category} value={category}>{category}</option>)}
    </select>
   </label>
   <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-900">
    Visibilidade
    <select aria-label="Visibilidade da nota" className="ft-light-input min-h-9 min-w-0 rounded-lg border px-3 py-2 text-sm font-semibold"
     value={visibilityOf(note)} disabled={!onVisibilityChange}
     onChange={event=>onVisibilityChange?.(event.target.value==='private'?'private':'public')}>
     <option value="public">Pública · equipe</option>
     <option value="private">Privada · só eu</option>
    </select>
   </label>
  <details className="ft-note-color-details min-w-0 rounded-lg border border-black/15 bg-white/25">
   <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 [&::-webkit-details-marker]:hidden">
    <span className="inline-block h-4 w-4 shrink-0 rounded-full border border-black/25" style={{backgroundColor:"var(--ft-note-color)"}} aria-hidden="true"/>
    <span className="flex-1">Cor da nota</span>
    <span className="text-[11px] font-medium text-slate-700">{colors.find(c=>c.value===validColor(note.color))?.name}</span>
    <span className="text-slate-700" aria-hidden="true">▾</span>
   </summary>
   <div className="flex flex-wrap items-center gap-2 border-t border-black/10 px-3 py-3" role="group" aria-label="Cores da nota">
    {colors.map(c=><button key={c.value} type="button" title={c.name}
     aria-label={'Cor '+c.name} aria-pressed={validColor(note.color)===c.value}
     onClick={()=>onChange({color:c.value})}
     className={'h-7 w-7 shrink-0 rounded-full border border-black/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 '+(validColor(note.color)===c.value?'ring-2 ring-slate-800 ring-offset-2':'')}
     style={{backgroundColor:c.value}}/>)}
   </div>
  </details>
  </section>
  {longNote&&!editingLongNote&&<button type="button" disabled={busy}
   aria-label="Clique para editar o conteúdo da nota" title="Clique dentro da nota para editar"
   onClick={()=>setEditingLongNote(true)}
   className="ft-note-continuation w-full cursor-text text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700">{note.content}</button>}
  {longNote&&editingLongNote&&<button type="button" onClick={()=>setEditingLongNote(false)}
   className="self-start rounded-md border border-black/20 px-2 py-1 text-xs font-semibold text-slate-900">
   Ver em colunas
  </button>}
  {(!longNote||editingLongNote)&&<textarea ref={contentRef} aria-label="Conteúdo da nota" placeholder="Escreva sua anotação..." value={note.content}
   onChange={e=>{setEditingLongNote(true);onChange({content:e.target.value});}} rows={2} maxLength={10000}
   className="ft-note-content w-full min-h-12 resize-none overflow-hidden border-none bg-transparent text-sm outline-none placeholder:text-slate-600"/>}

  </fieldset>
  <p className="ft-note-last-edit mt-auto text-xs font-medium text-slate-800" aria-label="Informações da última alteração">{noteLastEditLabel(note)}</p>
 </article>;
}

/** Nota bloqueada: renderizada somente a partir de processos confirmados.
 * Não há campos de edição nem operações de escrita, exclusão ou mudança de cor.
 */
export function SystemApprovalNoteCard({note}:{note:SystemNote}){
 return <article className="ft-color-note ft-system-note flex flex-col gap-3 rounded-2xl border-2 border-slate-700 p-4 shadow-sm"
  aria-label={'Nota automática bloqueada: '+note.title}
  style={{'--ft-note-color':note.color,backgroundColor:note.color,color:'#172033'} as React.CSSProperties}>
  <header className="flex flex-wrap items-start justify-between gap-2">
   <div className="min-w-0 flex-1 space-y-1">
    <NoteTitle title={note.title}/>
    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
     <LockKeyhole size={14} aria-hidden="true"/> Nota gerada pelo sistema · bloqueada para edição
    </p>
   </div>
   <button type="button" aria-label={'Imprimir nota automática '+note.title}
    onClick={()=>printUserNote(note)} className="ft-note-print rounded-md p-1.5 text-slate-950 hover:bg-white/40"
    title="Imprimir nota automática"><Printer size={16}/></button>
  </header>
  <p className="text-xs font-semibold text-slate-900">{note.count} processo(s) nesta situação{(note.kind==='pendings'||note.kind==='correction')&&' · '+note.pendingCount+' pendência(s) ativa(s)'}</p>
  <details className="ft-system-note-details rounded-lg border border-slate-600/35 bg-white/35 p-3">
   <summary className="cursor-pointer text-xs font-bold text-slate-950">
    {note.kind==='pendings'?'Visualizar ID e detalhes das pendências':note.kind==='correction'?'Visualizar resumo numerado e pendências identificadas':'Visualizar resumo numerado dos processos (1., 2., 3.…)'}
   </summary>
   {note.kind==='pendings'&&note.groups.length>0?<div className="ft-system-pending-groups mt-3">{note.groups.map((group,index)=><pre key={index} className="ft-system-pending-group whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-900">{group}</pre>)}</div>:<pre className="mt-3 whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-900">
    {note.content}
   </pre>}
  </details>
  <p className="text-[11px] font-semibold text-slate-800">
   {note.kind==='pendings'?'Atualização automática: pendências operacionais e campos vazios da exportação. Os campos de exportação desaparecem somente quando a fonte deixa de estar vazia.':'Atualização automática conforme a etapa cadastrada. Não é possível alterar, excluir ou dispensar esta nota.'}
  </p>
 </article>;
}

/** Filtro independente da nota virtual, inclusive para totais e impressão. */
export function SystemCentralNote({note,filter,onFilter}:{note:SystemNote;filter:NoteDistratoFilter;onFilter:(value:NoteDistratoFilter)=>void}){
 return <div data-system-note-kind={note.kind} className="min-w-0 space-y-2">
  <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">
   Tipo de distrato da nota
   <select aria-label="Tipo de distrato da nota" className="ft-light-input min-w-0 max-w-full flex-1 rounded-md border border-current/30 px-2 py-1.5" value={filter} onChange={event=>onFilter(event.target.value as NoteDistratoFilter)}>
    {NOTE_DISTRATO_OPTIONS.map(option=><option key={option} value={option}>{option==='all'?'Todos os tipos':option}</option>)}
   </select>
  </label>
  <SystemApprovalNoteCard note={note}/>
 </div>;
}

/** API existente para a nota geral, que permanece somente na Central. */
export function SystemPendingCentralNote(props:{note:SystemPendingNote;filter:NoteDistratoFilter;onFilter:(value:NoteDistratoFilter)=>void}){
 return <SystemCentralNote {...props}/>;
}

type Draft={note:UserNote;patch:NotePatch;revision:number;timer?:ReturnType<typeof setTimeout>};
export function NotesView({uid,tasks=[],stages=[],processDataReady=false,onOpenSystemNote}:{uid:string;tasks?:readonly ProcessTask[];stages?:readonly Stage[];processDataReady?:boolean;onOpenSystemNote?:(kind:Exclude<SystemNote['kind'],'pendings'>)=>void}){
 const {profile}=useAccess();
 const actorName=profile.name;
 const actorNameRef=useRef(actorName);
 actorNameRef.current=actorName;
 // Notas virtuais: nenhuma gravação no Firestore, sempre recalculadas a
 // partir dos mesmos processos e etapas das guias operacionais.
 const [pendingDistratoFilter,setPendingDistratoFilter]=useState<NoteDistratoFilter>('all');
 const [workflowFilters,setWorkflowFilters]=useState<Record<WorkflowNoteKind,NoteDistratoFilter>>({conference:'all',correction:'all',ready:'all'});
 const systemNotes:readonly SystemNote[]=React.useMemo(()=>processDataReady?[
  buildProcessStageNote('conference',tasks,stages,workflowFilters.conference),
  buildProcessStageNote('correction',tasks,stages,workflowFilters.correction),
  buildProcessStageNote('ready',tasks,stages,workflowFilters.ready),
  buildProcessStageNote('pendings',tasks,stages,pendingDistratoFilter),
 ]:[],[processDataReady,tasks,stages,pendingDistratoFilter,workflowFilters]);
 const [notes,setNotes]=useState<UserNote[]>([]);
 const [categoryFilter,setCategoryFilter]=useState('');
 const [scope,setScope]=useState<NotesScope>('all');
 const [query,setQuery]=useState('');
 const [layout,setLayout]=useState<'grid'|'list'>('grid');
 const activeNotes=notes.filter(note=>!note.archived);
 const archivedNotes=notes.filter(note=>note.archived);
 const matches=(note:UserNote|SystemNote)=>normalizeSearch([note.title,note.content,'category' in note?note.category||'':''].join(' ')).includes(normalizeSearch(query.trim()));
 const shownNotes=(scope==='archived'?archivedNotes:scope==='system'?[]:activeNotes).filter(note=>(scope!=='private'&&scope!=='public'||visibilityOf(note)===scope)&&(scope!=='pinned'||note.priority)&&(!categoryFilter||note.category===categoryFilter)&&matches(note));
 const shownSystem=(scope==='all'||scope==='system')?systemNotes.filter(note=>(!categoryFilter||('category' in note&&note.category===categoryFilter))&&matches(note)):[];
 const linkedSystem=shownSystem.filter((note):note is Exclude<SystemNote,SystemPendingNote>=>note.kind!=='pendings');
 const pinnedNotes=shownNotes.filter(note=>note.priority&&!note.archived);
 const recentNotes=shownNotes.filter(note=>!note.priority||note.archived);
 const visiblePrintNotes:readonly (UserNote|SystemNote)[]=[...shownSystem,...shownNotes];
 const [ready,setReady]=useState(false);
 const [error,setError]=useState('');
 const [online,setOnline]=useState(false);
 const [subscriptionAttempt,setSubscriptionAttempt]=useState(0);
 const [pending,setPending]=useState(0);
 const [movingNote,setMovingNote]=useState<string|null>(null);
 const moving=useRef<string|null>(null);
 const [legacy,setLegacy]=useState<UserNote[]>(()=>legacyNotesFromBrowser());
 const [migrationDone,setMigrationDone]=useState(()=>noteMigrationDone(uid));
 const [importing,setImporting]=useState(false);
 const notesRef=useRef<UserNote[]>([]);
 const drafts=useRef<Map<string,Draft>>(new Map());
 const queue=useRef<Map<string,Promise<void>>>(new Map());
 const creating=useRef<Set<string>>(new Set());
 const deleting=useRef<Set<string>>(new Set());
 const revision=useRef(0);
 const currentUid=useRef(uid);
 const subscribedUid=useRef<string|null>(null);
 const active=useRef(true);
 const syncPending=()=>{
  if(active.current)setPending(drafts.current.size+creating.current.size+deleting.current.size);
 };
 const setVisible=(next:UserNote[])=>{notesRef.current=sortNotes(next);if(active.current)setNotes([...notesRef.current]);};
 const report=(problem:unknown)=>{
  if(active.current)setError(problem instanceof Error?problem.message:'Não foi possível sincronizar as notas.');
 };
 const flush=(id:string)=>{
  const draft=drafts.current.get(id);
  if(!draft)return;
  if(draft.timer){clearTimeout(draft.timer);delete draft.timer;}
  const patch={...draft.patch};
  const savedRevision=draft.revision;
  const owner=currentUid.current;
  const previous=queue.current.get(id)||Promise.resolve();
  const job=previous.catch(()=>{}).then(()=>patchUserNote(owner,draft.note.id,patch,actorNameRef.current,visibilityOf(draft.note)));
  queue.current.set(id,job);
  void job.then(()=>{
   if(drafts.current.get(id)?.revision===savedRevision)drafts.current.delete(id);
   if(active.current){setError('');syncPending();}
  }).catch(problem=>{report(problem);syncPending();});
  return job;
 };
 const edit=(id:string,patch:NotePatch)=>{
  if(deleting.current.has(id)||moving.current===id)return;
  const item=notesRef.current.find(note=>noteKey(note)===id);
  if(!item)return;
  setVisible(notesRef.current.map(note=>noteKey(note)===id?
   {...note,...patch}:note));
  const previous=drafts.current.get(id);
  if(previous?.timer)clearTimeout(previous.timer);
  const next:Draft={note:item,patch:{...previous?.patch,...patch},revision:++revision.current};
  next.timer=setTimeout(()=>flush(id),400);
  drafts.current.set(id,next);
  syncPending();
 };
 const add=(visibility:NoteVisibility)=>{
  if(!ready)return;
  if(notesRef.current.length>=200){setError('Limite de 200 notas atingido.');return;}
  setScope(visibility);setQuery('');setCategoryFilter('');
  const note=newUserNote(visibility),owner=currentUid.current;
  const id=noteKey(note);
  creating.current.add(id);
  setVisible([note,...notesRef.current]);
  syncPending();
  const job=createUserNote(owner,note,actorNameRef.current);
  queue.current.set(id,job);
  void job.then(()=>{
   creating.current.delete(id);syncPending();if(active.current)setError('');
  }).catch(problem=>{report(problem);syncPending();});
 };
 const remove=(id:string)=>{
  const existing=notesRef.current.find(note=>noteKey(note)===id);
  if(!existing||moving.current===id)return;
  if(!window.confirm(visibilityOf(existing)==='private'?'Excluir esta nota privada?':'Excluir esta nota para todos os usuários do FLOWTASK?'))return;
  deleting.current.add(id);
  const draft=drafts.current.get(id);
  if(draft?.timer)clearTimeout(draft.timer);
  drafts.current.delete(id);
  setVisible(notesRef.current.filter(note=>noteKey(note)!==id));
  syncPending();
  const owner=currentUid.current;
  const previous=queue.current.get(id)||Promise.resolve();
  const job=previous.catch(()=>{}).then(()=>deleteUserNote(owner,existing.id,visibilityOf(existing)));
  queue.current.set(id,job);
  void job.then(()=>{deleting.current.delete(id);syncPending();if(active.current)setError('');})
   .catch(problem=>{deleting.current.delete(id);setVisible([existing,...notesRef.current]);report(problem);syncPending();});
 };
 const changeVisibility=async(note:UserNote,to:NoteVisibility)=>{
  const from=visibilityOf(note),id=noteKey(note),owner=currentUid.current;
  if(!online||moving.current||from===to)return;
  if(!window.confirm(to==='private'
   ?'Retirar esta nota do quadro da equipe e torná-la visível somente para sua conta?'
   :'Compartilhar esta nota com todos os usuários ativos do FLOWTASK?'))return;
  moving.current=id;
  setMovingNote(id);
  try{
   await (flush(id)||queue.current.get(id));
   await moveUserNote(owner,note.id,from,to,actorNameRef.current);
   if(active.current&&currentUid.current===owner)setError('');
  }catch(problem){
   if(currentUid.current===owner)report(problem);
  }finally{
   if(currentUid.current===owner){
    moving.current=null;
    if(active.current)setMovingNote(null);
   }
  }
 };
 // Keep pending edits visible while Firestore emits snapshots from other devices.
 useEffect(()=>{
  active.current=true;currentUid.current=uid;
  setReady(false);setOnline(false);setError('');
  // A reconexão não pode apagar rascunhos, inclusões e exclusões pendentes.
  if(subscribedUid.current!==uid){
   moving.current=null;setMovingNote(null);
   setVisible([]);drafts.current.clear();queue.current.clear();creating.current.clear();deleting.current.clear();
   setLegacy(legacyNotesFromBrowser());setMigrationDone(noteMigrationDone(uid));
   subscribedUid.current=uid;
  }
  let disposed=false;
  let unsubscribe=()=>{};
  try{
   unsubscribe=watchUserNotes(uid,(remote,confirmed)=>{
    if(disposed)return;
    setReady(true);setOnline(confirmed);
    const merged=new Map(remote.map(note=>[noteKey(note),note]));
    for(const id of creating.current){
     const item=notesRef.current.find(note=>noteKey(note)===id);
     if(item&&!merged.has(id))merged.set(id,item);
    }
    for(const [id,draft] of drafts.current){
     const item=notesRef.current.find(note=>noteKey(note)===id);
     if(item&&merged.has(id))merged.set(id,{...merged.get(id)!,...draft.patch,updatedAt:item.updatedAt});
    }
    for(const id of deleting.current)merged.delete(id);
    setVisible([...merged.values()]);
   },problem=>{if(!disposed){setReady(true);setOnline(false);report(problem);}});
  }catch(problem){setReady(true);setOnline(false);report(problem);}
  return ()=>{
   disposed=true;
   // Flush unsent edits when leaving the Notes tab.
   for(const id of drafts.current.keys())flush(id);
   unsubscribe();active.current=false;
  };
 },[uid,subscriptionAttempt]);
 const retry=()=>{
  // onSnapshot encerra a escuta após um erro de permissão/rede: não basta reenviar alterações.
  for(const id of drafts.current.keys())flush(id);
  setSubscriptionAttempt(value=>value+1);
 };
 const importOld=async()=>{
  if(!legacy.length||importing)return;
  if(!window.confirm('Compartilhar '+legacy.length+' nota(s) antigas deste navegador com TODOS os usuários?\nEssas notas podem conter informações particulares. Confirme que você tem autorização.'))return;
  setImporting(true);setError('');
  try{
   const count=await importLegacyNotesForUser(uid,legacy);
   setMigrationDone(true);
   setError('');
   if(count===0&&active.current)setError('As notas antigas já estavam na nuvem. Nenhuma nota foi substituída.');
  }catch(problem){report(problem);}
  finally{if(active.current)setImporting(false);}
 };
 return <section className="ft-nexus-notes-content space-y-2" aria-label="Blocos de notas">
  <div className="flex flex-wrap justify-between items-center gap-3">
   <div>
    <h2 className="flex items-center gap-2 text-xl font-bold"><NotebookPen size={22}/> FlowNotes · Central de notas</h2>
    <p className="text-xs opacity-75">Anotações pessoais, da equipe e resumos automáticos.</p>
   </div>
   <div className="flex flex-wrap items-center gap-2">
    <button type="button" disabled={!visiblePrintNotes.length} onClick={()=>printUserNotes(visiblePrintNotes,true)}
     aria-label="Imprimir notas da seleção" title="Imprimir notas da seleção em um único documento"
     className="flex items-center gap-2 rounded-lg border border-indigo-300 bg-white px-4 py-2 text-sm font-semibold text-indigo-900 hover:bg-indigo-50 disabled:opacity-50">
     <Printer size={16}/>Imprimir seleção ({visiblePrintNotes.length})
    </button>
    <button type="button" disabled={!ready||!online} onClick={()=>add('public')}
     className="flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
     <Plus size={16}/>Nova nota pública
    </button>
    <button type="button" disabled={!ready||!online} onClick={()=>add('private')}
     className="flex items-center gap-2 rounded-lg border border-indigo-300 bg-white px-4 py-2 text-sm font-semibold text-indigo-900 disabled:opacity-50">
     <Plus size={16}/>Nova nota privada
    </button>
   </div>
  </div>
  <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
   {([{label:'Notas ativas',value:activeNotes.length,scope:'all',Icon:StickyNote},{label:'Fixadas',value:activeNotes.filter(n=>n.priority).length,scope:'pinned',Icon:Pin},{label:'Da equipe',value:activeNotes.filter(n=>visibilityOf(n)==='public').length,scope:'public',Icon:Users},{label:'Arquivadas',value:archivedNotes.length,scope:'archived',Icon:Archive}] as const).map(({label,value,scope:target,Icon})=>
    <button key={label} type="button" onClick={()=>{setScope(target);setQuery('');setCategoryFilter('');}} className="flex min-w-0 items-center gap-2 rounded-xl border border-current/20 px-3 py-2 text-left"><Icon size={18} className="shrink-0 opacity-70"/><span className="min-w-0"><span className="block text-xs opacity-75">{label}</span><strong className="block text-lg tabular-nums">{online?value:'—'}</strong></span></button>)}
  </div>
  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-current/20 p-2">
   <label className="flex min-w-0 flex-1 items-center gap-2"><Search size={17}/><input aria-label="Pesquisar notas" placeholder="Pesquisar notas..." value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm"/></label>
   <select aria-label="Filtrar categoria" className="ft-light-input max-w-full rounded-lg border px-3 py-2 text-sm" value={categoryFilter} onChange={event=>setCategoryFilter(event.target.value)}>
    <option value="">Todas as categorias</option>
    {[...new Set([...centralCategories,...processNoteCategories(),...notes.flatMap(note=>note.category?[note.category]:[])])].map(category=><option key={category} value={category}>{category}</option>)}
   </select>
   <div role="group" aria-label="Visualização" className="flex gap-1">
    <button type="button" title="Mosaico" aria-label="Mosaico" aria-pressed={layout==='grid'} onClick={()=>setLayout('grid')} className={'rounded-lg border p-2 '+(layout==='grid'?'ring-2 ring-emerald-500':'')}><LayoutGrid size={17}/></button>
    <button type="button" title="Lista" aria-label="Lista" aria-pressed={layout==='list'} onClick={()=>setLayout('list')} className={'rounded-lg border p-2 '+(layout==='list'?'ring-2 ring-emerald-500':'')}><List size={17}/></button>
   </div>
  </div>
  <nav aria-label="Visibilidade das notas" className="flex flex-wrap gap-1 border-b border-current/20">
   {([['all','Todas'],['pinned','Fixadas'],['private','Pessoais'],['public','Compartilhadas'],['system','Automáticas'],['archived','Arquivadas']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={scope===id} onClick={()=>{setScope(id);if(id==='system')setCategoryFilter('');}} className={'rounded-t-lg border-b-2 px-3 py-2 text-sm font-semibold '+(scope===id?'border-emerald-500':'border-transparent opacity-75')}>{label}</button>)}
  </nav>
  <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-3 text-xs">
   {online?<span className="inline-flex items-center gap-1 text-emerald-700"><Cloud size={15}/>Sincronização ativa</span>:
    <span className="inline-flex items-center gap-1 text-amber-700"><CloudOff size={15}/>{ready?'Sincronização indisponível':'Carregando notas da conta...'}</span>}
   {pending>0&&<span className="text-indigo-700">{pending} nota(s) com alteração pendente</span>}
   {error&&<button type="button" onClick={retry} className="inline-flex items-center gap-1 text-indigo-700 underline"><RefreshCw size={14}/>Reconectar e reenviar alterações</button>}
  </div>
  {error&&<p role="alert" className="rounded-md border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
  {legacy.length>0&&!migrationDone&&<aside className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-2">
   <strong>Notas antigas encontradas neste navegador</strong>
   <p>Há {legacy.length} nota(s) salvas antes da sincronização. Elas não são atribuídas automaticamente a uma conta para proteger sua privacidade.</p>
   <button type="button" disabled={importing||!ready||!online} onClick={()=>void importOld()}
    className="rounded-lg bg-amber-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
    {importing?'Importando...':'Compartilhar notas antigas deste navegador'}
   </button>
  </aside>}
  <div className="ft-notes-board space-y-4 rounded-2xl border border-current/20 p-3 sm:p-4" aria-label="Quadro de notas">
   {(scope==='all'||scope==='system')&&(!processDataReady||shownSystem.length>0)&&<section className="space-y-2">
    <h3 className="flex items-center gap-2 text-sm font-bold"><LockKeyhole size={16}/> Notas automáticas</h3>
    <p className="text-xs opacity-75">Somente leitura · geradas pelos processos e disponíveis exclusivamente no Workspace → Notas.</p>
    {!processDataReady?<p role="status" className="rounded-lg border border-amber-400/50 p-3 text-xs">Aguardando confirmação dos processos e das etapas no Firestore. Não serão apresentados resumos de informações não confirmadas.</p>:<>
     {linkedSystem.length>0&&<nav className="flex flex-wrap gap-2" aria-label="Abrir as abas dos processos">{linkedSystem.map(note=><button key={note.id} type="button" className="ft-navigation-tab rounded-lg border border-current/20 px-3 py-2 text-xs font-semibold" disabled={!onOpenSystemNote} title="Abrir a aba correspondente dos processos" onClick={()=>onOpenSystemNote?.(note.kind)}>{note.title} · {note.count}</button>)}</nav>}
     {shownSystem.length>0&&<div className={layout==='grid'?'ft-notes-mosaic':'space-y-2'} aria-label="Notas automáticas">
       {shownSystem.map(note=>{
        const card=note.kind==='pendings'?<SystemPendingCentralNote note={note} filter={pendingDistratoFilter} onFilter={setPendingDistratoFilter}/>:<SystemCentralNote note={note} filter={workflowFilters[note.kind]} onFilter={filter=>setWorkflowFilters(previous=>({...previous,[note.kind]:filter}))}/>;
        return layout==='grid'?<NoteMosaicTile key={note.id} kind={note.kind}>{card}</NoteMosaicTile>:<React.Fragment key={note.id}>{card}</React.Fragment>;
       })}
      </div>}
    </>}
   </section>}
   {([{label:'Notas fixadas',items:pinnedNotes},{label:scope==='archived'?'Notas arquivadas':'Notas recentes',items:recentNotes}]).filter(group=>group.items.length>0).map(group=>
    <section key={group.label} className="space-y-2">
     <h3 className="flex items-center gap-2 text-sm font-bold">{group.label==='Notas fixadas'?<Pin size={16}/>:scope==='archived'?<Archive size={16}/>:<StickyNote size={16}/>} {group.label} <span className="font-normal opacity-70">({group.items.length})</span></h3>
     <div className={layout==='grid'?'ft-notes-mosaic':'space-y-2'} aria-label={group.label}>
      {group.items.map(note=>{const props={note,busy:movingNote===noteKey(note),onChange:(patch:NotePatch)=>edit(noteKey(note),patch),onDelete:()=>remove(noteKey(note)),onVisibilityChange:online?(visibility:NoteVisibility)=>void changeVisibility(note,visibility):undefined};return layout==='grid'?<NoteTile key={noteKey(note)} {...props}/>:<NoteCard key={noteKey(note)} {...props}/>;})}
     </div>
    </section>)}
   {ready&&!error&&!visiblePrintNotes.length&&<p className="rounded-xl border border-dashed p-6 text-center text-sm opacity-75"><StickyNote className="mx-auto mb-2"/>{query||categoryFilter?'Nenhuma nota corresponde aos filtros.':'Nenhuma nota nesta visualização.'}</p>}
  </div>
  <p className="text-xs opacity-70">Notas manuais públicas podem ser editadas e excluídas pelos usuários ativos; notas privadas pertencem à sua conta. As notas automáticas são somente leitura e não podem ser editados ou excluídos.</p>
 </section>;
}
