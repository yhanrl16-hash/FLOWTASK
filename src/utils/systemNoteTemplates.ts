import type {ProcessCategory,ProcessTask,Stage} from '../types';
import {buildSystemApprovalNotes} from './systemApprovalNotes';
import {buildSystemCorrectionNote} from './systemCorrectionNote';
import {buildSystemPendingNote} from './systemPendingNote';
import {buildSystemForwardedNote} from './systemForwardedNote';
import {getApprovalNavigationBuckets} from './approvalNavigation';
import {hasApprovalForwardingDateTime} from './approvalForwardingPending';
import {correctionProcesses} from './correctionNavigation';
import {visibleProcessPendings} from './visibleProcessPendings';
import {registeredProcessFolder} from './approvalProcessSummary';
import {processRegistrationUser} from './processRegistrationUser';
import {resolveProcessPriority} from './processPriority';

/** Modelos das notas automáticas. As notas continuam virtuais e somente leitura: nada aqui altera processos. */
export const NOTE_SOURCES=[
 {id:'ready',label:'Pendentes de envio para aprovação'},
 {id:'forwarded',label:'Encaminhados para aprovação'},
 {id:'correction',label:'Processos para correção'},
 {id:'pendings',label:'Processos com pendências'},
 {id:'all',label:'Todos os processos ativos'},
] as const;
export type NoteSource=typeof NOTE_SOURCES[number]['id'];
export const NOTE_LOCATIONS=[
 {id:'central',label:'Central de Notas'},
 {id:'approvals-pending',label:'Aprovações · pendentes de envio'},
 {id:'approvals-sent',label:'Aprovações · encaminhados'},
 {id:'correction',label:'Aba Correção'},
 {id:'all_tasks',label:'Todos os Processos'},
] as const;
export type NoteLocation=typeof NOTE_LOCATIONS[number]['id'];
export const NOTE_CONDITIONS=[
 {id:'none',label:'Sem condição adicional'},
 {id:'withPendings',label:'Somente com pendências ativas'},
 {id:'withoutPendings',label:'Somente sem pendências ativas'},
 {id:'highPriority',label:'Somente prioridade alta ou urgente'},
 {id:'missingFolder',label:'Somente sem caminho cadastrado'},
] as const;
export type NoteCondition=typeof NOTE_CONDITIONS[number]['id'];
export const NOTE_GROUPS=[{id:'none',label:'Sem agrupamento'},{id:'priority',label:'Prioridade'},{id:'category',label:'Tipo de processo'},{id:'stage',label:'Etapa'}] as const;
export type NoteGroup=typeof NOTE_GROUPS[number]['id'];
export const NOTE_CATEGORIES:readonly ProcessCategory[]=['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'];
export const NOTE_ROLES=['Administrador','Gestor','Responsável','Aprovador','Visualização'] as const;
export const NOTE_FIELDS=[
 {id:'clientId',label:'ID'},{id:'clientName',label:'Cliente'},{id:'processNumber',label:'Processo'},
 {id:'category',label:'Tipo de processo'},{id:'priority',label:'Prioridade'},{id:'stage',label:'Etapa'},
 {id:'quadra',label:'Quadra'},{id:'lote',label:'Lote'},{id:'loteamento',label:'Loteamento'},
 {id:'spe',label:'Empresa/SPE'},{id:'assignee',label:'Responsável'},{id:'openedAt',label:'Abertura'},
 {id:'forwardedAt',label:'Encaminhado em'},{id:'folderPath',label:'Caminho do processo'},
 {id:'registrationUser',label:'Usuário de cadastro'},{id:'pendings',label:'Pendências'},
] as const;
export type NoteFieldId=typeof NOTE_FIELDS[number]['id'];
export type NotePart={type:'field';field:NoteFieldId}|{type:'text';text:string};
export type SystemNoteTemplate={
 id:string;
 /** Somente nos modelos originais. */
 builtIn?:Exclude<NoteSource,'all'>;
 /** false: o modelo original usa o gerador oficial, sem reinterpretação. */
 customized:boolean;
 name:string;title:string;description:string;source:NoteSource;
 stageIds:string[];categories:ProcessCategory[];condition:NoteCondition;
 parts:NotePart[];numbering:boolean;groupBy:NoteGroup;locations:NoteLocation[];
 color:string;viewerRoles:string[];active:boolean;
};

