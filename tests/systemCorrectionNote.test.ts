import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {PendingItem,ProcessTask,Stage} from '../src/types';
import {buildSystemCorrectionNote} from '../src/utils/systemCorrectionNote';
import {generateApprovalProcessesSummary} from '../src/utils/approvalProcessSummary';
import {correctionProcesses} from '../src/utils/correctionNavigation';

const now=new Date('2026-12-21T14:00:00Z');
const stages=[
 {id:'waiting',name:'Aguardando Correção',order:1},
 {id:'working',name:'Correção em Andamento',order:2},
 {id:'recheck',name:'Aguardando Reconferência',order:3},
 {id:'approval',name:'Aguardando Aprovação',order:4,isApprovalStage:true},
 {id:'final',name:'Finalizado',order:5,isFinal:true},
 {id:'canceled',name:'Cancelado',order:6,isCanceled:true},
] as Stage[];
const pending=(id:string,status:PendingItem['status'],description:string,notes?:string):PendingItem=>({id,status,description,notes,assignee:'Equipe',createdAt:now.toISOString(),deadline:''});
const task=(id:string,currentStageId:string,pendings:PendingItem[],extras:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:'PROC-'+id,clientId:'C-'+id,clientName:'Cliente sintético '+id,quadra:'01',lote:'02',loteamento:'Obra Teste',
 category:'Distrato Unilateral',currentStageId,priority:'normal',archiveMedium:'fisico',pendings,comments:[],approvals:[],history:[],documents:[],customFields:{},
 ...extras,
} as ProcessTask);
const first=task('A','waiting',[pending('p1','pendente','Corrigir identificação','Conferir quadra e lote'),pending('p2','concluida','Não exibir concluída'),pending('p3','cancelada','Não exibir dispensada')],{priorityOverride:'alta',customFields:{'Caminho da pasta':'PASTA TESTE'}});
const second=task('B','working',[pending('p4','em_andamento','Conferir extrato','Extrato incorreto')],{approvalForwardedAt:'2026-12-20T12:00:00Z',comments:[{id:'path',authorName:'Equipe',authorRole:'Teste',content:'Caminho do processo: PASTA COMENTARIO',createdAt:now.toISOString()}]});
const third=task('C','recheck',[]);
const tasks=[first,first,second,third,task('D','approval',[pending('x','pendente','Fora da correção')]),task('E','final',[]),task('F','canceled',[]),task('G','waiting',[],{isArchived:true})];
const before=JSON.stringify(tasks);
const note=buildSystemCorrectionNote(tasks,stages,now);
assert.equal(note.id,'system-process-correction');
assert.equal(note.systemGenerated,true);
assert.equal(note.count,new Set(correctionProcesses(tasks,stages).map(t=>t.id)).size);
assert.equal(note.count,3);
assert.equal(note.pendingCount,2);
assert.match(note.content,/^RESUMO DOS PROCESSOS EM CORREÇÃO\n\n🟠 PRIORIDADE ALTA - PROCESSO DE DISTRATO UNILATERAL/);
assert.match(note.content,/1\. ID: C-A/);
assert.match(note.content,/2\. ID: C-B/);
assert.match(note.content,/3\. ID: C-C/);
assert.equal((note.content.match(/^\d+\. ID:/gm)||[]).length,3);
assert.doesNotMatch(note.content,/CAMINHO:|PASTA TESTE|PASTA COMENTARIO/,'Omitir o caminho, inclusive quando ausente');
assert.match(note.content,/ETAPA ATUAL: AGUARDANDO CORREÇÃO/);
assert.match(note.content,/PENDÊNCIAS IDENTIFICADAS:\n• Corrigir identificação\n  Detalhe: Conferir quadra e lote/);
assert.match(note.content,/Conferir extrato \(Em andamento\)\n  Detalhe: Extrato incorreto/);
assert.match(note.content,/ETAPA ATUAL: AGUARDANDO RECONFERÊNCIA/);
assert.match(note.content,/Nenhuma pendência ativa registrada/);
assert.doesNotMatch(note.content,/Não exibir|Fora da correção|ID: C-[DEFG]/);
assert.equal(JSON.stringify(tasks),before,'A nota não modifica dados de origem');
const revised=buildSystemCorrectionNote([first,{...second,pendings:[pending('p4','concluida','Conferir extrato')]},third],stages,now);
assert.equal(revised.count,3);
assert.equal(revised.pendingCount,1);
assert.doesNotMatch(revised.content,/Extrato incorreto/);
const transitioned=buildSystemCorrectionNote([{...first,currentStageId:'approval'},second,third],stages,now);
assert.equal(transitioned.count,2);
assert.doesNotMatch(transitioned.content,/ID: C-A/);
assert.match(transitioned.content,/1\. ID: C-B/);
assert.equal(buildSystemCorrectionNote([],stages,now).count,0);
assert.match(buildSystemCorrectionNote([],stages,now).content,/Nenhum processo nesta situação/);
const approval=generateApprovalProcessesSummary([first],stages,now);
assert.doesNotMatch(approval,/PENDÊNCIAS IDENTIFICADAS|Corrigir identificação/,'Resumo de aprovação não ganha pendências');
const view=readFileSync('src/components/NotesView.tsx','utf8');
assert.match(view,/processDataReady\?\[\s*buildProcessStageNote\('conference',tasks,stages,workflowFilters\.conference\),\s*buildProcessStageNote\('correction',tasks,stages,workflowFilters\.correction\),\s*buildProcessStageNote\('ready',tasks,stages,workflowFilters\.ready\),\s*buildProcessStageNote\('pendings',tasks,stages,pendingDistratoFilter\),\s*\]:\[\]/);
console.log('Nota de correção: etapas ativas, prioridade, numeração, pendências, detalhes, exclusões e atualização somente leitura OK.');
