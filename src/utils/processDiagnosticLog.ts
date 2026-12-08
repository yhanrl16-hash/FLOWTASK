import {APP_VERSION} from '../services/releaseNotes';
import type {ProcessTask,Stage} from '../types';
import {taskNameWithSale,standardTaskName} from './processIdentity';
import {buildFinancialSummary,FINANCIAL_SUMMARY_RULES} from './financialSummary';
import {auditRefundOrigin} from './financialSourceReconciliation';
import {administrativeChargeSummary} from './administrativeCharges';
import {calculateDistratoTotals,formatBRL} from './processCalculations';
import {resolvePaymentAllocations} from './paymentAllocations';
import {getGeneratedCommentsForTask} from './processCommentGenerator';
import {finalCommentText} from './finalCommentText';
import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';
import {captureProcessDiagnosticConfiguration} from './processDiagnosticConfig';
import {safeEditorScreen,EDITOR_REPRODUCTION_GUIDE} from './editorScreenEvidence';
import {renderProcessTabDiagnostics,PROCESS_DIAGNOSTIC_TABS,isProcessDiagnosticTab} from './processDiagnosticTabs';
import type {ProcessDiagnosticConfigurationSnapshot,ProcessDiagnosticTabId} from './processDiagnosticTabs';

/** Um instantâneo de diagnóstico, somente leitura e por usuário autorizado.
 * Não reinterpreta fórmulas nem persiste o conteúdo exportado.
 * Armazena os campos brutos por caminho para rastrear ausência, zero e valores legados.
 */
const lines=(...parts:string[])=>parts.join('\n');
const show=(value:unknown):string=>{
 if(value===undefined)return '[AUSENTE — não cadastrado]';
 if(value===null)return '[NULO — informado como null]';
 if(typeof value==='string')return value===''?'[VAZIO — string cadastrada sem conteúdo]':JSON.stringify(value);
 if(typeof value==='number')return Number.isFinite(value)?String(value):'[NÚMERO INVÁLIDO]';
 if(typeof value==='boolean')return value?'VERDADEIRO':'FALSO';
 return JSON.stringify(value);
};
const money=(value:number)=>Number.isFinite(value)?formatBRL(value):'[NÚMERO INVÁLIDO]';
const stamp=(value:Date)=>Number.isFinite(value.valueOf())?value.toISOString():'[DATA DE EMISSÃO INVÁLIDA]';
const isObject=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const secretKey=/^(?:api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|password|senha|secret|client[_-]?secret|authorization)$/i;
function walk(value:unknown,path:string,out:string[],depth=0){
 if(depth>32){out.push(path+' = [LIMITE DE PROFUNDIDADE]');return;}
 if(Array.isArray(value)){
  out.push(path+' = [LISTA: '+value.length+' item(ns)]');
  value.forEach((entry,index)=>walk(entry,path+'['+index+']',out,depth+1));return;
 }
 if(isObject(value)){
  const keys=Object.keys(value).sort((a,b)=>a.localeCompare(b));
  if(!keys.length)out.push(path+' = [OBJETO VAZIO]');
  for(const key of keys){
   if(secretKey.test(key)){out.push(path+'.'+key+' = [CREDENCIAL OMITIDA]');continue;}
   walk(value[key],path+'.'+key,out,depth+1);
  }
  return;
 }
 out.push(path+' = '+show(value));
}
function row(label:string,amount:number,source:string,consumer:string){
 return label+': '+money(amount)+'\n  Origem: '+source+'\n  Destino: '+consumer;
}
export type ProcessDiagnosticContext={
 activeTab?:string;
 syncState?:'confirmado'|'pendente'|'indisponível';
 screen?:ReturnType<typeof safeEditorScreen>;
 observationTime?:string;
};

function diagnosticContextLines(context?:ProcessDiagnosticContext):string[]{
 const tab=context?.activeTab;
 return [
  'Formato do log: 2 | Versão do aplicativo: '+APP_VERSION,
  'Aba aberta na captura: '+(tab&&isProcessDiagnosticTab(tab)?tab:'[NÃO INFORMADA]'),
  'Estado observado da sincronização: '+(context?.syncState??'[NÃO CAPTURADO]'),
  'Instante operacional observado: '+(context?.observationTime??'[NÃO CAPTURADO]'),
  'EVIDÊNCIA DA TELA ATUAL (JSON; valores renderizados, não cálculo): '+(context?.screen?JSON.stringify(context.screen):'[NÃO CAPTURADA]'),
  'As demais abas são reconstruídas das fontes disponíveis, não são capturas visuais. '+EDITOR_REPRODUCTION_GUIDE.join(' '),
 ];
}

