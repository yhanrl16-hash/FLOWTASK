import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {INITIAL_STAGES} from '../src/data/mockData';
import {buildSystemApprovalNotes} from '../src/utils/systemApprovalNotes';
import {generateApprovalProcessesSummary} from '../src/utils/approvalProcessSummary';
import {SystemApprovalNoteCard,buildUserNotesPrintHtml} from '../src/components/NotesView';
import type {ProcessTask,Stage} from '../src/types';

const process=(id:string,currentStageId:string,name:string,extras:Partial<ProcessTask>={})=>({
 id,processNumber:'PROC-'+id,category:'Distrato Unilateral',priority:'normal',
 clientId:id,clientName:name,quadra:'12',lote:'03',
 loteamento:'Jardim dos Ipês',currentStageId,customFields:{},
 ...extras,
}) as ProcessTask;

const tasks=[
 process('1','stage-5','Ana Aprovacao',{customFields:{'CAMINHO DO PROCESSO':'PASTA SINTÉTICA','USR. CADASTRO':'Cadastro sintético'}}),
 process('2','stage-6','Bruno Aprovacao'),
 process('3','stage-2','Carla Conferencia'),
 process('4','stage-2','Daniel Conferencia'),
 process('5','stage-1','Espera Conferencia'),
 process('6','stage-8','Pagamento'),
 process('7','stage-2','Arquivado',{isArchived:true}),
];
const notes=buildSystemApprovalNotes(tasks,INITIAL_STAGES);
assert.equal(notes.length,1,'Gerador exclusivo da aprovação conserva a mesma nota');
const [ready]=notes;
assert.equal(ready.id,'system-approvals-ready');
assert.equal(ready.count,2);
assert.ok(notes.every(item=>item.systemGenerated===true));
assert.ok(ready.content.startsWith('RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO\n\n'));
assert.equal(ready.content.replace(/\n\nCAMINHO: [^\n]*/g,''),generateApprovalProcessesSummary(tasks.slice(0,2),[],new Date(),{includeForwardingPending:false,excludeRecorded:true,includePriorityEmoji:true}),
 'Nota de aprovação usa a fonte e numeração oficiais, sem pendência na nota');
assert.ok(!ready.content.includes('PENDÊNCIA: INFORMAR DATA E HORA'),'Não exibir pendência de encaminhamento nas notas');
assert.match(ready.content,/1\. ID:/);
assert.match(ready.content,/\n\n\.{72}\n\n2\. ID:/);
assert.ok(!ready.content.includes('PAGAMENTO'));
assert.ok(!ready.content.includes('CARLA CONFERENCIA'));
assert.ok(!ready.content.includes('R$'),'Não inventar valores financeiros');
assert.match(ready.content,/CAMINHO: PASTA SINTÉTICA/,'Nota exibe somente o caminho cadastrado');
assert.match(ready.content,/CAMINHO: NÃO CADASTRADO/,'Ausência informada sem inventar caminho');
assert.doesNotMatch(ready.content,/USUÁRIO DE CADASTRO:|Cadastro sintético/);
assert.doesNotMatch(generateApprovalProcessesSummary(tasks.slice(0,2),INITIAL_STAGES),/CAMINHO:/,'Resumo oficial de encaminhamento permanece sem caminho');

// Gravação confirmada de data e hora remove imediatamente os processos das
// notas automáticas (inclusive da cópia/impressão), sem mudar a etapa.
const dated='2026-11-19T15:30:00.000Z';
const afterForwarding=buildSystemApprovalNotes(tasks.map(task=>
 task.id==='1'?{...task,approvalForwardedAt:dated}:task
),INITIAL_STAGES);
assert.equal(afterForwarding[0].count,1,'Processo encaminhado não é contado na nota de aprovação');
assert.ok(!afterForwarding[0].content.includes('ANA APROVACAO'),'Processo encaminhado desaparece da nota pronta');
assert.ok(afterForwarding[0].content.includes('BRUNO APROVACAO'),'Outro processo permanece na nota');
assert.match(afterForwarding[0].content,/1\. ID:/,'Numeração se ajusta após remoção');
const allSent=buildSystemApprovalNotes(tasks.map(task=>
 ['1','2'].includes(task.id)?{...task,approvalForwardedAt:dated}:task
),INITIAL_STAGES);
assert.equal(allSent[0].count,0);
assert.match(allSent[0].content,/Nenhum processo nesta situação/);
const updatedConference=buildSystemApprovalNotes(tasks.map(task=>
 task.id==='3'?{...task,approvalForwardedAt:dated}:task
),INITIAL_STAGES);
assert.equal(updatedConference.length,1);
assert.equal(updatedConference[0].count,2);
assert.equal(buildSystemApprovalNotes(tasks,INITIAL_STAGES)[0].count,2,
 'Data removida/restaurada permite exibir novamente quando o registro estiver ausente');

