import {effectiveInspectionPendings} from '../utils/reviewPendings';
import {calculateProcessSLA} from '../utils/sla';
import React,{useLayoutEffect,useRef,useState} from 'react';
import {MessageSquare,Send,X} from 'lucide-react';
import type {ProcessTask,Stage} from '../types';
import {generateApprovalProcessesSummary} from '../utils/approvalProcessSummary';
import {getApprovalNavigationBuckets} from '../utils/approvalNavigation';
import {nextApprovalStage} from '../utils/processApprovalDecision';
import {parseAssistantTaskLookup,findAssistantTasks} from '../utils/assistantTaskLookup';
import {getUnifiedArchiveProcesses} from '../utils/processNavigationCounts';
import './processAssistant.css';
import {askAssistantGemini} from '../services/assistantGemini';

type BatchAction='approve'|'forward';
type TaskProgress={state:'running'|'done'|'error';message?:string};
export type AssistantBatchProgress=(id:string,progress:TaskProgress)=>void;
type BatchResult={number:string;ok:boolean;message:string};
type Props={
  userName:string;
  userId:string;
  tasks:ProcessTask[];
  stages:Stage[];
  ready:boolean;
  canApprove:boolean;
  canForward:boolean;
  onOpenTask:(task:ProcessTask)=>void;
  onBatch:(action:BatchAction,items:ProcessTask[],dateTime:string,onProgress?:AssistantBatchProgress)=>Promise<BatchResult[]>;
};

