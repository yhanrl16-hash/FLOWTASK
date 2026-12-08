import type {ProcessTask,Stage} from '../types';
import {buildFinancialSummary,FINANCIAL_SUMMARY_RULES} from './financialSummary';
import {administrativeChargeSummary} from './administrativeCharges';
import {calculateDistratoTotals,formatBRL} from './processCalculations';
import {distratoRetentionBase,fixedEntryAmount,retentionSubtotal,resolveRetentionCalculationMode} from './retentionBreakdown';
import {resolvePaymentAllocations} from './paymentAllocations';
import {reconcileCalculatedDistrato} from './canonicalDistratoAllocation';
import {simulateInstallmentMaintenance} from './installmentMaintenance';
import {processPaymentSources} from './processPaymentSources';
import {paymentBudget} from './paymentBudget';
import {paymentDisplayTotals,operationalPaymentStatus,paymentRowState} from './paymentEntries';
import type {OfficialFormula} from '../services/officialFormulaSettings';
import type {SystemCalcSettings} from '../components/RulesAndCalcConfigView';

export const PROCESS_DIAGNOSTIC_TABS=[
 {id:'resumo',label:'Resumo e dados do cliente',source:'ProcessTask e src/components/ProcessOverviewTab.tsx'},
 {id:'distrato',label:'Distrato',source:'ProcessTask.distratoData e src/utils/processCalculations.ts'},
 {id:'acordo',label:'Acordo Jurídico',source:'ProcessTask.agreementData e src/components/AcordoJuridicoTab.tsx'},
 {id:'admin',label:'Cancelamento ADM',source:'ProcessTask.adminCancellationData e src/utils/financialSummary.ts'},
 {id:'revisao',label:'Revisão',source:'adminCancellationData.conferenceData e src/utils/reviewPendings.ts'},
 {id:'documentos',label:'Documentos',source:'ProcessTask.documents e src/components/ProcessDetailModal.tsx'},
 {id:'etapas',label:'Etapas, timers e histórico',source:'ProcessTask.history, timers, auditLogs e catálogo Stage'},
 {id:'comentarios',label:'Comentários',source:'ProcessTask.comments, generatedProcessComment e src/utils/officialProcessComment.ts'},
 {id:'pendencias',label:'Pendências',source:'ProcessTask.pendings e src/utils/reviewPendings.ts'},
 {id:'aprovacao',label:'Aprovação',source:'ProcessTask.approvals, approvalForwardedAt e src/utils/approvalForwardingPending.ts'},
 {id:'pagamento',label:'Pagamento',source:'ProcessTask.paymentEntries, paymentAllocations e src/components/ProcessPaymentEntries.tsx'},
 {id:'maintenance',label:'Manutenção de parcelas',source:'ProcessTask.installmentMaintenance e src/utils/installmentMaintenance.ts'},
] as const;
export type ProcessDiagnosticTabId=typeof PROCESS_DIAGNOSTIC_TABS[number]['id'];
export const isProcessDiagnosticTab=(id:string):id is ProcessDiagnosticTabId=>
 PROCESS_DIAGNOSTIC_TABS.some(tab=>tab.id===id);

/** Somente regras/padrões necessários ao diagnóstico, sem corpos de templates,
 * tokens, identidades de usuários, bancos ou dados cadastrados por terceiros. */
export type ProcessDiagnosticConfigurationSnapshot={
 origin:string;
 capturedAt:string;
 officialFormulas?:Pick<OfficialFormula,'id'|'steps'>[];
 calcSettings?:Pick<SystemCalcSettings,'defaultRetentionPercentage'|'defaultIptuAdminRate'|'maxInspectionDays'|'residualCentInstallmentRule'>;
 advancedRuleIds?:string[];
 advancedRules?:{id:string;left:string;operation:'+'|'-'|'*'|'/';right:string}[];
 customizedModelIds?:string[];
 activeCostTypeIds?:string[];
 activeCostTypes?:{id:string;group:'iptu'|'custas';calculationMode:'annual_proportional'|'integral'}[];
 };
