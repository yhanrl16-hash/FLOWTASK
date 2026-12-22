/** Modelo puro do futuro gerenciador. Nenhuma gravação, renderizador, permissão
 * do servidor ou substituição das notas em produção é ativada por este módulo.
 * A população padrão (purpose) continua pertencendo aos geradores canônicos. */
export const SYSTEM_NOTE_FIELDS=['taskId','processNumber','clientId','clientName','quadra','lote','loteamento','category','priority','stage','folderPath','registrationUser','pendingReasons','approvalForwardedAt','approvedAt'] as const;
export type SystemNoteField=typeof SYSTEM_NOTE_FIELDS[number];
export const NOTE_PURPOSES=['ready','sent','correction','pendings','custom'] as const;
export type NotePurpose=typeof NOTE_PURPOSES[number];
export const NOTE_LOCATIONS=['approvals-pending','approvals-sent','correction','notes-central','all-processes','dashboard'] as const;
export type NoteLocation=typeof NOTE_LOCATIONS[number];
export const NOTE_ROLES=['Administrador','Gestor','Responsável','Aprovador','Visualização'] as const;
export const NOTE_PROCESS_TYPES=['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const;
export type NoteBlock={kind:'field';field:SystemNoteField;label:string}|{kind:'text';text:string};
export type NoteCondition={field:'category'|'stage'|'priority'|'approvalForwardedAt'|'approvedAt'|'pendingReasons';operator:'equals'|'not-equals'|'present'|'absent';value:string};
export type SystemNoteDefinition={
 id:string;templateId?:string;name:string;title:string;description:string;purpose:NotePurpose;
 stageIds:string[];substageIds:string[];processTypes:string[];conditions:NoteCondition[];
 blocks:NoteBlock[];sortBy:'source'|'priority'|'processNumber'|'stage';numbered:boolean;groupBy:'none'|'priority-category'|'stage'|'category';
 location:NoteLocation;color:string;collapsed:boolean;viewRoles:(typeof NOTE_ROLES[number])[];active:boolean;
};
const field=(name:SystemNoteField,label=''):NoteBlock=>({kind:'field',field:name,label});
const identity=[field('clientId','ID'),field('clientName'),field('quadra','QD'),field('lote','LT'),field('loteamento')];
const make=(id:string,purpose:NotePurpose,title:string,description:string,location:NoteLocation,color:string,blocks:NoteBlock[]):SystemNoteDefinition=>({
 id,name:title,title,description,purpose,stageIds:[],substageIds:[],processTypes:[],conditions:[],blocks,
 sortBy:'priority',numbered:true,groupBy:'priority-category',location,color,collapsed:true,viewRoles:[...NOTE_ROLES],active:true
});
/** Fresh copies: changing a draft cannot modify the original defaults. The
 * existing system IDs and canonical selection are retained. */
export function originalSystemNoteDefinitions():SystemNoteDefinition[]{
 return [
  make('system-approvals-ready','ready','Processos prontos para aprovação','RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO','approvals-pending','#a7f3d0',[...identity.map(b=>({...b})),field('folderPath','CAMINHO')]),
  make('system-approvals-sent','sent','Processos encaminhados para aprovação','RESUMO DOS PROCESSOS ENCAMINHADOS PARA APROVAÇÃO','approvals-sent','#a7f3d0',identity.map(b=>({...b}))),
  make('system-process-correction','correction','Processos em correção','RESUMO DOS PROCESSOS EM CORREÇÃO','correction','#fed7aa',[...identity.map(b=>({...b})),field('registrationUser','USUÁRIO DE CADASTRO'),field('stage','ETAPA ATUAL'),field('pendingReasons','PENDÊNCIAS IDENTIFICADAS')]),
  {...make('system-process-pendings','pendings','Pendências de processos','Pendências operacionais e da exportação','notes-central','#fef3c7',[field('taskId','ID da tarefa'),field('processNumber','Processo'),field('clientId','ID do cliente'),field('stage','Etapa'),field('pendingReasons')]),sortBy:'source',groupBy:'none'},
 ];
}
const allowed=(value:unknown,values:readonly string[])=>typeof value==='string'&&values.includes(value);
const text=(value:unknown,max:number,required=false)=>typeof value==='string'&&value.length<=max&&(!required||value.trim().length>0);
const list=(value:unknown,max:number,allowedValues?:readonly string[]):value is string[]=>Array.isArray(value)&&value.length<=max&&value.every(x=>text(x,120,true)&&(!allowedValues||allowed(x,allowedValues)))&&new Set(value).size===value.length;
const record=(value:unknown):value is Record<string,unknown>=>Boolean(value&&typeof value==='object'&&!Array.isArray(value));
const predicateFields=['category','stage','priority','approvalForwardedAt','approvedAt','pendingReasons'];
export function validateSystemNoteDefinition(value:unknown):string[]{
 if(!record(value))return ['Configuração inválida.'];
 const errors:string[]=[];
 const require=(ok:boolean,label:string)=>{if(!ok)errors.push(label);};
 require(typeof value.id==='string'&&/^[a-z0-9][a-z0-9:-]{0,119}$/.test(value.id),'ID inválido.');
 require(value.templateId===undefined||originalSystemNoteDefinitions().some(n=>n.id===value.templateId),'Modelo original desconhecido.');
 require(text(value.name,120,true)&&text(value.title,200,true)&&text(value.description,2000),'Nome, título ou descrição inválidos.');
 require(allowed(value.purpose,NOTE_PURPOSES),'Finalidade inválida.');
 const original=originalSystemNoteDefinitions().find(n=>n.id===value.id);
 if(original)require(original.purpose===value.purpose,'A finalidade da nota original não pode ser substituída.');
 require(list(value.stageIds,100)&&list(value.substageIds,100)&&list(value.processTypes,3,NOTE_PROCESS_TYPES),'Filtros de etapa, subetapa ou tipo inválidos.');
 require(allowed(value.sortBy,['source','priority','processNumber','stage'])&&allowed(value.groupBy,['none','priority-category','stage','category']),'Ordenação ou agrupamento inválido.');
 require(allowed(value.location,NOTE_LOCATIONS)&&typeof value.color==='string'&&/^#[0-9a-f]{6}$/i.test(value.color),'Localização ou cor inválida.');
 require(typeof value.active==='boolean'&&typeof value.numbered==='boolean'&&typeof value.collapsed==='boolean','Opções booleanas inválidas.');
 require(list(value.viewRoles,NOTE_ROLES.length,NOTE_ROLES)&&(value.viewRoles as string[]).length>0,'Selecione funções de visualização válidas.');
 if(!Array.isArray(value.blocks)||!value.blocks.length||value.blocks.length>40)errors.push('A nota exige de 1 a 40 blocos.');
 else for(const b of value.blocks){
  if(!record(b)){errors.push('Bloco inválido.');continue;}
  if(b.kind==='text'){require(text(b.text,2000,true),'Texto personalizado inválido.');continue;}
  if(b.kind!=='field'||!allowed(b.field,SYSTEM_NOTE_FIELDS)||!text(b.label,120)){errors.push('Campo dinâmico inválido.');continue;}
  if(b.field==='registrationUser')require(value.purpose==='correction','Usuário de cadastro somente em notas de correção.');
  if(b.field==='folderPath')require(value.purpose==='ready'||value.purpose==='custom','Caminho não permitido nesta finalidade.');
 }
 if(!Array.isArray(value.conditions)||value.conditions.length>20)errors.push('Condições inválidas.');
 else for(const c of value.conditions){
  if(!record(c)||!allowed(c.field,predicateFields)||!allowed(c.operator,['equals','not-equals','present','absent'])||!text(c.value,120,c.operator==='equals'||c.operator==='not-equals'))errors.push('Condição inválida.');
 }
 return errors;
}
/** Duplicação e restauração retornam rascunhos; não ativam nem salvam nada. */
export function duplicateSystemNoteDefinition(source:SystemNoteDefinition,id:string,existingIds:readonly string[]):SystemNoteDefinition{
 if(existingIds.includes(id)||originalSystemNoteDefinitions().some(n=>n.id===id))throw Error('ID já utilizado.');
 const original=originalSystemNoteDefinitions().find(n=>n.id===source.id);
 const copy: SystemNoteDefinition={...structuredClone(source),id,name:source.name+' (cópia)',active:false,...(original?{templateId:original.id}:{})};
 const errors=validateSystemNoteDefinition(copy);if(errors.length)throw Error(errors.join(' '));return copy;
}
export function restoreSystemNoteDefinition(draft:SystemNoteDefinition):SystemNoteDefinition{
 const original=originalSystemNoteDefinitions().find(n=>n.id===(draft.templateId??draft.id));
 if(!original)throw Error('Esta nota não possui modelo original.');
 return draft.id===original.id?original:{...original,id:draft.id,templateId:original.id,active:false};
}

/** Criação inicia desativada e visível somente ao administrador. */
export function newSystemNoteDefinition(id:string,name:string,existingIds:readonly string[]):SystemNoteDefinition{
 if(existingIds.includes(id)||originalSystemNoteDefinitions().some(n=>n.id===id))throw Error('ID já utilizado.');
 const draft: SystemNoteDefinition={...make(id,'custom',name,'','notes-central','#a7f3d0',[field('processNumber','Processo')]),active:false,viewRoles:['Administrador']};
 const errors=validateSystemNoteDefinition(draft);if(errors.length)throw Error(errors.join(' '));return draft;
}
