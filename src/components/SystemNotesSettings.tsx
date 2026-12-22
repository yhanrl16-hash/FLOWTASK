import React,{useState} from 'react';
import type {ProcessTask,Stage} from '../types';
import {useSystemNoteTemplates,saveSystemNoteTemplates} from '../services/systemNoteSettings';
import {BUILT_IN_NOTE_TEMPLATES,NOTE_CATEGORIES,NOTE_CONDITIONS,NOTE_FIELDS,NOTE_GROUPS,NOTE_LOCATIONS,NOTE_ROLES,NOTE_SOURCES,buildNoteFromTemplate,fieldAllowed,type NotePart,type SystemNoteTemplate} from '../utils/systemNoteTemplates';

type Props={tasks:readonly ProcessTask[];stages:readonly Stage[];isAdmin:boolean;adminUid:string;ready:boolean};
/** Alteração em conferência: nada é gravado antes de "Aplicar". */
type Pending={draft:SystemNoteTemplate;action:'save'|'activate'|'deactivate'|'restore'|'preview'|'delete'};

const button='rounded border border-indigo-700 px-3 py-1.5 text-xs font-semibold text-indigo-700 disabled:opacity-40';
const input='block w-full rounded border p-2 text-sm';
const content=(t:SystemNoteTemplate)=>JSON.stringify({...t,active:true,customized:false});