/** O usuário de cadastro é exclusivo das notas de correção; o caminho não aparece em encaminhados nem em correção. */
export function fieldAllowed(field:NoteFieldId,source:NoteSource):boolean{
 if(field==='registrationUser')return source==='correction';
 if(field==='folderPath')return source!=='forwarded'&&source!=='correction';
 return true;
}

const fields=(...ids:NoteFieldId[]):NotePart[]=>ids.map(field=>({type:'field',field}));
const base={customized:false,stageIds:[],categories:[],condition:'none' as const,numbering:true,groupBy:'priority' as const,viewerRoles:[],active:true};
export const BUILT_IN_NOTE_TEMPLATES:readonly SystemNoteTemplate[]=[
 {...base,id:'builtin-ready',builtIn:'ready',source:'ready',name:'Prontos para aprovação',title:'Processos prontos para aprovação',description:'Processos ainda sem data e hora de encaminhamento.',parts:fields('clientId','clientName','quadra','lote','loteamento','folderPath'),locations:['central','approvals-pending'],color:'#a7f3d0'},
 {...base,id:'builtin-forwarded',builtIn:'forwarded',source:'forwarded',name:'Encaminhados para aprovação',title:'Processos encaminhados para aprovação',description:'Processos com encaminhamento registrado e aguardando decisão.',parts:fields('clientId','clientName','quadra','lote','loteamento'),locations:['central','approvals-sent'],color:'#bfdbfe'},
 {...base,id:'builtin-correction',builtIn:'correction',source:'correction',name:'Processos em correção',title:'Processos em correção',description:'Processos em etapas de correção, com os motivos.',parts:fields('clientId','clientName','quadra','lote','loteamento','registrationUser','stage','pendings'),locations:['central','correction'],color:'#fed7aa'},
 {...base,id:'builtin-pendings',builtIn:'pendings',source:'pendings',name:'Pendências de processos',title:'Pendências de processos',description:'Pendências operacionais e campos vazios da exportação.',groupBy:'none',parts:fields('processNumber','clientId','stage','pendings'),locations:['central'],color:'#fef3c7'},
];

const strings=(value:unknown,max=200):string[]=>Array.isArray(value)?value.filter((v):v is string=>typeof v==='string').slice(0,max):[];
const text=(value:unknown,max:number)=>typeof value==='string'?value.slice(0,max):'';
const oneOf=<T extends string>(value:unknown,options:readonly {id:T}[],fallback:T):T=>options.some(o=>o.id===value)?value as T:fallback;

export function normalizeNoteTemplate(value:unknown):SystemNoteTemplate|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>,id=text(v.id,80),original=BUILT_IN_NOTE_TEMPLATES.find(t=>t.id===id);
 if(!id)return null;
 const source=original?original.source:oneOf(v.source,NOTE_SOURCES,'all');
 const parts=(Array.isArray(v.parts)?v.parts:[]).slice(0,40).flatMap((part):NotePart[]=>{
  const p=part as Record<string,unknown>;
  if(p?.type==='text')return [{type:'text',text:text(p.text,500)}];
  const field=NOTE_FIELDS.find(f=>f.id===p?.field)?.id;
  return field&&fieldAllowed(field,source)?[{type:'field',field}]:[];
 });
 return {id,builtIn:original?.builtIn,source,customized:v.customized===true,
  name:text(v.name,80)||original?.name||'Nota sem nome',title:text(v.title,120)||original?.title||'Nota sem título',description:text(v.description,300),
  stageIds:strings(v.stageIds),categories:strings(v.categories).filter((c):c is ProcessCategory=>NOTE_CATEGORIES.includes(c as ProcessCategory)),
  condition:oneOf(v.condition,NOTE_CONDITIONS,'none'),parts,numbering:v.numbering!==false,groupBy:oneOf(v.groupBy,NOTE_GROUPS,'none'),
  locations:strings(v.locations).filter((l):l is NoteLocation=>NOTE_LOCATIONS.some(o=>o.id===l)),
  color:/^#[0-9a-f]{6}$/i.test(text(v.color,7))?text(v.color,7):'#fef3c7',viewerRoles:strings(v.viewerRoles,10),active:v.active!==false};
}