// A UI é um resumo vivo; mudanças de etapa trocam os processos de nota.
const transitioned=tasks.map(item=>item.id==='3'?{...item,currentStageId:'stage-5'}:item);
const changed=buildSystemApprovalNotes(transitioned,INITIAL_STAGES);
assert.equal(changed[0].count,3);
assert.match(changed[0].content,/3\. ID:/);
assert.equal(buildSystemApprovalNotes([],INITIAL_STAGES)[0].count,0);
assert.match(buildSystemApprovalNotes([],INITIAL_STAGES)[0].content,/Nenhum processo nesta situação/);

// Classificação por catálogo real, não por IDs fixos nem por prazos fictícios.
const custom:Stage[]=[...INITIAL_STAGES,{
 id:'aprov-custom',name:'Conferência de Aprovação',order:20,
 color:'#000000',badgeBg:'',badgeText:'',sidebarGroup:'approvals',
} as Stage];
const withCustom=[process('30','aprov-custom','Outra Etapa')];
assert.equal(buildSystemApprovalNotes(withCustom,custom)[0].count,1,
 'O grupo de aprovação usa a classificação de navegação configurada');

// Apenas a nota de processos prontos recebe emojis nos títulos agrupados.
const levels=['urgente','alta','normal','baixa'] as const;
const prioritized=levels.map((priorityOverride,i)=>process('emoji-'+i,'stage-5','Cliente '+i,{priorityOverride}));
const emojiNotes=buildSystemApprovalNotes([...prioritized,...prioritized.map(t=>({...t,id:'conf-'+t.id,currentStageId:'stage-2'}))],INITIAL_STAGES);
assert.deepEqual(emojiNotes[0].content.split('\n').filter(s=>s.includes('PRIORIDADE ')),
 ['🔴 PRIORIDADE URGENTE - PROCESSO DE DISTRATO UNILATERAL','🟠 PRIORIDADE ALTA - PROCESSO DE DISTRATO UNILATERAL','🔵 PRIORIDADE NORMAL - PROCESSO DE DISTRATO UNILATERAL','🟢 PRIORIDADE BAIXA - PROCESSO DE DISTRATO UNILATERAL']);