export function SystemNotesSettings({tasks,stages,isAdmin,adminUid,ready}:Props){
 const store=useSystemNoteTemplates();
 const [draft,setDraft]=useState<SystemNoteTemplate|null>(null);
 const [pending,setPending]=useState<Pending|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 if(!isAdmin)return <section className="bg-white border rounded-xl p-4"><h2 className="font-bold text-lg">Notas do sistema</h2><p className="text-sm text-slate-600">Gerenciamento restrito aos administradores.</p></section>;
 const canSave=store.ready&&!busy;
 const newId=()=>'note-'+crypto.randomUUID();
 const open=(next:SystemNoteTemplate|null)=>{setDraft(next);setPending(null);setMessage('');};
 const create=()=>open({id:newId(),customized:true,name:'Nova nota',title:'Nova nota',description:'',source:'all',stageIds:[],categories:[],condition:'none',parts:[{type:'field',field:'clientId'},{type:'field',field:'clientName'}],numbering:true,groupBy:'none',locations:['central'],color:'#fef3c7',viewerRoles:[],active:true});
 const duplicate=(t:SystemNoteTemplate)=>open({...structuredClone(t),builtIn:undefined,customized:true,id:newId(),name:(t.name+' (cópia)').slice(0,80),active:false});
 const patch=(change:Partial<SystemNoteTemplate>)=>{setDraft(old=>old?{...old,...change}:old);setPending(null);};
 const toggle=<T,>(list:T[],value:T)=>list.includes(value)?list.filter(v=>v!==value):[...list,value];
 const move=(index:number,step:number)=>{if(!draft)return;const parts=[...draft.parts];const [item]=parts.splice(index,1);parts.splice(index+step,0,item);patch({parts});};
 const prepareSave=()=>{
  if(!draft)return;
  if(!draft.name.trim()||!draft.title.trim()){setMessage('Informe o nome e o título da nota.');return;}
  if(!draft.parts.length){setMessage('Inclua ao menos um campo ou texto.');return;}
  const original=store.templates.find(t=>t.id===draft.id);
  // Um original só deixa o gerador oficial quando o conteúdo realmente muda.
  const customized=!draft.builtIn||Boolean(original?.customized)||!original||content(original)!==content(draft);
  setPending({draft:{...draft,customized},action:'save'});
 };
 const apply=async()=>{
  if(!pending||pending.action==='preview'||!canSave)return;
  const {draft:target,action}=pending;
  const exists=store.templates.some(t=>t.id===target.id);
  const next=action==='delete'?store.templates.filter(t=>t.id!==target.id):exists?store.templates.map(t=>t.id===target.id?target:t):[...store.templates,target];
  setBusy(true);setMessage('');
  try{await saveSystemNoteTemplates(next,adminUid);setPending(null);setDraft(null);setMessage('Alteração aplicada para todos os usuários.');}
  catch(error){setMessage('Não foi possível salvar. Confirme a permissão e a publicação das regras do Firestore. '+(error instanceof Error?error.message:''));}
  finally{setBusy(false);}
 };
 const preview=pending&&ready?buildNoteFromTemplate(pending.draft,tasks,stages):null;
 const actionLabel={save:'Aplicar alterações',activate:'Confirmar ativação',deactivate:'Confirmar desativação',restore:'Confirmar restauração',delete:'Confirmar exclusão',preview:''};
 return <section className="bg-white border rounded-xl p-4 space-y-3" aria-label="Notas do sistema">
  <div><h2 className="font-bold text-lg">Notas do sistema</h2>
   <p className="text-sm text-slate-600">Modelos das notas automáticas. As notas continuam somente leitura; aqui se define o que cada uma apresenta.</p></div>
  {store.error&&<p role="alert" className="text-sm text-rose-700">Modelos compartilhados indisponíveis: {store.error}. Os originais continuam em uso.</p>}
  {!store.ready&&!store.error&&<p role="status" className="text-xs">Aguardando a confirmação do servidor…</p>}
  <button type="button" className={button} onClick={create}>Criar nova nota</button>
  <ul className="divide-y rounded-lg border">
   {store.templates.map(t=><li key={t.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
    <div className="min-w-0"><strong className="text-sm">{t.name}</strong>
     <p className="text-xs text-slate-600">{t.builtIn?(t.customized?'Modelo original personalizado':'Modelo original'):'Nota criada'} · {t.active?'Ativa':'Desativada'}</p></div>
    <div className="flex flex-wrap gap-1">
     <button type="button" className={button} onClick={()=>open(structuredClone(t))}>Editar</button>
     <button type="button" className={button} onClick={()=>duplicate(t)}>Duplicar</button>
     <button type="button" className={button} onClick={()=>{open(null);setPending({draft:t,action:'preview'});}}>Pré-visualizar</button>
     <button type="button" className={button} disabled={!canSave} onClick={()=>{open(null);setPending({draft:{...t,active:!t.active},action:t.active?'deactivate':'activate'});}}>{t.active?'Desativar':'Ativar'}</button>
     {t.builtIn&&<button type="button" className={button} disabled={!canSave||(!t.customized&&t.active)} onClick={()=>{open(null);setPending({draft:structuredClone(BUILT_IN_NOTE_TEMPLATES.find(o=>o.id===t.id)!),action:'restore'});}}>Restaurar configuração original</button>}
     {!t.builtIn&&<button type="button" className={button} disabled={!canSave} onClick={()=>{open(null);setPending({draft:t,action:'delete'});}}>Excluir</button>}
    </div>
   </li>)}
  </ul>
  {draft&&<fieldset className="space-y-3 rounded-lg border p-3"><legend className="px-1 text-sm font-bold">{draft.name}</legend>
   <div className="grid gap-2 sm:grid-cols-2">
    <label className="text-xs font-semibold">Nome<input className={input} maxLength={80} value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
    <label className="text-xs font-semibold">Título<input className={input} maxLength={120} value={draft.title} onChange={e=>patch({title:e.target.value})}/></label>
    <label className="text-xs font-semibold sm:col-span-2">Descrição<input className={input} maxLength={300} value={draft.description} onChange={e=>patch({description:e.target.value})}/></label>
    <label className="text-xs font-semibold">Base de processos<select className={input} disabled={Boolean(draft.builtIn)} value={draft.source} onChange={e=>{const source=e.target.value as SystemNoteTemplate['source'];patch({source,parts:draft.parts.filter(p=>p.type==='text'||fieldAllowed(p.field,source))});}}>{NOTE_SOURCES.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
    <label className="text-xs font-semibold">Condição de geração<select className={input} value={draft.condition} onChange={e=>patch({condition:e.target.value as SystemNoteTemplate['condition']})}>{NOTE_CONDITIONS.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
    <label className="text-xs font-semibold">Agrupamento<select className={input} value={draft.groupBy} onChange={e=>patch({groupBy:e.target.value as SystemNoteTemplate['groupBy']})}>{NOTE_GROUPS.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
    <label className="text-xs font-semibold">Cor<input type="color" className="block h-10 w-20 rounded border" value={draft.color} onChange={e=>patch({color:e.target.value})}/></label>
   </div>
   <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={draft.numbering} onChange={e=>patch({numbering:e.target.checked})}/> Numerar os processos</label>
   {([
    ['Etapas vinculadas (nenhuma marcada = todas)',[...stages].sort((a,b)=>a.order-b.order).map(s=>[s.id,s.name]),draft.stageIds,(v:string)=>patch({stageIds:toggle(draft.stageIds,v)})],
    ['Tipos de processo (nenhum marcado = todos)',NOTE_CATEGORIES.map(c=>[c,c]),draft.categories,(v:string)=>patch({categories:toggle(draft.categories,v as SystemNoteTemplate['categories'][number])})],
    ['Localização no sistema',NOTE_LOCATIONS.map(l=>[l.id,l.label]),draft.locations,(v:string)=>patch({locations:toggle(draft.locations,v as SystemNoteTemplate['locations'][number])})],
    ['Quem visualiza (nenhum marcado = todos; administradores sempre)',NOTE_ROLES.map(r=>[r,r]),draft.viewerRoles,(v:string)=>patch({viewerRoles:toggle(draft.viewerRoles,v)})],
   ] as [string,string[][],string[],(v:string)=>void][]).map(([label,options,selected,onToggle])=><fieldset key={label}><legend className="text-xs font-semibold">{label}</legend>
    <div className="flex flex-wrap gap-x-4 gap-y-1">{options.map(([value,text])=><label key={value} className="flex items-center gap-1 text-xs"><input type="checkbox" checked={selected.includes(value)} onChange={()=>onToggle(value)}/>{text}</label>)}</div></fieldset>)}
   <fieldset className="space-y-2"><legend className="text-xs font-semibold">Campos e textos, na ordem de apresentação</legend>
    {draft.parts.map((part,index)=><div key={index} className="flex items-center gap-1">
     {part.type==='field'?<span className="flex-1 rounded bg-slate-100 px-2 py-1.5 text-xs">{NOTE_FIELDS.find(f=>f.id===part.field)?.label}</span>
      :<input aria-label={'Texto personalizado '+(index+1)} className="flex-1 rounded border p-1.5 text-xs" maxLength={500} value={part.text} onChange={e=>patch({parts:draft.parts.map((p,i):NotePart=>i===index?{type:'text',text:e.target.value}:p)})}/>}
     <button type="button" aria-label="Subir" className={button} disabled={index===0} onClick={()=>move(index,-1)}>↑</button>
     <button type="button" aria-label="Descer" className={button} disabled={index===draft.parts.length-1} onClick={()=>move(index,1)}>↓</button>
     <button type="button" aria-label="Remover" className={button} onClick={()=>patch({parts:draft.parts.filter((_,i)=>i!==index)})}>×</button>
    </div>)}
    <div className="flex flex-wrap gap-2">
     <label className="text-xs">Adicionar campo <select className="rounded border p-1.5" value="" onChange={e=>{const field=NOTE_FIELDS.find(f=>f.id===e.target.value)?.id;if(field)patch({parts:[...draft.parts,{type:'field',field}]});}}><option value="">Selecione…</option>{NOTE_FIELDS.filter(f=>fieldAllowed(f.id,draft.source)&&!draft.parts.some(p=>p.type==='field'&&p.field===f.id)).map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
     <button type="button" className={button} onClick={()=>patch({parts:[...draft.parts,{type:'text',text:''}]})}>Adicionar texto</button>
    </div>
   </fieldset>
   <div className="flex gap-2"><button type="button" className={button} onClick={prepareSave}>Pré-visualizar alterações</button><button type="button" className={button} onClick={()=>open(null)}>Cancelar</button></div>
  </fieldset>}
  {pending&&<div className="space-y-2 rounded-lg border-2 border-indigo-400 p-3" aria-label="Pré-visualização da nota">
   <h3 className="text-sm font-bold">Pré-visualização · {pending.draft.name}</h3>
   {pending.action==='deactivate'&&<p className="text-xs">A nota abaixo deixará de ser exibida.</p>}
   {pending.action==='delete'&&<p className="text-xs">A nota abaixo será excluída. Os processos não são alterados.</p>}
   {preview?<div className="rounded p-3" style={{backgroundColor:preview.color,color:'#172033'}}>
    <p className="text-sm font-bold">{preview.title}</p><p className="text-xs">{preview.count} processo(s)</p>
    <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words text-[11px]">{preview.content}</pre>
   </div>:<p role="status" className="text-xs">Aguardando a confirmação dos processos e etapas.</p>}
   <div className="flex gap-2">
    {pending.action!=='preview'&&<button type="button" className="rounded bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50" disabled={!canSave||!preview} onClick={()=>void apply()}>{busy?'Salvando…':actionLabel[pending.action]}</button>}
    <button type="button" className={button} onClick={()=>setPending(null)}>Fechar</button>
   </div>
  </div>}
  {message&&<p role="status" className="text-sm">{message}</p>}
 </section>;
}