/** Originais primeiro (com a alteração salva, se houver), depois as notas criadas. */
export function mergeNoteTemplates(stored:unknown):SystemNoteTemplate[]{
 const saved=new Map((Array.isArray(stored)?stored:[]).map(normalizeNoteTemplate).filter((t):t is SystemNoteTemplate=>Boolean(t)).map(t=>[t.id,t] as const));
 return [...BUILT_IN_NOTE_TEMPLATES.map(original=>saved.get(original.id)??original),...[...saved.values()].filter(t=>!t.builtIn)];
}
/** Grava apenas o que difere dos originais. */
export function storedNoteTemplates(templates:readonly SystemNoteTemplate[]):SystemNoteTemplate[]{
 return templates.filter(t=>!t.builtIn||t.customized||!t.active).map(({builtIn,...rest})=>builtIn?{...rest,builtIn}:rest);
}
export const canViewNote=(template:SystemNoteTemplate,role:string|undefined)=>!template.viewerRoles.length||role==='Administrador'||Boolean(role&&template.viewerRoles.includes(role));
export const notesForLocation=(templates:readonly SystemNoteTemplate[],location:NoteLocation,role:string|undefined)=>templates.filter(t=>t.active&&t.locations.includes(location)&&canViewNote(t,role));

export type TemplateNote={
 readonly id:string;readonly kind:'ready'|'forwarded'|'correction'|'pendings'|'custom';readonly systemGenerated:true;
 readonly title:string;readonly content:string;readonly color:string;readonly count:number;readonly updatedAt:'';
};

const population=(source:NoteSource,tasks:readonly ProcessTask[],stages:Stage[],now:Date):ProcessTask[]=>{
 const unique=[...new Map(tasks.filter(t=>t.id&&!t.isArchived).map(t=>[t.id,t] as const)).values()];
 if(source==='ready')return getApprovalNavigationBuckets(unique,stages,now).pending.filter(t=>!hasApprovalForwardingDateTime(t)&&!/\bem confer[eê]ncia\b/i.test(stages.find(s=>s.id===t.currentStageId)?.name||''));
 if(source==='forwarded')return getApprovalNavigationBuckets(unique,stages,now).sent;
 if(source==='correction')return correctionProcesses(unique,stages);
 if(source==='pendings')return unique.filter(t=>visibleProcessPendings(t,stages,now.toISOString()).length);
 return unique;
};

const PRIORITY_ORDER=['urgente','alta','normal','baixa'];
const date=(value:string|undefined)=>Number.isFinite(Date.parse(value||''))?new Date(value!).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'';

function fieldValue(field:NoteFieldId,task:ProcessTask,stages:Stage[],now:Date):string{
 switch(field){
  case 'priority':return resolveProcessPriority(task,stages,now).level.toLocaleUpperCase('pt-BR');
  case 'stage':return stages.find(s=>s.id===task.currentStageId)?.name||'';
  case 'spe':return task.companySpe||'';
  case 'loteamento':return task.loteamento||task.enterprise||'';
  case 'assignee':return task.currentAssignee||'';
  case 'openedAt':return date(task.openedAt);
  case 'forwardedAt':return date(task.approvalForwardedAt);
  case 'folderPath':{
   const comment=(task.comments||[]).find(c=>c.content.startsWith('Caminho do processo: '));
   return comment?.content.slice('Caminho do processo: '.length)||registeredProcessFolder(task)||'Não cadastrado';
  }
  case 'registrationUser':return processRegistrationUser(task)||'Não informado';
  case 'pendings':{
   const items=visibleProcessPendings(task,stages,now.toISOString());
   return items.length?items.map(p=>'\n   • '+(p.description?.trim()||'Pendência sem descrição')+(p.notes?.trim()?' — '+p.notes.trim():'')).join(''):'Nenhuma pendência ativa';
  }
  default:return String(task[field]??'');
 }
}