type DiagnosticSection={id:ProcessDiagnosticTabId;label:string;source:string;rows:string[];checks:string[]};
const checked=(message:string)=>'[OK] '+message;
const review=(message:string)=>'[REVISAR] '+message;
const absent=(message:string)=>'[NÃO INFORMADO] '+message;
const field=(path:string,value:unknown):string=>{
 if(value===undefined)return path+' = [AUSENTE]';
 if(value===null)return path+' = [NULO]';
 if(typeof value==='number')return path+' = '+(Number.isFinite(value)?value:'[NÚMERO INVÁLIDO]');
 if(typeof value==='boolean')return path+' = '+(value?'SIM':'NÃO');
 if(typeof value==='string')return path+' = '+(value.trim()?value.slice(0,120):'[VAZIO]');
 return path+' = [ESTRUTURA COMPLEXA — CONSULTE O LOG COMPLETO AUTORIZADO]';
};
const num=(n:number|undefined)=>typeof n==='number'&&Number.isFinite(n)?formatBRL(n):'[AUSENTE]';
const ct=(n:number|undefined)=>typeof n==='number'&&Number.isFinite(n)?Math.round(n*100):undefined;
const statusCounts=(items:ReadonlyArray<{status?:string}>|undefined)=>
 (items||[]).reduce<Record<string,number>>((acc,item)=>{
  const status=(item.status||'não informado').slice(0,40);acc[status]=(acc[status]||0)+1;return acc;
 },{});
const pickDate=(value:string|undefined)=>{
 if(!value)return '[AUSENTE]';
 return /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?$/.test(value)&&Number.isFinite(Date.parse(value))
  ?value:'[DATA INVÁLIDA — CONTEÚDO OMITIDO]';
};
const checkPair=(label:string,left:number|undefined,right:number|undefined):string=>{
 const a=ct(left),b=ct(right);
 if(a===undefined||b===undefined)return absent(label+': fontes numéricas insuficientes; não comparar como zero');
 return a===b?checked(label+': centavos coincidem'):review(label+': origem '+num(left)+' versus cálculo '+num(right)+'; revisar regra/fonte');
};
const configLines=(config:ProcessDiagnosticConfigurationSnapshot|undefined,id:ProcessDiagnosticTabId,task:ProcessTask)=>{
 if(!config)return [
  '[CONFIGURAÇÃO NÃO CAPTURADA] Nenhum instantâneo das configurações do navegador foi fornecido.',
  'Revisar regras em src/utils/financialSummary.ts, src/utils/processCalculations.ts e parâmetros associados.',
 ];
 const lines=[
  'Origem da configuração: '+config.origin+' | capturada em '+config.capturedAt,
  'As configurações de navegador NÃO provam o que está publicado no Firestore ou configurado em outro dispositivo.',
 ];
 if(['distrato','acordo','admin','pagamento','maintenance'].includes(id)){
  const ids=id==='distrato'?['totalPaid','retention','debt','balance']:
   id==='admin'?['iptuProportional','iptuFee','iptuTotal','debt','balance']:
   id==='acordo'?['compensationBase','compensation','balance']:['debt','balance'];
  for(const key of ids){
   const formula=config.officialFormulas?.find(f=>f.id===key);
   lines.push('Fórmula oficial '+key+': '+(formula?formula.steps.map(step=>step.operator+' '+step.field).join(' | '):'[NÃO CAPTURADA]'));
  }
  if(config.calcSettings){
   lines.push('Padrão de retenção da configuração local: '+config.calcSettings.defaultRetentionPercentage+'% (não substitui a retenção cadastrada por processo)');
   lines.push('Padrão taxa ADM IPTU: '+config.calcSettings.defaultIptuAdminRate+'% (não substitui a taxa salva por processo)');
   lines.push('Resíduo de centavos: '+config.calcSettings.residualCentInstallmentRule);
  }
 }
 if(['admin','revisao'].includes(id)){
  lines.push('Tipos ativos de custas do catálogo local: '+(config.activeCostTypeIds?.join(', ')||'[NÃO CAPTURADO]'));
  for(const cost of config.activeCostTypes||[])lines.push(
   'Tipo de custa '+cost.id+' | grupo '+cost.group+' | modo '+cost.calculationMode);
  lines.push('IPTU divisor específico do processo: '+(task.adminCancellationData?.iptuYearDivisor??360));
  lines.push('IPTU taxa efetiva salva no processo: '+(task.adminCancellationData?.iptuAdminRate??'[AUSENTE]'));
 }
 if(id==='comentarios')lines.push('IDs dos modelos com personalização local: '+(config.customizedModelIds?.join(', ')||'[NENHUM IDENTIFICADO]'));
 if(id==='etapas'||id==='revisao')lines.push('Limite de vistoria configurado localmente: '+(config.calcSettings?.maxInspectionDays??'[NÃO CAPTURADO]')+' dias');
 if(id==='resumo'){
  lines.push('IDs das regras avançadas: '+(config.advancedRuleIds?.join(', ')||'[NENHUMA IDENTIFICADA]'));
  for(const rule of config.advancedRules||[])lines.push(
   'Regra avançada '+rule.id+': '+rule.left+' '+rule.operation+' '+rule.right);
 }
 return lines;
};