assert.equal(emojiNotes.length,1);
assert.equal((emojiNotes[0].content.match(/^\d+\. ID:/gm)||[]).length,4);
const locked=renderToStaticMarkup(<SystemApprovalNoteCard note={ready}/>);
assert.match(locked,/Nota automática bloqueada: Processos prontos para aprovação/);
assert.match(locked,/bloqueada para edição/);
assert.match(locked,/aria-label="Imprimir nota automática/);
assert.match(locked,/1\. ID:/);
assert.match(locked,/CAMINHO: PASTA SINTÉTICA/);
assert.doesNotMatch(locked,/USUÁRIO DE CADASTRO:/);
assert.ok(locked.includes('<details class="ft-system-note-details'),'Resumo acessível ao expandir');
assert.ok(!locked.includes(' open=""')&&!locked.includes(' open>'),
 'Resumos automáticos começam recolhidos e não tomam altura excessiva');
assert.doesNotMatch(locked,/<textarea\b|<input\b|contenteditable|aria-label="Excluir|aria-label="Cor /i,
 'Os resumos do sistema nunca recebem controles de alteração');
assert.doesNotMatch(locked,/Remover prioridade|Nova nota|Excluir nota/);

const allPrint=buildUserNotesPrintHtml([...notes,{
 id:'manual',title:'Nota manual',content:'Texto livre',
 color:'#fde68a',updatedAt:'2026-11-17T18:00:00Z',
}],true);
assert.equal((allPrint.match(/<article\b/g)||[]).length,2,
 'Imprimir todas inclui a nota do sistema e as notas manuais');
assert.ok(allPrint.includes('Gerada automaticamente pelo FLOWTASK'));
assert.ok(allPrint.includes('Notas do FLOWTASK (2)'));
assert.match(allPrint,/CAMINHO: PASTA SINTÉTICA/);
assert.doesNotMatch(allPrint,/USUÁRIO DE CADASTRO:/);

const view=readFileSync('src/components/NotesView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.match(view,/processDataReady\?\[\s*buildProcessStageNote\('conference',tasks,stages,workflowFilters\.conference\),\s*buildProcessStageNote\('correction',tasks,stages,workflowFilters\.correction\),\s*buildProcessStageNote\('ready',tasks,stages,workflowFilters\.ready\),\s*buildProcessStageNote\('pendings',tasks,stages,pendingDistratoFilter\),\s*\]:\[\]/,
 'Sem confirmação da fonte, não exibir resumos potencialmente obsoletos');
assert.ok(view.includes('onOpenSystemNote?.(note.kind)'),'Central mantém atalhos de correção/aprovação');
assert.match(view,/linkedSystem=shownSystem\.filter\([^\n]*note.kind!=='pendings'/);
assert.match(view,/shownSystem\.map\(note=>\{/,'Central renderiza os cartões reais da seleção');
assert.match(view,/<SystemPendingCentralNote note=\{note\} filter=\{pendingDistratoFilter\}/,'Pendências gerais são um cartão real apenas na Central');
assert.doesNotMatch(app,/metricsNote=\{renderProcessNote\('pendings'\)\}/);
assert.match(view,/<SystemCentralNote note=\{note\} filter=\{workflowFilters\[note.kind\]\}/,'Cartões de conferência, correção e aprovação também ficam na Central');
assert.match(app,/metricsNote=\{renderProcessNote\('conference'\)\}/);
assert.match(app,/<ProcessNotesSplit note=\{renderProcessNote\('correction'\)\}>/);
assert.match(app,/metricsNote=\{approvalTab==='pending'\?renderProcessNote\('ready'\):undefined\}/);
assert.ok(view.includes('layout===\'grid\'?<NoteTile'),'Notas manuais continuam no mosaico');
assert.ok(view.includes('observer.observe(card)'),'ResizeObserver reposiciona cartões após expandir');
const placement=readFileSync('src/components/ProcessNotesLayout.tsx','utf8');
assert.match(placement,/<SystemApprovalNoteCard note=\{note\}\/>/,'Cartão automático reutilizado na aba correspondente');
assert.match(placement,/if\(!ready\)return null/,'Não construir nota com dados não confirmados');
assert.doesNotMatch(view,/grid grid-cols-1 items-start gap-3 lg:grid-cols-2/,
 'Não criar uma linha separada com altura fixa pela maior das notas automáticas');
assert.match(view,/visiblePrintNotes:readonly \(UserNote\|SystemNote\)\[\]/);
assert.match(view,/onClick=\{\(\)=>printUserNotes\(visiblePrintNotes,true\)\}/);
assert.match(app,/processDataReady=\{sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0\}/,
 'Evitar exibir informações não confirmadas no Firestore');
const helper=readFileSync('src/utils/systemApprovalNotes.ts','utf8');
assert.doesNotMatch(helper,/setDoc|updateDoc|deleteDoc|patchUserNote|createUserNote|moveUserNote/,
 'Uma nota automática não pode ser persistida como se fosse editável');
assert.match(view,/Somente leitura · geradas pelos processos/);
console.log('Notas automáticas: numeração, fontes de etapas, atualização e bloqueio absoluto de edição OK.');