/** Aplica um modelo personalizado aos processos confirmados. Somente leitura. */
export function renderTemplateNote(template:SystemNoteTemplate,tasks:readonly ProcessTask[],stages:readonly Stage[],now=new Date()):TemplateNote{
 const catalog=[...stages];
 const rows=population(template.source,tasks,catalog,now).filter(task=>{
  if(template.stageIds.length&&!template.stageIds.includes(task.currentStageId))return false;
  if(template.categories.length&&!template.categories.includes(task.category))return false;
  if(template.condition==='withPendings')return visibleProcessPendings(task,catalog,now.toISOString()).length>0;
  if(template.condition==='withoutPendings')return visibleProcessPendings(task,catalog,now.toISOString()).length===0;
  if(template.condition==='highPriority')return ['alta','urgente'].includes(resolveProcessPriority(task,catalog,now).level);
  if(template.condition==='missingFolder')return !(task.comments||[]).some(c=>c.content.startsWith('Caminho do processo: '))&&!registeredProcessFolder(task);
  return true;
 });
 const groupOf=(task:ProcessTask)=>template.groupBy==='priority'?fieldValue('priority',task,catalog,now):template.groupBy==='category'?task.category:template.groupBy==='stage'?fieldValue('stage',task,catalog,now)||'Etapa não identificada':'';
 const groups=new Map<string,ProcessTask[]>();
 for(const task of rows){const key=groupOf(task);groups.set(key,[...(groups.get(key)||[]),task]);}
 const ordered=[...groups];
 if(template.groupBy==='priority')ordered.sort((a,b)=>PRIORITY_ORDER.indexOf(a[0].toLowerCase())-PRIORITY_ORDER.indexOf(b[0].toLowerCase()));
 let number=0;
 const separator='.'.repeat(72);
 const content=ordered.map(([group,items])=>(group?group.toLocaleUpperCase('pt-BR')+'\n\n':'')+items.map(task=>{
  const lines=template.parts.flatMap(part=>{
   if(part.type==='text')return part.text?[part.text]:[];
   if(!fieldAllowed(part.field,template.source))return [];
   const value=fieldValue(part.field,task,catalog,now);
   return value?[NOTE_FIELDS.find(f=>f.id===part.field)!.label+': '+value]:[];
  });
  number++;
  return (template.numbering?number+'. ':'')+lines.join('\n'+(template.numbering?'   ':''));
 }).join('\n\n'+separator+'\n\n')).join('\n\n'+separator+'\n\n');
 return {id:'template:'+template.id,kind:'custom',systemGenerated:true,title:template.title,color:template.color,count:rows.length,updatedAt:'',content:content||'Nenhum processo nesta situação.'};
}

/** Modelo original intacto usa o gerador oficial; alterado ou novo usa o modelo. */
export function buildNoteFromTemplate(template:SystemNoteTemplate,tasks:readonly ProcessTask[],stages:readonly Stage[],now=new Date()){
 if(template.builtIn&&!template.customized){
  if(template.builtIn==='ready')return buildSystemApprovalNotes(tasks,stages)[0];
  if(template.builtIn==='forwarded')return buildSystemForwardedNote(tasks,stages,now);
  if(template.builtIn==='correction')return buildSystemCorrectionNote(tasks,stages,now);
  return buildSystemPendingNote(tasks,stages,now);
 }
 return renderTemplateNote(template,tasks,stages,now);
}