export function buildProcessDiagnosticLog(task:ProcessTask,stages:readonly Stage[]=[],issuedAt=new Date(),config?:ProcessDiagnosticConfigurationSnapshot,context?:ProcessDiagnosticContext):string{
 const snapshot:ProcessTask=JSON.parse(JSON.stringify(task));
 const raw:string[]=[];
 walk(snapshot,'ProcessTask',raw);
 const currentStage=stages.find(stage=>stage.id===snapshot.currentStageId);
 try{
 const s=buildFinancialSummary(snapshot);
 const fiscal=administrativeChargeSummary(snapshot.adminCancellationData||{});
 const distrato=calculateDistratoTotals(snapshot.distratoData||{});
 const allocations=resolvePaymentAllocations(snapshot);
 const comments=getGeneratedCommentsForTask(snapshot);
 const caveats:string[]=[];
 const compare=(label:string,field:unknown,calculated:number,path:string)=>{
  if(typeof field!=='number'||!Number.isFinite(field))return;
  if(Math.round(field*100)!==Math.round(calculated*100))
   caveats.push(label+': cadastrado '+money(field)+' em '+path+'; cálculo atual '+money(calculated)+'. Verificar origem, base e data antes de corrigir.');
 };
 if(!s.importedFinancials){
  compare('Total pago',snapshot.distratoData?.totalPaidAmount,distrato.totalPaidAmount,'ProcessTask.distratoData.totalPaidAmount');
  compare('Retenção',snapshot.distratoData?.calculatedRetentionAmount,distrato.calculatedRetentionAmount,'ProcessTask.distratoData.calculatedRetentionAmount');
  compare('IPTU proporcional',snapshot.adminCancellationData?.iptuPendingAmount,fiscal.iptuAmount,'ProcessTask.adminCancellationData.iptuPendingAmount');
  const savedProvisioned=snapshot.adminCancellationData?.provisionedRefundAmount;
  if(typeof savedProvisioned==='number'&&savedProvisioned<0&&s.provisioned===0)
   caveats.push('PROVISIONADO LEGADO: valor histórico '+money(savedProvisioned)+', valor a devolver '+money(s.provisioned)+'. O dado salvo não foi sobrescrito.');
  else compare('Provisionado',savedProvisioned,s.provisioned,'ProcessTask.adminCancellationData.provisionedRefundAmount');
 }
 if(s.unreconciledCostDifference>0)caveats.push('Custas do distrato excedem os lançamentos conciliados em '+money(s.unreconciledCostDifference)+'. A diferença permanece na base gravada. Confira o extrato.');
 if(fiscal.unverifiedLegacyIptu)caveats.push('IPTU legado não confirmado: '+money(fiscal.legacyIptuAmount)+'; não presumir débito do cliente.');
 if(fiscal.iptu.error)caveats.push('Cálculo IPTU: '+fiscal.iptu.error);
 if(s.importedFinancials)caveats.push('Valores financeiros importados do CSV: preservados sem recálculo no resumo oficial. Divergência com cálculo atual não prova erro.');
 // Observações somente leitura: não alterar bases financeiras nem status persistidos.
 if(Math.round(s.accountingBalance*100)<0)
  caveats.push('SALDO CONTÁBIL NEGATIVO (AUDITORIA): '+money(s.accountingBalance)+'. Provisionado final limitado a '+money(s.provisioned)+'. O saldo negativo não representa pagamento ao cliente.');
 const started=Date.parse(snapshot.currentStageStartedAt||''),expected=Date.parse(snapshot.expectedEndAt||'');
 if(Number.isFinite(started)&&Number.isFinite(expected)&&expected<started)
  caveats.push('CRONOLOGIA: conclusão prevista '+snapshot.expectedEndAt+' é anterior ao início da etapa atual '+snapshot.currentStageStartedAt+'. Confirmar reprogramação e prioridade.');
 const closedDistrato=canonicalDistratoAllocation(snapshot);
 if(closedDistrato){
  // O saldo líquido do resumo já acompanha a origem; ainda é indispensável
  // distinguir os lançamentos do ADM que não coincidem com a composição
  // contratual, inclusive diferenças de centavos que exigem conferência.
  const counted=(value:number)=>Math.round(value*100);
  const adminCostTotal=s.revenueGroups.filter(group=>
   group.key.startsWith('cost:')||group.key==='inspection'||group.key==='iptu:cost')
   .reduce((sum,group)=>sum+counted(group.amount),0)/100;
  if(counted(fiscal.iptuAmount)!==counted(closedDistrato.iptu))
   caveats.push('IPTU ENTRE ABAS: Tela de Distrato '+money(closedDistrato.iptu)+
    '; lançamentos calculados no Cancelamento ADM '+money(fiscal.iptuAmount)+
    '. O pagamento usa o Distrato fechado; conferir a discriminação tributária sem presumir lançamento por exercício.');
  if(counted(adminCostTotal)!==counted(closedDistrato.costs))
   caveats.push('CUSTAS ENTRE ABAS: Tela de Distrato '+money(closedDistrato.costs)+
    '; receitas/custas registradas no ADM '+money(adminCostTotal)+
    '. Manter os recibos originais e conferir a diferença antes do pagamento.');
 }
 const sourceReconciliation=auditRefundOrigin(snapshot);
 if(sourceReconciliation){
  caveats.push('DIVERGÊNCIA FINANCEIRA ENTRE TELAS: provisionado da Tela de Distrato '+
   money(sourceReconciliation.sourceProvisioned)+'; provisionado do resumo administrativo '+
   money(sourceReconciliation.calculatedProvisioned)+'; diferença de '+
   money(Math.abs(sourceReconciliation.difference))+'. Conferir antes de autorizar pagamento.');
  if(sourceReconciliation.missingOriginalIptu)
   caveats.push('IPTU DE ORIGEM NÃO CONCILIADO: '+money(sourceReconciliation.originalIptu)+
     ' registrado no distrato, mas zero na 1ª parcela atual. Valor preservado, não lançado automaticamente.');
 }
 const countText=snapshot.customFields?.['Nº DE PARCELAS'];
 const countFromCsv=typeof countText==='string'&&/^\d+$/.test(countText.trim())?Number(countText):null;
 const countSaved=snapshot.adminCancellationData?.refundInstallmentsCount;
 if(countFromCsv!==null&&countFromCsv>0&&countSaved!==countFromCsv)
  caveats.push('PARCELAMENTO: origem CSV informa '+countFromCsv+' parcela(s), formulário administrativo registra '+
     (countSaved===undefined?'quantidade não informada':countSaved)+'. Não gerar parcelas/vencimentos fictícios.');
 const codeFromSource=String(snapshot.customFields?.Obra||'').trim();
 const codeRegistered=String(snapshot.customFields?.['Cód. obra']||'').trim();
 if(codeFromSource&&codeRegistered&&codeFromSource!==codeRegistered)
  caveats.push('OBRA: código da origem '+codeFromSource+' difere do cadastro atual '+codeRegistered+
   '. Validar empreendimento/SPE antes de emitir documentos.');
 const iptuPlanned=snapshot.adminCancellationData?.iptuPaymentAmount;
 const iptuSource=snapshot.distratoData?.outstandingIptuAmount;
 if(snapshot.adminCancellationData?.hasIptuPayment&&typeof iptuPlanned==='number'&&iptuPlanned>0&&
    typeof iptuSource==='number'&&iptuSource>0&&
    Math.round(iptuPlanned*100)!==Math.round(iptuSource*100))
  caveats.push('IPTU: pagamento previsto '+money(iptuPlanned)+' difere do débito do distrato '+
    money(iptuSource)+'. Pode ser pagamento parcial; conferir.');
 const previousImport=snapshot.adminCancellationData?.importedFinancials?.provisioned;
 if(!s.importedFinancials&&typeof previousImport==='number'&&Number.isFinite(previousImport)&&
    Math.round(previousImport*100)!==Math.round(s.accountingBalance*100))
  caveats.push('ORIGEM CSV: provisionado original '+money(previousImport)+'; saldo contábil atual '+money(s.accountingBalance)+'; provisionado final '+money(s.provisioned)+'. Comparar bases e alterações após importação.');
 if(snapshot.paymentDate&&/^0+$/.test((snapshot.paymentProcessNumber||'').trim()))
  caveats.push('PAGAMENTO: número de processo '+snapshot.paymentProcessNumber+' aparenta ser marcador temporário; conferir o número antes de liberar pagamento.');
 const conference=snapshot.adminCancellationData?.conferenceData;
 if(conference?.reopenedPendingIds?.length){
  const checked=new Set([
   ...(conference.documents||[]).filter(item=>item.checked).map(item=>'review-pending:doc:'+encodeURIComponent(item.id)),
   ...(conference.rules||[]).filter(item=>item.checked).map(item=>'review-pending:rule:'+encodeURIComponent(item.id)),
   ...(conference.clientBlocks||[]).filter(item=>item.checked).map(item=>'review-pending:block:'+encodeURIComponent(item.code)),
  ]);
  const mismatched=conference.reopenedPendingIds.filter(id=>checked.has(id));
  if(mismatched.length)caveats.push('REVISÃO: '+mismatched.length+' item(ns) foram reabertos manualmente e ainda possuem a marcação histórica de conferência. A reabertura prevalece e exige nova resolução: '+mismatched.join(', ')+'. Validar as pendências.');
 }
 if(snapshot.generatedProcessComment&&snapshot.category==='Distrato Unilateral'){
  const currentGenerated=finalCommentText(comments.processComment,true);
  const amountLine=(text:string,label:string)=>text.split('\\n')
   .find(line=>line.trim().toUpperCase().startsWith(label+':'))?.trim()||'';
  const savedCosts=amountLine(snapshot.generatedProcessComment,'CUSTAS');
  const currentCosts=amountLine(currentGenerated,'CUSTAS');
  if(savedCosts!==currentCosts)
   caveats.push('COMENTÁRIO OFICIAL: custas do texto salvo ('+(savedCosts||'não informado')+
    ') diferem da prévia financeira atual ('+(currentCosts||'não informado')+
    '). Texto histórico preservado; conferir antes de copiar ou encaminhar.');
 }
 if(s.base===0&&s.deductionsTotal>0&&!s.importedFinancials)
  caveats.push('BASE DE RESTITUIÇÃO: R$ 0,00 com abatimentos de '+money(s.deductionsTotal)+
   '. Verificar a Tela de Distrato; não presumir valor bruto ausente nem criar restituição automaticamente.');
 const costs=(snapshot.adminCancellationData?.costRevenueItems||[]);
 const mandatoryCosts=costs.filter(item=>item.discountFromRefund===false&&item.amount>0);
 if(mandatoryCosts.length)
  caveats.push('CUSTAS INTEGRAIS: '+mandatoryCosts.length+
   ' lançamento(s) marcado(s) sem desconto avulso, mas computado(s) como custas obrigatórias pela regra financeira. Confirmar natureza das custas; não aplicar um segundo desconto.');
 const reportData=[
  'NOME DA TAREFA: '+taskNameWithSale(snapshot)+'\n  Origem: ProcessTask.taskName e ProcessTask.customFields.Venda\n  Destino: cabeçalho do PDF, listas e detalhes.',
  'NOME PADRÃO SUGERIDO: '+standardTaskName(snapshot)+'\n  Origem: identificação, titular, quadra, lote e SPE/Obra.\n  Destino: ação de restauração manual; não substitui o título salvo.',
  'PROCESSO: '+show(snapshot.processNumber)+'\n  Origem: ProcessTask.processNumber\n  Destino: cabeçalho e identificação do PDF.',
  'OBRA: '+show(snapshot.enterprise)+' | SPE: '+show(snapshot.companySpe)+'\n  Origem: ProcessTask.enterprise / ProcessTask.companySpe\n  Destino: identificação no relatório, cadastro e listagem.',
  'CLIENTE: '+show(snapshot.clientName)+' | ID: '+show(snapshot.clientId)+'\n  Origem: ProcessTask.clientName / ProcessTask.clientId\n  Destino: identificação do relatório.',
  'ETAPA ATUAL: '+show(currentStage?.name)+' (ID '+show(snapshot.currentStageId)+')\n  Origem: ProcessTask.currentStageId + catálogo compartilhado de etapas\n  Destino: detalhe, histórico, painel e relatórios.',
  row('TOTAL PAGO',s.totalPaid,'distratoData.totalPaidAmount se cadastrado; caso contrário calculateDistratoTotals(distratoData)','FinancialSummary e Resumo final do PDF'),
  row('RETENÇÃO',s.retained,'distratoData.calculatedRetentionAmount se cadastrado; caso contrário calculateDistratoTotals','Tela Distrato e composição financeira'),
  row('BASE DISPONÍVEL PARA RESTITUIÇÃO',s.base,'getAdministrativeRefund: refundBaseAmount ?? acordo.netAmountToReceive ?? distrato.totalToReceive ?? legado','Resumo final — conciliação e Provisionado, PDF'),
  row('RECEITAS E CUSTAS REGISTRADAS',s.recordedTotal,'buildFinancialSummary: receita por exercício, custas, lixo, vistoria e outras receitas','Resumo final do PDF (quando diferente de zero)'),
  row('DÉBITOS JÁ INCLUÍDOS',s.chargesAlreadyIncluded,'getAdministrativeRefund: abatimentos já considerados na base original','Resumo final do PDF (não descontar duas vezes)'),
  row('TOTAL A DESCONTAR',s.deductionsTotal,'getAdministrativeRefund: descontos efetivos e encargos automáticos menos os já incluídos','Resumo final do PDF (quando diferente de zero)'),
  row('PROVISIONADO',s.provisioned,'getAdministrativeRefund / buildFinancialSummary; importação CSV preservada quando aplicável','Rodapé do Resumo final do PDF / comentários financeiros'),
  ...(s.accountingBalance<0?[row('DIFERENÇA CONTÁBIL ANTES DO LIMITE ZERO',s.accountingBalance,'getAdministrativeRefund.accountingBalance; abatimentos reais preservados','Somente diagnóstico/auditoria, não integra valor a devolver')]:[]),
  row('IPTU COM TAXA',fiscal.iptuAmount,'administrativeChargeSummary: optionalIptuPeriod, responsabilidade por exercício e taxa administrativa','Detalhe IPTU e encargos do relatório'),
  row('CUSTAS DE CARTÓRIO E RECEITAS DE CUSTAS',fiscal.costsAmount,'administrativeChargeSummary: cartorioCostsAmount + costRevenueItems','Custas de cartório, demonstrativos do PDF')
 ];
 for(const group of s.revenueGroups){
  reportData.push('GRUPO: '+group.label+' ['+group.key+'] = '+money(group.amount)+'; valor descontado '+money(group.deducted)+'\n  Origem: buildFinancialSummary.revenueGroups; destino: Resumo financeiro.');
  for(const item of group.items)reportData.push('  Lançamento '+item.label+': '+money(item.amount)+' | período '+show(item.period)+' | desconto: '+(item.deduct?'SIM':'NÃO'));
 }
 const calculation=[
  'FONTE ÚNICA DOS CÁLCULOS: src/utils/financialSummary.ts → buildFinancialSummary(ProcessTask)',
  'Resumo final PDF: src/utils/appendFinancialSummary.ts → appendFinancialSummary usa buildFinancialSummary.',
  'PDF oficial: src/utils/processPdfExport.ts → exportProcessFullPDF; alguns quadros detalhados usam valores salvos diretamente, por isso comparar as duas seções.',
  'Base de restituição: src/utils/refundDeductions.ts → getAdministrativeRefund.',
  'IPTU e custas: src/utils/administrativeCharges.ts → administrativeChargeSummary / optionalIptuPeriod.',
  'Retenção e total pago: src/utils/processCalculations.ts → calculateDistratoTotals; valores gravados prevalecem no resumo se presentes.',
  'Regra de responsabilidade tributária: competências até o ano da venda não são automaticamente debitadas ao cliente.',
  'Contagem IPTU: '+show(fiscal.iptu.daysElapsed)+' dias corridos; divisor '+show(fiscal.iptu.calculationYearDays)+'.',
  'IPTU legado não confirmado: '+(fiscal.unverifiedLegacyIptu?'SIM':'NÃO')+'.',
  'Fonte importada: '+(s.importedFinancials?'SIM — total do CSV preservado':'NÃO — cálculo canônico em uso'),
  ...FINANCIAL_SUMMARY_RULES.map(rule=>'REGRA '+rule.id+': '+rule.title+' | '+rule.formula+' | '+rule.detail),
 ];
 const commentRows=[
  'Comentário gerado para processo (prévia): '+show(finalCommentText(comments.processComment,true)),
  'Comentário gerado para pagamento (prévia): '+show(finalCommentText(comments.paymentComment,true)),
  'Comentário oficial salvo: '+show(snapshot.generatedProcessComment),
  'Comentário de pagamento salvo: '+show(snapshot.generatedPaymentComment),
  'Observação: as prévias derivam do processo e podem diferir de comentários históricos/manuais; nenhum texto foi regravado.'
 ];
 return lines(
 'FLOWTASK — LOG DE DIAGNÓSTICO DE PROCESSO (SOMENTE LEITURA)',
 'Emissão: '+stamp(issuedAt),
 ...diagnosticContextLines(context),
 'Processo: '+snapshot.processNumber+' | ID interno: '+snapshot.id,
 'Este arquivo pode conter dados pessoais, financeiros e comentários. Uso restrito a pessoas autorizadas; armazenar e compartilhar conforme LGPD.',
 'Fonte: instantâneo do ProcessTask autorizado que está visível na tela. Não é prova de confirmação de novo snapshot do servidor.',
 'Nenhum campo foi alterado. Ausência, zero, campo vazio e valores legados são situações distintas.',
 '',
 '========== 1. VALORES E CAMPOS EXIBIDOS NO RELATÓRIO / TELA ==========',
 ...reportData,
 '',
 '========== 2. ALOCAÇÕES DE PAGAMENTOS ==========',
 ...Object.entries(allocations).map(([key,value])=>key+': '+show(value)),
 '',
 '========== 3. FÓRMULAS, BASES E ORIGENS ==========',
 ...calculation,
 '',
 '========== 4. COMENTÁRIOS: GERADOS VS. SALVOS ==========',
 ...commentRows,
 '',
 '========== 5. ALERTAS DE CONFERÊNCIA (NÃO ALTERAM DADOS) ==========',
 ...(caveats.length?caveats:['Nenhuma divergência detectada pelas verificações disponíveis. Isso não comprova que todos os valores estejam corretos.']),
 '',
 '========== 6. REVISÃO TÉCNICA POR ABA E CONFIGURAÇÃO VIGENTE ==========',
 renderProcessTabDiagnostics(snapshot,stages,config,undefined,issuedAt),
 '',
 '========== 7. TODOS OS CAMPOS PERSISTIDOS POR CAMINHO ==========',

 ...raw,
 '',
 'FIM DO LOG. Diferenças devem ser investigadas com os dados de origem e os contratos vigentes antes de qualquer correção.'
 );
 }catch(error){
  return lines('FLOWTASK — LOG DE DIAGNÓSTICO (CÁLCULO NÃO CONCLUÍDO)',
   'Emissão: '+stamp(issuedAt),
   ...diagnosticContextLines(context),
   'Processo: '+snapshot.processNumber+' | ID interno: '+snapshot.id,
   'Falha ao avaliar os valores derivados: '+(error instanceof Error?error.message:String(error)),
   'Os dados abaixo permanecem intactos. Não presumir resultado numérico enquanto existir essa falha.',
   'Este arquivo contém dados pessoais/financeiros. Compartilhamento restrito e conforme LGPD.',
   'ABA COM ERRO: a avaliação das regras financeiras não foi concluída; as informações originais ainda podem ser conferidas por aba.',
   ...PROCESS_DIAGNOSTIC_TABS.map(tab=>'ABA '+tab.label+' ['+tab.id+']: cálculo indisponível; validar dados salvos e configurações da fonte '+tab.source+'.'),
   '========== TODOS OS CAMPOS PERSISTIDOS POR CAMINHO ==========',

   ...raw);
 }
}
/** Exportação técnica por aba sem nomes/documentos/comentários ou campos
 * textuais particulares; adequada para anexar a um issue de desenvolvimento.
 * Não substitui o log completo, que requer tratamento confidencial.
 */