type DiagnosticCategory='not_understood'|'context_missing'|'no_results'|'invalid_input'|'unavailable'|'permission_denied'|'execution_failed'|'user_feedback';
type Diagnostic={id:string;at:string;category:DiagnosticCategory;question:string;answer:string;context:{action?:BatchAction;previewCount:number;ready:boolean};note?:string};
const logLimit=200;
function redactDiagnostic(value:string){
 return value.slice(0,2000).replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,'[CPF ocultado]').replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g,'[CNPJ ocultado]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[e-mail ocultado]').replace(/\b(?:bearer\s+|(?:token|senha|api[_ -]?key|secret)\s*[:=]\s*)\S+/gi,'[credencial ocultada]');
}
const diagnosticLabels:Record<DiagnosticCategory,string>={not_understood:'Não compreendida',context_missing:'Contexto insuficiente',no_results:'Sem resultados',invalid_input:'Entrada inválida',unavailable:'Base indisponível',permission_denied:'Permissão negada',execution_failed:'Falha de execução',user_feedback:'Resposta inadequada (usuário)'};
const help='Experimente: “Consultar processo PROC-2026-0159”, “Listar pendentes de envio”, “Resumo de aprovação”, “Encaminhar para aprovação PROC-2026-0159” ou “Estes processos foram aprovados: PROC-2026-0159, PROC-2026-0160”.';
const identify=(value:string)=>value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const isQuestion=(query:string)=>/\?$|^(?:quais|qual|como|por que|porque|quantos|quantas|posso|poderia|quando|quem|o que|existe|tem como|me diga|mostre|liste|verifique)\b/.test(query);
function parseConversationTime(query:string):string|undefined{
 const absolute=/\b(\d{2})\/(\d{2})\/(\d{4})\s+(?:as\s+)?(\d{1,2}):(\d{2})\b/.exec(query);
 const relative=/\b(hoje|ontem|anteontem)\s+(?:as\s+)?(\d{1,2})(?:h(?:(\d{2}))?|:(\d{2}))\b/.exec(query);
 let date:Date;
 if(absolute){const [,d,m,y,h,min]=absolute;date=new Date(+y,+m-1,+d,+h,+min);if(date.getFullYear()!==+y||date.getMonth()!==+m-1||date.getDate()!==+d||date.getHours()!==+h||date.getMinutes()!==+min)return;}
 else if(relative){const [,day,h,m1,m2]=relative;const min=+(m1||m2||0);if(+h>23||min>59)return;date=new Date();date.setDate(date.getDate()-(day==='ontem'?1:day==='anteontem'?2:0));date.setHours(+h,min,0,0);}
 else if(/\bagora\b/.test(query))date=new Date();else return;
 if(!Number.isFinite(date.getTime())||date.getTime()>Date.now())return;
 const pad=(n:number)=>String(n).padStart(2,'0');
 return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function ProcessAssistant({userName,userId,tasks,stages,ready,canApprove,canForward,onOpenTask,onBatch}:Props){
 const [open,setOpen]=useState(false);
 const logKey='flowtask.assistant.diagnostics.v1:'+userId;
 const [logs,setLogs]=useState<Diagnostic[]>(()=>{try{const data=JSON.parse(localStorage.getItem(logKey)||'[]');return Array.isArray(data)?data.filter(x=>x&&typeof x.id==='string'&&typeof x.question==='string'&&typeof x.answer==='string'&&typeof x.at==='string'&&x.category in diagnosticLabels).slice(-logLimit):[];}catch{return [];}});
 const [showLogs,setShowLogs]=useState(false);
 const [feedback,setFeedback]=useState('');
 const [logWarning,setLogWarning]=useState('');
 const [filter,setFilter]=useState<DiagnosticCategory|'all'>('all');
 const visibleLogs=logs.filter(log=>filter==='all'||log.category===filter);
 const [draft,setDraft]=useState('');
 const [question,setQuestion]=useState('');
 const firstName=userName.trim().split(/\s+/)[0]||'';
 const greeting=firstName?`Olá, ${firstName}! Como posso ajudar com seus processos?`:'Olá! Como posso ajudar com seus processos?';
 const [answer,setAnswer]=useState(greeting);
 const [history,setHistory]=useState<{question:string;answer:string}[]>([]);
 const [pendingAction,setPendingAction]=useState<BatchAction>();
 const [matches,setMatches]=useState<ProcessTask[]>([]);
 const [lastResults,setLastResults]=useState<ProcessTask[]>([]);
 const [batch,setBatch]=useState<{action:BatchAction;items:ProcessTask[]}>();
 const [time,setTime]=useState('');
 const [busy,setBusy]=useState(false);
 const [progress,setProgress]=useState<Record<string,TaskProgress>>({});
 const [batchFinished,setBatchFinished]=useState(false);
 const completed=Object.values(progress).filter(item=>item.state==='done'||item.state==='error').length;
 const transcript=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  if(transcript.current)transcript.current.scrollTop=transcript.current.scrollHeight;
 },[open,question,answer]);


 function recordDiagnostic(category:DiagnosticCategory,message:string,response:string,note?:string){
  const entry:Diagnostic={id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),at:new Date().toISOString(),category,question:redactDiagnostic(message),answer:redactDiagnostic(response),context:{action:batch?.action||pendingAction,previewCount:batch?.items.length||0,ready},...(note?{note:redactDiagnostic(note)}:{})};
  setLogs(previous=>[...previous,entry].slice(-logLimit));
 }
 React.useEffect(()=>{try{localStorage.setItem(logKey,JSON.stringify(logs));}catch{setLogWarning('Não foi possível salvar os logs neste navegador. Exporte antes de fechar.');}},[logKey,logs]);
 function exportDiagnostics(){
  const report={schemaVersion:1,generatedAt:new Date().toISOString(),scope:'local-user',categoryFilter:filter,total:visibleLogs.length,counts:Object.fromEntries(Object.keys(diagnosticLabels).map(category=>[category,visibleLogs.filter(log=>log.category===category).length])),instructions:'Reproduzir em ambiente de teste, verificar intenção e contexto, corrigir e adicionar teste de regressão. Revisar dados pessoais antes de compartilhar.',entries:visibleLogs};
  const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='flowtask-assistente-logs-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 // The model selects an intent only. References and real task data stay local.
 async function interpretWithAI(command:string){
  const clean=identify(command);
  const candidates=new Map<string,Set<string>>();
  for(const task of tasks){
   for(const value of [task.clientName,task.clientId,task.processNumber,task.id,task.taskName]){
    const key=identify(String(value||''));
    if(key.length<3)continue;
    if(!candidates.has(key))candidates.set(key,new Set());
    candidates.get(key)!.add(task.id);
   }
  }
  let masked=clean;
  const refs=new Map<string,string[]>();
  for(const [key,ids] of [...candidates].sort((a,b)=>b[0].length-a[0].length)){
   if(!masked.includes(key)||refs.size>=20)continue;
   const token='REF_'+String.fromCharCode(65+refs.size);
   masked=masked.split(key).join('['+token+']');refs.set(token,[...ids]);
  }
  // Conservative opt-in: do not send unmatched free-form personal information.
  // Only operational vocabulary and opaque references are forwarded.
  const words=new Set(('ONDE ESTA ESTAO ENCONTRO ENCONTRA ENCONTRAM SE O A OS AS DE DO DA DOS DAS UM UMA UNS UMAS EM NO NA NOS NAS PARA POR COM SEM E OU QUE QUAL QUAIS QUANTO QUANTOS QUANTAS COMO ME DIGA MOSTRE LISTE LISTAR BUSQUE BUSCAR PESQUISE PESQUISAR LOCALIZE LOCALIZAR ABRA ABRIR CONSULTE CONSULTAR PROCESSO PROCESSOS TAREFA TAREFAS ID NUMERO CODIGO CLIENTE TITULAR RESPONSAVEL ETAPA ATUAL FILA PENDENTE PENDENTES PENDENCIA PENDENCIAS APROVACAO APROVAR APROVE APROVADOS APROVADAS APROVADO APROVADA FORAM ENVIO ENVIADOS ENVIAR ENCAMINHAR ENCAMINHE ENCAMINHADOS ARQUIVO ARQUIVADOS CONCLUIDOS CONCLUIR FINALIZADOS FALTA FALTAM PRAZO PRAZOS VENCIMENTO VENCIDOS VENCIDO ATRASADOS ATRASO SLA HOJE ONTEM AGORA RESUMO GERE GERAR TODOS TODAS ESSES ESTES ESSAS ESTAS AQUELES PRIMEIRO SEGUNDO TERCEIRO ULTIMO PRIMEIRA SEGUNDA TERCEIRA ULTIMA MAIS MENOS DEMORANDO TEMPO DEMORADOS LENTOS PROXIMOS VENCER POSSO PODE PODEM DEVO DEVEM PRECISO QUERO GOSTARIA SABER VEJA VER VERIFIQUE VERIFICAR TEM EXISTE EXISTEM ESTIVER ESTIVEREM ESTAVAM JA AINDA FOI SER DEVE FAZER FACA FAVOR PORQUE EXPLIQUE AJUDA ORGANIZAR ANALISAR ANALISE STATUS SITUACAO DADOS DETALHES HISTORICO PAGAMENTO PAGAMENTOS REVISAO PRIORIDADE ALTA BAIXA NORMAL CAPYS CAMINHO COBRANCA REGULARIZAR').split(' '));
  masked=masked.replace(/\bREF_[A-Z]+\b|[A-Z]+|\d+/g,word=>/^REF_[A-Z]+$/.test(word)||words.has(word)?word:'[TERMO]');
  if(!/\b(?:PROCESSO|PROCESSOS|TAREFA|TAREFAS|PENDENCIA|PENDENCIAS|APROVACAO|APROVAR|APROVE|ARQUIVO|SLA|RESUMO|ABRA|BUSQUE|LOCALIZE|LISTE|REF_[A-Z]+)\b/.test(masked))return false;
  setBusy(true);setAnswer('Interpretando a solicitação…');
  try{
   const response=await askAssistantGemini(masked);
   const plan=JSON.parse(response.answer) as {intent:string;filter:string;refs:string[];context:boolean;ordinal?:string;message:string};
   const allowed=['lookup','details','list','summary','open','approve','forward','clarify','general'];
   if(!allowed.includes(plan.intent)||!Array.isArray(plan.refs))return false;
   if(plan.refs.some(ref=>!refs.has(ref)))return false;
   const selectedIds=new Set(plan.refs.flatMap(ref=>refs.get(ref)||[]));
   let selected=tasks.filter(task=>selectedIds.has(task.id));
   if(plan.context&&!selected.length)selected=tasks.filter(task=>lastResults.some(t=>t.id===task.id));
   const buckets=getApprovalNavigationBuckets(tasks,stages,new Date());
   const activePendings=(t:ProcessTask)=>effectiveInspectionPendings(t,t.pendings||[],stages).filter(p=>p.status==='pendente'||p.status==='em_andamento');
   const stageName=(t:ProcessTask)=>stages.find(stage=>stage.id===t.currentStageId)?.name||'Etapa não informada';
   const now=new Date();
   const lists:Record<string,ProcessTask[]>={all:tasks,pending:buckets.pending,sent:buckets.sent,approved:buckets.approved,archive:getUnifiedArchiveProcesses(tasks,stages),pendings:tasks.filter(t=>activePendings(t).length),overdue:tasks.filter(t=>calculateProcessSLA(t,stages,now).isOverdue),slow:[...tasks].sort((a,b)=>calculateProcessSLA(b,stages,now).elapsedMs-calculateProcessSLA(a,stages,now).elapsedMs),today:tasks.filter(t=>(t.history||[]).some(h=>new Date(h.timestamp).toDateString()===now.toDateString()))};
   const show=(list:ProcessTask[],details=false)=>{
    setMatches(list.slice(0,20));setLastResults(list.slice(0,20));
    setAnswer(!list.length?'Nenhum processo correspondente na base disponível.':list.length===1?['Processo: '+list[0].processNumber,'Titular: '+list[0].clientName,'Etapa: '+stageName(list[0]),'Responsável: '+list[0].currentAssignee,'Pendências abertas: '+activePendings(list[0]).length,...(details?activePendings(list[0]).map(p=>'• '+p.description):[])].join('\n'):list.length+' processo(s) encontrado(s). Mostrando até 20 resultados. Nenhuma alteração realizada.');
   };
   if(plan.intent==='approve'||plan.intent==='forward'){
    // AI cannot authorize an action. Only explicit local references or a prior
    // result set may populate a preview; an ambiguous target must be resolved.
    if(!/\b(?:APROVAR|APROVE|APROVADOS|APROVADAS|APROVADO|APROVADA|ENCAMINHAR|ENCAMINHE|ENVIAR|ENVIE)\b/.test(clean)||isQuestion(clean.toLowerCase())||/\b(?:NAO|NUNCA)\b/.test(clean)){setAnswer('Para alterar processos, formule uma solicitação explícita. Nenhuma alteração foi realizada.');return true;}
    const action=plan.intent as BatchAction;
    if(!(action==='approve'?canApprove:canForward)){setAnswer('Sua conta não tem permissão para esta ação.');return true;}
    const eligible=action==='approve'?buckets.sent:buckets.pending;
    if(!selected.length||selected.length>20||[...refs.values()].some(ids=>ids.length!==1)||selected.some(t=>!eligible.some(e=>e.id===t.id))){setAnswer('Informe processos específicos, sem ambiguidades e na fila correta (até 20). Nenhuma alteração realizada.');return true;}
    setPendingAction(undefined);setBatch({action,items:selected});setMatches(selected);setTime(parseConversationTime(clean.toLowerCase())||'');setAnswer('Confira a prévia e a data/hora antes de confirmar. Nenhuma alteração realizada.');return true;
   }
   if(plan.intent==='open'){
    if(plan.ordinal){const i=plan.ordinal==='first'?0:plan.ordinal==='second'?1:plan.ordinal==='third'?2:lastResults.length-1;selected=tasks.filter(t=>t.id===lastResults[i]?.id);}
    if(selected.length===1){onOpenTask(selected[0]);setAnswer('Abri '+selected[0].processNumber+'.');}else show(selected);return true;
   }
   if(plan.intent==='lookup'||plan.intent==='details'){if(!selected.length){setAnswer('Informe o ID, número completo ou nome cadastrado do processo.');return true;}show(selected,true);return true;}
   if(plan.intent==='list'||plan.intent==='summary'){
    if(!Object.prototype.hasOwnProperty.call(lists,plan.filter))return false;
    const list=selected.length?lists[plan.filter].filter(t=>selected.some(x=>x.id===t.id)):lists[plan.filter];
    show(list);
    if(plan.intent==='summary')setAnswer(list.length?list.length+' processo(s).\n'+list.slice(0,20).map(t=>t.processNumber+' — '+stageName(t)+' — '+activePendings(t).length+' pendência(s)').join('\n'):'Nenhum processo correspondente.');
    return true;
   }
   // Do not display model-provided factual claims about records.
   setAnswer('Posso pesquisar processos, listar filas, conferir pendências e preparar aprovações. Informe o processo ou a fila desejada.');return true;
  }catch(error){recordDiagnostic('unavailable',command,error instanceof Error?error.message:'IA indisponível');return false;}
  finally{setBusy(false);}
 }
 function submit(event:React.FormEvent){
  event.preventDefault();
  if(busy||!draft.trim())return;
  const command=draft.trim();
  if(question)setHistory(previous=>[...previous,{question,answer}].slice(-10));
  setQuestion(command);setFeedback('');
  const fail=(category:DiagnosticCategory,response:string)=>{setAnswer(response);recordDiagnostic(category,command,response);};
  const query=command.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  setDraft('');
  if(/^(?:oi|ola|bom dia|boa tarde|boa noite|obrigad[oa])(?:[!?.\s]*)$/.test(query)){
   setAnswer(query.startsWith('obrigad')?'De nada! Posso ajudar com outro processo.':greeting);
   return;
  }
  if(/^(?:cancelar|cancele|desistir|nao)(?:[!?.\s]*)$/.test(query)){
   setPendingAction(undefined);setBatch(undefined);setMatches([]);setTime('');setProgress({});setBatchFinished(false);
   setAnswer('Tudo bem. O chat não fará nenhuma nova alteração.');return;
  }
  if(batch&&!batchFinished){
   const removal=/^(?:tira|tire|remova|retire|exclua)\s+(?:o |a )?(primeiro|segundo|terceiro|ultimo|\d+|proc-\d{4}-\d+)\b/.exec(query);
   if(removal){
    const token=removal[1];const index=token==='primeiro'?0:token==='segundo'?1:token==='terceiro'?2:token==='ultimo'?batch.items.length-1:/^\d+$/.test(token)?Number(token)-1:batch.items.findIndex(item=>identify(item.processNumber)===identify(token));
    if(index<0||index>=batch.items.length){fail('context_missing','Não encontrei esse processo na prévia. Nenhuma alteração realizada.');return;}
    const items=batch.items.filter((_,i)=>i!==index);
    setBatch(items.length?{...batch,items}:undefined);setAnswer(items.length?`Retirei o processo da prévia. Restam ${items.length}; nenhuma alteração foi gravada.`:'A prévia ficou vazia e foi cancelada.');return;
   }
   const interpreted=parseConversationTime(query);
   if(interpreted){setTime(interpreted);setAnswer('Data e hora preenchidas. Confira a prévia antes de confirmar.');return;}
   const date=/^(\d{2})\/(\d{2})\/(\d{4})\s+(?:as\s+)?(\d{2}):(\d{2})$/.exec(query);
   if(date){
    fail('invalid_input','Data ou hora inválida ou futura. Informe um horário válido.');
   }else{
    fail('not_understood','A prévia está pronta. Você pode escrever a data e hora como 01/12/2026 às 11:54, preencher o campo abaixo ou cancelar a ação.');
   }
   return;
  }
  setMatches([]);setBatch(undefined);setTime('');setProgress({});setBatchFinished(false);
  if(/^(?:ajuda|o que voce (?:faz|pode fazer))\??$/.test(query)){
   setAnswer(help);return;
  }
  if(!ready){fail('unavailable','Aguarde a confirmação da base de processos.');return;}
  const buckets=getApprovalNavigationBuckets(tasks,stages,new Date());
  const ordinal=/^abr[aeir]+\s+(?:o |a )?(primeiro|segundo|terceiro|ultimo)$/.exec(query);
  if(ordinal){const i=ordinal[1]==='primeiro'?0:ordinal[1]==='segundo'?1:ordinal[1]==='terceiro'?2:lastResults.length-1;const current=tasks.find(t=>t.id===lastResults[i]?.id);if(current){onOpenTask(current);setAnswer('Abri '+current.processNumber+'.');}else fail('context_missing','Não há um resultado correspondente na última lista.');return;}
  const lookup=parseAssistantTaskLookup(command);
  if(lookup){
   const found=findAssistantTasks(tasks,lookup);
   setPendingAction(undefined);
   if(!found.length){setLastResults([]);fail('no_results','Não encontrei processo correspondente ao identificador informado na base disponível.');return;}
   setMatches(found.slice(0,20));setLastResults(found.slice(0,20));
   if(found.length!==1){setAnswer(`Encontrei ${found.length} processos correspondentes. Selecione o imóvel correto na lista (até 20 resultados). Nenhum registro foi alterado.`);return;}
   const task=found[0];
   const stage=stages.find(s=>s.id===task.currentStageId)?.name||'Etapa não informada';
   const approval=buckets.pending.some(t=>t.id===task.id)?'Aprovação — Pendentes de envio':buckets.sent.some(t=>t.id===task.id)?'Aprovação — Enviados':buckets.approved.some(t=>t.id===task.id)?'Aprovação — Aprovados':'';
   const archive=getUnifiedArchiveProcesses([task],stages).length>0;
   setAnswer([ 'Localizei o processo na base disponível.', 'ID do cliente: '+(task.clientId||'Não informado'), 'Processo: '+(task.processNumber||'Não informado'), 'Titular: '+(task.clientName||'Não informado'), 'Imóvel: QD '+(task.quadra||'—')+' · LT '+(task.lote||'—')+' · '+(task.loteamento||task.enterprise||'Não informado'), 'Etapa atual: '+stage, ...(approval?['Fila: '+approval]:[]), ...(archive?['Também consta na navegação de arquivo/concluídos.']:[]), 'Responsável: '+(task.currentAssignee||'Não informado'), 'Clique no processo abaixo para abrir os detalhes.' ].join('\n'));
   return;
  }
  if(isQuestion(query)&&/aprov|envio/.test(query)&&!/resumo/.test(query)){const list=/pendente|envio|encaminh/.test(query)?buckets.pending:/ja aprov|foram aprov|aprovados/.test(query)?buckets.approved:buckets.sent;setMatches(list.slice(0,20));setLastResults(list.slice(0,20));setAnswer(list.length?`${list.length} processo(s) encontrado(s). Consulta realizada, sem alterar registros.`:'Nenhum processo encontrado nessa fila.');return;}
  if(/\bresumo\b/.test(query)&&/aprov/.test(query)){
   setAnswer(generateApprovalProcessesSummary(buckets.pending,stages)||'Nenhum processo pendente de envio.');
   return;
  }
  if(/\bpendentes\b/.test(query)&&/\benvio\b/.test(query)){
   setMatches(buckets.pending.slice(0,20));setLastResults(buckets.pending.slice(0,20));
   setAnswer(buckets.pending.length?`${buckets.pending.length} pendente(s) de envio. Mostrando até 20 processos.`:'Nenhum processo pendente de envio.');
   return;
  }
  const requestedAction:BatchAction|undefined=isQuestion(query)?undefined:/\bencaminh\w*\b.*\baprov/.test(query)?'forward':
   /\b(?:aprovar|aprove|aprovad[oa]s?)\b/.test(query)?'approve':undefined;
  const explicitNumbers=[...new Set(command.match(/\bPROC-\d{4}-\d+\b/gi)?.map(identify)??[])];
  const numbers=explicitNumbers.length?explicitNumbers:requestedAction&&/\b(?:esses|estes|aqueles) processos\b/.test(query)?lastResults.map(t=>identify(t.processNumber)):[];
  const action=requestedAction??(!isQuestion(query)&&numbers.length&&!/^(?:consultar|buscar|localizar|abrir)\b/.test(query)?pendingAction:undefined);
  if(action){
   if(/\b(?:nao|nunca|cancelar)\b/.test(query)){setPendingAction(undefined);setAnswer('Nenhuma ação preparada.');return;}
   if(!(action==='approve'?canApprove:canForward)){fail('permission_denied','Sua conta não tem permissão para esta ação.');return;}
   setPendingAction(action);
   if(!numbers.length||numbers.length>20){
    setAnswer(action==='approve'?'Quais processos você quer aprovar? Envie de 1 a 20 números completos, como PROC-2026-0159.':'Quais processos você quer encaminhar? Envie de 1 a 20 números completos.');
    return;
   }
   const eligible=action==='approve'?buckets.sent:buckets.pending;
   const items:ProcessTask[]=[];
   const errors:string[]=[];
   for(const number of numbers){
    const candidates=tasks.filter(task=>identify(task.processNumber)===number);
    if(candidates.length!==1||!eligible.some(task=>task.id===candidates[0].id))errors.push(number);
    else items.push(candidates[0]);
   }
   if(errors.length){fail('context_missing','Processos indisponíveis, ambíguos ou fora da etapa exigida: '+errors.join(', ')+'. Nenhuma alteração realizada.');return;}
   setPendingAction(undefined);
   setBatch({action,items});
   setTime(parseConversationTime(query)||'');
   setMatches(items);
   setAnswer(action==='approve'?'Confira os processos a aprovar e informe a data e hora efetivas.':'Confira os processos e informe a data e hora do encaminhamento.');
   return;
  }
  const term=command.replace(/^(?:consultar|buscar|localizar|abrir)\s+(?:processo\s+)?/i,'').trim();
  const result=numbers.length?tasks.filter(task=>numbers.includes(identify(task.processNumber))):
   term!==command&&term?tasks.filter(task=>identify(task.processNumber)===identify(term)||
    identify(task.clientId||'')===identify(term)||identify(task.clientName||'').includes(identify(term))):[];
  if(result.length){
   setMatches(result.slice(0,20));setLastResults(result.slice(0,20));
   setAnswer(`${result.length} processo(s) encontrado(s). Selecione para abrir o detalhe com etapa, SLA e pendências.`);
  }else if(term!==command)fail('no_results','Nenhum processo encontrado. Confira o número, código ou nome do cliente.');else if(pendingAction)fail('context_missing','Envie os números completos dos processos ou digite cancelar.');else void interpretWithAI(command).then(handled=>{if(!handled)fail('not_understood','Não consegui interpretar sua solicitação. '+help);});
 }

 async function confirmBatch(){
  if(!batch||!time||busy||batchFinished||!ready)return;
  if(!(batch.action==='approve'?canApprove:canForward)){setAnswer('Sua conta não tem permissão para esta ação.');return;}
  if(!Number.isFinite(Date.parse(time))||Date.parse(time)>Date.now()){setAnswer('Informe uma data e hora válidas, sem horário futuro.');return;}
  setBusy(true);
  setProgress({});
  try{
   const result=await onBatch(batch.action,batch.items,time,(id,status)=>setProgress(previous=>({...previous,[id]:status})));
   setAnswer(result.map(item=>`${item.number}: ${item.ok?'Confirmado':'Falhou'} — ${item.message}`).join('\n'));
   for(const item of result.filter(item=>!item.ok))recordDiagnostic('execution_failed',question,item.number+': '+item.message);
   setBatchFinished(true);
  }catch(error){
   const message=error instanceof Error?error.message:'Falha ao executar a ação.';setAnswer(message);recordDiagnostic('execution_failed',question,message);
  }finally{setBusy(false);}
 }

 return <aside className="ft-process-assistant" aria-label="Assistente do FLOWTASK">
  {open&&<section id="ft-process-assistant-panel" className="space-y-3 rounded-xl border border-slate-500 bg-slate-950 p-3 text-white shadow-lg">
   <div className="flex items-center justify-between gap-2">
    <h2 className="text-sm font-bold">Assistente do FLOWTASK</h2>
    <button type="button" onClick={()=>setShowLogs(v=>!v)} className="ml-auto rounded border border-slate-500 px-2 py-1 text-xs" aria-expanded={showLogs}>Logs ({logs.length})</button>
    <button type="button" aria-label="Fechar assistente" onClick={()=>setOpen(false)}><X size={18}/></button>
   </div>
   {showLogs&&<section className="space-y-2 rounded border border-slate-600 p-2 text-xs" aria-label="Relatório de diagnóstico">
    <h3 className="font-bold">Falhas e melhorias do assistente</h3>
    <p>Registros locais desta conta (últimos {logLimit}). Revise nomes e dados pessoais antes de encaminhar ao editor. Bloqueios legítimos não significam defeitos.</p>
    <label>Categoria <select value={filter} onChange={e=>setFilter(e.target.value as DiagnosticCategory|'all')} className="rounded bg-slate-900 p-1"><option value="all">Todas</option>{Object.entries(diagnosticLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    <p>{visibleLogs.length} registro(s)</p>
    <ul className="max-h-[22dvh] overflow-auto space-y-2">{visibleLogs.slice().reverse().map(log=><li key={log.id} className="rounded border border-slate-700 p-2 break-words"><strong>{diagnosticLabels[log.category]}</strong> · {new Date(log.at).toLocaleString('pt-BR')}<p>Pergunta: {log.question}</p><p>Resposta: {log.answer}</p>{log.note&&<p>Esperado: {log.note}</p>}</li>)}</ul>
    {logWarning&&<p role="alert">{logWarning}</p>}
    <button type="button" disabled={!visibleLogs.length} onClick={exportDiagnostics} className="rounded bg-indigo-700 px-2 py-1 disabled:opacity-50">Exportar relatório JSON para o editor</button>
    <button type="button" onClick={()=>{if(window.confirm('Excluir os registros locais de diagnóstico desta conta?'))setLogs([]);}} className="ml-2 rounded border border-slate-500 px-2 py-1">Limpar logs</button>
   </section>}
   <div ref={transcript} className="max-h-[30dvh] space-y-2 overflow-auto text-xs">
    {history.map((turn,index)=><div key={index} className="space-y-1 border-b border-slate-700 pb-2">
     <p className="whitespace-pre-wrap break-words rounded bg-indigo-950 p-2">{turn.question}</p>
     <p className="whitespace-pre-wrap break-words">{turn.answer}</p>
    </div>)}
    {question&&<p className="whitespace-pre-wrap break-words rounded bg-indigo-950 p-2">{question}</p>}
    <p aria-live="polite" className="whitespace-pre-wrap break-words">{answer}</p>
    {!batch&&matches.length>0&&<ul className="space-y-1">{matches.map(task=><li key={task.id}>
     <button type="button" onClick={()=>onOpenTask(task)} className="text-left underline">
      {task.processNumber} · ID {task.clientId||task.id} · {task.clientName||task.taskName} · QD {task.quadra||'—'} LT {task.lote||'—'} · {task.loteamento||task.enterprise} · {stages.find(stage=>stage.id===task.currentStageId)?.name||'Etapa não informada'}
     </button>
    </li>)}</ul>}
   </div>
   {batch&&<section aria-label="Prévia dos processos" className="space-y-2 rounded-lg border border-slate-600 p-2 text-xs">
    <h3 className="font-bold">{batchFinished?'Resultado por processo':busy?'Execução em andamento':'Prévia da ação'}</h3>
    {(busy||batchFinished)&&<p role="status">{completed} de {batch.items.length} processos verificados.</p>}
    <ul className="max-h-[24dvh] space-y-2 overflow-y-auto">
     {batch.items.map(task=>{
      const status=progress[task.id];
      const current=stages.find(stage=>stage.id===task.currentStageId)?.name||'Etapa não informada';
      const next=batch.action==='approve'?nextApprovalStage(task,stages):undefined;
      return <li key={task.id} className="space-y-1 rounded border border-slate-700 p-2">
       <button type="button" className="text-left font-semibold underline" onClick={()=>onOpenTask(task)}>
        {task.processNumber} · {task.clientName||task.taskName}
       </button>
       <p>{batch.action==='approve'?current+' → '+(next?.name||'Etapa seguinte indisponível'):current+' · Registrar encaminhamento'}</p>
       {time&&<p>{batch.action==='approve'?'Aprovação efetiva':'Horário do envio'}: {time.replace('T',' às ')}</p>}
       <p className={status?.state==='error'?'text-rose-300':status?.state==='done'?'text-emerald-300':'text-slate-200'}>
        {status?.state==='running'?'Gravando no Firestore…':status?.state==='done'?'Confirmado':status?.state==='error'?'Falhou':busy?'Na fila':'Aguardando confirmação'}
        {status?.message?' — '+status.message:''}
       </p>
      </li>;
     })}
    </ul>
   </section>}
   {batch&&!batchFinished&&<div className="flex flex-wrap items-end gap-2 text-xs">
    <label>Data e hora local<input type="datetime-local" value={time} disabled={busy} onChange={event=>setTime(event.target.value)}
     className="block rounded border border-slate-500 bg-slate-900 p-1.5"/></label>
    <button type="button" disabled={!time||busy||!ready} onClick={()=>void confirmBatch()}
     className="rounded bg-emerald-700 px-3 py-2 font-bold disabled:opacity-50">{busy?'Gravando…':`Confirmar ${batch.action==='approve'?'aprovação':'encaminhamento'} (${batch.items.length})`}</button>
    <button type="button" disabled={busy} onClick={()=>{setBatch(undefined);setAnswer('Ação cancelada.');}} className="rounded border border-slate-500 px-2 py-2">Cancelar</button>
   </div>}
   {question&&!busy&&<div className="flex flex-wrap gap-2 text-xs"><input aria-label="O que deveria ter sido respondido" value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="Resposta esperada (opcional)" className="min-w-0 flex-1 rounded border border-slate-500 bg-slate-900 p-1"/><button type="button" onClick={()=>{recordDiagnostic('user_feedback',question,answer,feedback);setFeedback('');setShowLogs(true);}} className="rounded border border-slate-500 px-2 py-1">Reportar resposta inadequada</button></div>}
   <p className="text-xs text-slate-300">Assistente integrado: consultas locais e interpretação de intenções por IA com referências protegidas.</p>
   <form onSubmit={submit} className="flex gap-2">
    <input aria-label="Mensagem para o assistente" value={draft} onChange={e=>setDraft(e.target.value)}
     maxLength={1200} disabled={busy} placeholder="Converse sobre seus processos…" className="min-w-0 flex-1 rounded border border-slate-500 bg-slate-900 p-2 text-xs"/>
    <button type="submit" aria-label="Enviar comando" disabled={busy||!draft.trim()} className="rounded bg-indigo-700 px-3 disabled:opacity-50"><Send size={16}/></button>
   </form>
  </section>}
  <button type="button" aria-expanded={open} aria-controls={open?'ft-process-assistant-panel':undefined}
   onClick={()=>setOpen(value=>!value)} className="flex items-center gap-2 rounded-lg border border-indigo-300 bg-indigo-950 px-3 py-2 text-xs font-bold text-white">
   <MessageSquare size={17} aria-hidden="true"/> Assistente
  </button>
 </aside>;
}