/** Seções 1:1 com as abas efetivas do detalhe do processo.
 * Sem nomes de titulares, CPF/CNPJ, conteúdo de comentários, documentos ou
 * pendências: apropriadas para anexar a um issue ou enviar ao editor de código.
 */
export function buildProcessTabSections(
 task:ProcessTask,stages:readonly Stage[]=[],config?:ProcessDiagnosticConfigurationSnapshot,observedAt=new Date()
):DiagnosticSection[]{
 const summary=buildFinancialSummary(task);
 const fiscal=administrativeChargeSummary(task.adminCancellationData||{});
 const district=task.distratoData;
 const effectiveDistrict=reconcileCalculatedDistrato(task)??district;
 const calc=effectiveDistrict?calculateDistratoTotals(effectiveDistrict):undefined;
 const admin=task.adminCancellationData;
 const alloc=resolvePaymentAllocations(task);
 const entries=task.paymentEntries||[];
 const paymentSources=processPaymentSources(task);
 const budget=paymentBudget(paymentSources,entries);
 const operational=paymentDisplayTotals(entries,observedAt,task.category);
 const linkedSource=(sourceId:string|undefined)=>sourceId?paymentSources.findIndex(s=>s.id===sourceId)+1:null;
 const invalidEntries=entries.filter(entry=>!Number.isSafeInteger(entry.amountCents)||entry.amountCents<0);
 const activeStage=stages.find(s=>s.id===task.currentStageId);
 const stageChecks=[
  activeStage?checked('Etapa atual corresponde ao catálogo carregado.'):absent('Etapa atual não localizada no catálogo fornecido; carregar etapas compartilhadas.'),
 ];
 const snapshot=[
 {id:'resumo' as const,rows:[
  field('ProcessTask.category',task.category),
  field('ProcessTask.processType',task.processType),
  field('ProcessTask.enterprise',task.enterprise),
  field('ProcessTask.processCalculationDate',task.processCalculationDate),
  'Campos personalizados cadastrados: '+Object.keys(task.customFields||{}).length+' (valores textuais omitidos no log técnico)',
  'CSV importado: '+(task.csvImport?'SIM; linha '+(task.csvImport.line??'[NÃO INFORMADA]'):'NÃO'),
  'Status financeiro: base '+num(summary.base)+' | provisionado '+num(summary.provisioned),
 ],checks:[
  task.processNumber?.trim()?checked('Número de processo registrado'):review('Número de processo não informado.'),
  task.clientId?.trim()?checked('Código de cliente presente (valor omitido)'):absent('Código de cliente ausente'),
 ]},
 {id:'distrato' as const,rows:[
  field('distratoData.totalPaidAmount',district?.totalPaidAmount),
  field('distratoData.calculatedRetentionAmount',district?.calculatedRetentionAmount),
  field('distratoData.retentionPercentage',district?.retentionPercentage),
  field('distratoData.retentionCalculationMode',district?.retentionCalculationMode??'auto'),
  'Retenções fixas adicionais: '+num(district?fixedEntryAmount(district.retentionEntries):undefined),
  'Base dos percentuais: '+num(district&&calc?(resolveRetentionCalculationMode(district)==='subtotal'?retentionSubtotal(distratoRetentionBase(district,calc.totalPaidAmount),district.retentionEntries):distratoRetentionBase(district,calc.totalPaidAmount)):undefined),
  field('distratoData.outstandingIptuAmount',district?.outstandingIptuAmount),
  field('distratoData.outstandingSaleCostsAmount',district?.outstandingSaleCostsAmount),
  field('distratoData.totalToReceive',district?.totalToReceive),
  'Total pago recalculado pelas regras: '+num(calc?.totalPaidAmount),
  'Retenção recalculada: '+num(calc?.calculatedRetentionAmount),
 ],checks:district&&calc?[
  checkPair('Total pago',district.totalPaidAmount,calc.totalPaidAmount),
  checkPair('Retenção',district.calculatedRetentionAmount,calc.calculatedRetentionAmount),
  checkPair('IPTU salvo versus fonte vigente',district.outstandingIptuAmount,effectiveDistrict?.outstandingIptuAmount),
  checkPair('Saldo líquido salvo versus cálculo após débitos',district.totalToReceive,calc.totalToReceive),
  checkPair('Débitos salvos versus cálculo',district.outstandingDebtAmount,calc.outstandingDebtAmount),
  checkPair('Saldo de origem do Distrato versus resumo atual',district.totalToReceive,summary.provisioned),
 ]:[absent('Tela de Distrato sem valores cadastrados para conferir')]},
 {id:'acordo' as const,rows:[
  field('agreementData.agreementAmount',task.agreementData?.agreementAmount),
  field('agreementData.netAmountToReceive',task.agreementData?.netAmountToReceive),
  'Parcelas judiciais informadas: '+(task.agreementData?.applicantInstallments?.length??0),
 ],checks:task.category==='Acordo Jurídico'?
  (task.agreementData?[checked('Dados do Acordo Jurídico presentes; conferir base e retenção contratual.')]:[absent('Acordo sem cadastro completo')]):
  [checked('Aba não aplicável à categoria atual, exceto quando houver dados de acordo')]},
 {id:'admin' as const,rows:[
  field('adminCancellationData.refundBaseAmount',admin?.refundBaseAmount),
  field('adminCancellationData.provisionedRefundAmount',admin?.provisionedRefundAmount),
  field('adminCancellationData.iptuPendingAmount',admin?.iptuPendingAmount),
  field('adminCancellationData.legacyIptuConfirmed',admin?.legacyIptuConfirmed),
  field('adminCancellationData.iptuAdminRate',admin?.iptuAdminRate),
  field('adminCancellationData.iptuYearDivisor',admin?.iptuYearDivisor),
  field('adminCancellationData.calculationDate',admin?.calculationDate),
  'IPTU com taxa calculado: '+num(fiscal.iptuAmount),
  'Divisão de responsabilidade: '+(fiscal.iptu.responsibilityConfirmed?'confirmada pelas datas':'datas pendentes ou inválidas'),
  'Receitas da ficha antes da taxa: '+num(fiscal.iptu.totalRevenueAmount)+' | Cliente: '+num(fiscal.iptu.clientAmount)+' | Empresa: '+num(fiscal.iptu.companyAmount),
  ...fiscal.iptu.itemResults.map(item=>'Receita '+item.description+' / '+item.year+' | Total: '+num(item.totalAmount)+' | Cliente: '+num(item.clientAmount)+' | Empresa: '+num(item.companyAmount)+' | Conferência em centavos: '+(Math.round(item.totalAmount*100)===Math.round(item.clientAmount*100)+Math.round(item.companyAmount*100)?'[OK]':'[DIVERGÊNCIA]')),
  'Custas calculadas: '+num(fiscal.costsAmount),
  'Descontos efetivos: '+num(summary.deductionsTotal),
  'Provisionado efetivo do Resumo: '+num(summary.provisioned),
  'Itens por exercício: '+(admin?.iptuRevenueItems?.length??0)+' | custas: '+(admin?.costRevenueItems?.length??0),
  'CSV original permanece: '+(admin?.importedFinancials?'SIM':'NÃO'),
 ],checks:[
  fiscal.unverifiedLegacyIptu?review('IPTU histórico sem exercício e sem confirmação; não atribuir automaticamente ao titular.'):checked('Nenhum IPTU histórico não confirmado identificado.'),
  ...(admin?.importedFinancials?[review('CSV importado é uma origem histórica, não deve ser reescrito para igualar valores de outro módulo.')]:[]),
  checkPair('Provisionado salvo versus resumo',admin?.provisionedRefundAmount,summary.provisioned),
 ]},
 {id:'revisao' as const,rows:[
  'Documentos conferidos: '+(admin?.conferenceData?.documents?.filter(x=>x.checked).length??0)+'/'+(admin?.conferenceData?.documents?.length??0),
  'Regras conferidas: '+(admin?.conferenceData?.rules?.filter(x=>x.checked).length??0)+'/'+(admin?.conferenceData?.rules?.length??0),
  'Bloqueios conferidos: '+(admin?.conferenceData?.clientBlocks?.filter(x=>x.checked).length??0)+'/'+(admin?.conferenceData?.clientBlocks?.length??0),
  'Pendências reabertas manualmente: '+(admin?.conferenceData?.reopenedPendingIds?.length??0),
 ],checks:admin?.conferenceData?[checked('Checklist da revisão presente; conferir dispensas, pendências reabertas e assinatura de confirmação.')]:[absent('Checklist da revisão ainda não cadastrado')]},
 {id:'documentos' as const,rows:[
  'Documentos anexados: '+(task.documents||[]).length,
  'Arquivos sem identificação: '+(task.documents||[]).filter(doc=>!doc.id).length,
  'Metadados de arquivos não são copiados para o log técnico.',
 ],checks:(task.documents||[]).every(d=>Boolean(d.id))?[checked('Identificadores de documentos presentes.')]:[review('Há documento sem ID; conferir vínculos/duplicidade')]},
 {id:'etapas' as const,rows:[
  field('currentStageId',task.currentStageId),
  'Etapa do catálogo atual: '+(activeStage?.name||'[NÃO IDENTIFICADA]'),
  field('currentStageStartedAt',task.currentStageStartedAt),
  field('currentStageDeadlineAt',task.currentStageDeadlineAt),
  'Movimentações históricas: '+(task.history||[]).length,
  'Timers registrados: '+(task.timers||[]).length,
  'Logs de auditoria: '+(task.auditLogs||[]).length,
  field('slaPause.totalPausedMs',task.slaPause?.totalPausedMs),
 ],checks:stageChecks},
 {id:'comentarios' as const,rows:[
  'Comentários no processo: '+(task.comments||[]).length,
  'Modelos financeiros gerados/salvos: '+Object.keys(task.generatedFinancialComments||{}).length,
  'Comentário oficial salvo: '+Boolean(task.generatedProcessComment),
  'Comentário de pagamento salvo: '+Boolean(task.generatedPaymentComment),
  'Edições manuais cadastradas: '+Object.keys(task.editedProcessComments||{}).length,
  'Textos originais omitidos no log técnico para evitar divulgação pessoal.',
 ],checks:[checked('Textos históricos não foram regenerados nem alterados pela exportação')]},
 {id:'pendencias' as const,rows:[
  'Pendências cadastradas: '+(task.pendings||[]).length,
  'Quantidade por situação: '+JSON.stringify(statusCounts(task.pendings)),
  'Descrições e nomes dos responsáveis omitidos.',
 ],checks:[checked('Status de pendência lido somente do registro salvo, sem inferir conclusão por nota')]},
 {id:'aprovacao' as const,rows:[
  'Decisões de aprovação registradas: '+(task.approvals||[]).length,
  'Encaminhamento informado: '+pickDate(task.approvalForwardedAt),
  'Campo data de encaminhamento tem origem manual, nunca no prazo calculado pelo SLA.',
 ],checks:[task.approvalForwardedAt?checked('Existe data/hora explícita de encaminhamento.'):absent('Sem data/hora de encaminhamento registrada')]},
 {id:'pagamento' as const,rows:[
  'Registro legado de pagamento: '+(task.payment?'SIM':'NÃO'),
  'Instante de recálculo: '+observedAt.toISOString(),
  'Funções de origem: processPaymentSources, paymentBudget, paymentDisplayTotals e paymentRowState. Valores em centavos.',
  'Totais recalculados: '+JSON.stringify({...budget,...operational}),
  'A baixa operacional por data não comprova quitação efetiva; excedente é indicador de conferência, não teto de lançamento.',
  ...paymentSources.map((source,index)=>{const linked=entries.map((entry,i)=>({entry,i})).filter(({entry})=>entry.sourceId===source.id);const allocated=linked.filter(({entry})=>entry.status!=='cancelado'&&Number.isSafeInteger(entry.amountCents)&&entry.amountCents>0).reduce((n,{entry})=>n+entry.amountCents,0);return 'Origem #'+(index+1)+': '+JSON.stringify({parcel:source.parcel,amountCents:source.amountCents,dueDate:pickDate(source.dueDate),referencePresent:!!source.processNumber,linkedRows:linked.map(({i})=>i+1),allocatedCents:allocated,balanceCents:source.amountCents-allocated});}),
  field('ProcessTask.paymentEntries.length',entries.length),
  ...entries.flatMap((entry,index)=>{
   const path='paymentEntries['+index+']';
   const status=['programado','pago','cancelado'].includes(entry.status)?entry.status:'[INVÁLIDO]';
   return [
    field(path+'.amountCents',entry.amountCents),
    field(path+'.status',status),
    path+'.plannedDate = '+pickDate(entry.plannedDate),
    path+'.paidDate = '+pickDate(entry.paidDate),
    path+'.updatedAt = '+pickDate(entry.updatedAt),
    field(path+'.sourceId presente',Boolean(entry.sourceId)),
    field(path+'.origem ordinal (0 = não localizada)',linkedSource(entry.sourceId)),
    field(path+'.situação visual recalculada',operationalPaymentStatus(entry,observedAt,task.category)),
    field(path+'.cor semântica recalculada',paymentRowState(entry,observedAt,task.category)),
    field(path+'.processNumber presente',Boolean(entry.processNumber)),
    field(path+'.proof presente',Boolean(entry.proof)),
    field(path+'.notes presente',Boolean(entry.notes)),
   ];
  }),
  'Data prevista de pagamento: '+pickDate(task.paymentDate),
  'Referência de pagamento presente: '+Boolean(task.paymentProcessNumber),
  ...(['iptu','costs','provisioned'] as const).flatMap(key=>[
   'paymentAllocations.'+key+'.amount = '+num(alloc[key]?.amount),
   'paymentAllocations.'+key+'.paymentDate = '+pickDate(alloc[key]?.paymentDate),
   'paymentAllocations.'+key+'.scheduleConfirmed = '+(alloc[key]?.scheduleConfirmed===true?'SIM':'NÃO'),
  ]),
 ],checks:[
  ...(['iptu','costs','provisioned'] as const).map((key,i)=>checkPair(
   'Planejado versus alocação calculada: '+key,alloc[key]?.amount,
   i===2?summary.provisioned:summary.allocationRows[i]?.amount
  )),
  ...(['iptu','costs','provisioned'] as const).flatMap((key,i)=>{
   const linked=entries.filter(e=>e.status!=='cancelado'&&(key==='provisioned'?e.sourceId==='provisioned'||/^refund:\d+$/.test(e.sourceId||''):e.sourceId===key));
   return linked.length?[checkPair('Registros de pagamento versus alocação vigente: '+key,linked.reduce((sum,e)=>sum+e.amountCents,0)/100,i===2?summary.provisioned:summary.allocationRows[i]?.amount)]:[];
  }),
  ...(invalidEntries.length?[review(invalidEntries.length+' lançamento(s) com valor em centavos inválido.')]:[]),
  checked('Data prevista não confirma pagamento nem baixa contábil.') ]},
 {id:'maintenance' as const,rows:[
  'Quantidade informada: '+(task.installmentMaintenance?.count??'[AUSENTE]'),
  'Montante da Manutenção: '+num(task.installmentMaintenance?.totalAmount),
  'Parcelas fixadas: '+Object.keys(task.installmentMaintenance?.fixedCents||{}).join(', '),
  ...(task.installmentMaintenance?.rows||[]).map(row=>
   'PARC. '+row.number+' = '+num(row.amountCents/100)+' | fixa: '+(row.isFixed?'SIM':'NÃO')),
 ],checks:(()=>{
  const data=task.installmentMaintenance;
  if(!data)return [absent('Não há manutenção de parcelas vinculada ao processo.')];
  try{
   const result=simulateInstallmentMaintenance(data.totalAmount,data.count,data.fixedCents);
   const same=result.rows.length===data.rows?.length&&result.rows.every((r,i)=>
    r.number===data.rows[i].number&&r.amountCents===data.rows[i].amountCents&&
    r.isFixed===data.rows[i].isFixed);
   return [
    same?checked('Todas as parcelas em centavos conferem com a distribuição recalculada.'):
     review('Linhas salvas divergem do cálculo. Não substituir sem revisão do usuário.'),
    checkPair('Montante da Manutenção versus base do Resumo',
     data.totalAmount,summary.base),
   ];
  }catch(e){return [review('Manutenção inválida: '+(e instanceof Error?e.message:'erro de validação'))];}
 })()},
 ];
 return snapshot.filter(item=>item.id!=='acordo'||task.category==='Acordo Jurídico'||Boolean(task.agreementData))
  .map(item=>{
   const source=PROCESS_DIAGNOSTIC_TABS.find(tab=>tab.id===item.id)!;
   return {...item,label:source.label,source:source.source,
    rows:[...item.rows,'CONFIGURAÇÕES APLICÁVEIS:',...configLines(config,item.id,task)],
    checks:item.checks,
   };
  });
}
export function renderProcessTabDiagnostics(
 task:ProcessTask,stages:readonly Stage[]=[],
 config?:ProcessDiagnosticConfigurationSnapshot,selectedTab?:ProcessDiagnosticTabId,observedAt=new Date()
):string{
 const sections=buildProcessTabSections(task,stages,config,observedAt)
  .filter(s=>!selectedTab||selectedTab===s.id);
 return sections.flatMap((section,index)=>[
  '========== '+(index+1)+'. ABA: '+section.label+' ['+section.id+'] ==========',
  'Fonte técnica: '+section.source,
  ...section.rows,
  'VALIDAÇÕES E DIVERGÊNCIAS:',
  ...section.checks,
  '',
 ]).join('\n');
}