export function buildEditorProcessDiagnosticLog(
 task:ProcessTask,stages:readonly Stage[]=[],issuedAt=new Date(),
 config?:ProcessDiagnosticConfigurationSnapshot,tab?:ProcessDiagnosticTabId,context?:ProcessDiagnosticContext
):string{
 const selected=tab&&isProcessDiagnosticTab(tab)?tab:undefined;
 let body:string;
 try{body=renderProcessTabDiagnostics(task,stages,config,selected,issuedAt);}
 catch(error){
  body='[FALHA DE AVALIAÇÃO] A composição financeira não pôde ser concluída. '+(error instanceof Error?error.name:'Erro desconhecido')+
   '. Verifique os campos e as regras; não inferir valores ausentes.\n'+
   PROCESS_DIAGNOSTIC_TABS.filter(item=>!selected||item.id===selected).map(item=>
    'ABA '+item.label+': revisar '+item.source).join('\n');
 }
 return lines(
  'FLOWTASK — DIAGNÓSTICO TÉCNICO POR ABA PARA EDITOR DE CÓDIGO',
  'Emissão: '+stamp(issuedAt),
  ...diagnosticContextLines(context),
  'Referência do processo: '+(task.processNumber?'[CADASTRADA — OMITIDA]':'[AUSENTE]'),
  'Aba: '+(selected||'TODAS AS ABAS'),
  'Omitidos: nomes, CPF/CNPJ, descrições, comentários, conteúdo de anexos, caminhos e credenciais pessoais.',
  'Fonte: snapshot disponível na tela, não confirmação independente de persistência no Firestore.',
  'Configuração: parâmetros capturados no navegador, não necessariamente iguais aos de outros dispositivos.',
  'OBJETIVO PARA O EDITOR: comparar para cada aba os valores, fontes e fórmulas com as configurações vigentes; identificar a CAUSA do erro no código e aplicar correção genérica com testes de regressão para todos os processos compatíveis.',
  'RESTRIÇÕES: não adaptar números a este processo, não sobrescrever o CSV original, não inventar IPTU ou competência fiscal, não alterar pagamentos, regras Firestore ou registros históricos sem autorização.',
  'RESULTADO ESPERADO: correção reutilizável, referência ao arquivo/função, testes e confirmação separada de TypeScript, build, CI e publicação.',
  '',
  body,
  'FIM DO LOG TÉCNICO — nenhuma alteração foi executada na geração.'
 );
}
export function downloadProcessTechnicalLog(task:ProcessTask,stages:readonly Stage[]=[],tab?:string,context?:ProcessDiagnosticContext):void{
 const chosen=tab&&isProcessDiagnosticTab(tab)?tab:undefined;
 const text=buildEditorProcessDiagnosticLog(task,stages,new Date(),captureProcessDiagnosticConfiguration(),chosen,{...context,screen:context?.activeTab?safeEditorScreen('process/'+context.activeTab):undefined});
 const blob=new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 const anchor=document.createElement('a');
 anchor.href=url;
 anchor.download='FLOWTASK_LOG_TECNICO_'+(chosen||'todas_abas')+'_'+new Date().toISOString().slice(0,10)+'.txt';
 try{document.body.appendChild(anchor);anchor.click();}
 finally{anchor.remove();URL.revokeObjectURL(url);}
}
export function downloadProcessDiagnosticLog(task:ProcessTask,stages:readonly Stage[]=[],context?:ProcessDiagnosticContext):void{
 const text=buildProcessDiagnosticLog(task,stages,new Date(),captureProcessDiagnosticConfiguration(),{...context,screen:context?.activeTab?safeEditorScreen('process/'+context.activeTab):undefined});
 const blob=new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 const anchor=document.createElement('a');
 anchor.href=url;
 anchor.download='FLOWTASK_LOG_PROCESSO_'+(task.processNumber||task.id).replace(/[^A-Za-z0-9_-]/g,'_')+'_'+new Date().toISOString().slice(0,10)+'.txt';
 try{document.body.appendChild(anchor);anchor.click();}
 finally{anchor.remove();URL.revokeObjectURL(url);}
}
