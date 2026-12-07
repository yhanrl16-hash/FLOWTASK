import {classifyMunicipalRevenue, MUNICIPAL_REVENUE_COLUMNS} from './iptuRevenueMatrix';
import {compactJudicialCommentLines} from './judicialCommentFormatting';
import {taskNameWithSale} from './processIdentity';
import {confirmedMaintenanceGroups} from './confirmedMaintenanceGroups';
import {activeImportedFinancials} from './importedFinancials';
import type {ProcessTask,InstallmentSimulation} from '../types';
import {administrativeChargeSummary} from './administrativeCharges';
import {buildFinancialSummary} from './financialSummary';
import {confirmedDistratoCommentValues} from './distratoCommentValues';
import {confirmedImportedDistratoAllocation} from './confirmedImportedDistratoAllocation';
import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';
import {resolveMaintenanceFinancialAllocation} from './maintenanceAdminSynchronization';

/** Official standardized narratives only; this module does not alter accounting calculations. */
const money=(value:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value).replace(/\u00a0/g,' ');
const amount=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const positive=(v:unknown):v is number=>amount(v)&&Math.round(v*100)>0;
const upper=(v:string|undefined)=>v?.trim().toLocaleUpperCase('pt-BR')||'';
const dateBR=(value:string|undefined)=>{
 if(!value)return '';
 const match=/^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
 return match?`${match[3]}/${match[2]}/${match[1]}`:value.trim();
};
const cleanPart=(value:string|undefined,prefix:string)=>upper(value).replace(new RegExp(`^(?:${prefix})\\s*`,'i'),'').trim();
const property=(task:ProcessTask)=>{
 const quadra=cleanPart(task.quadra,'QUADRA|QD\\.?');
 const lote=cleanPart(task.lote,'LOTE|LT\\.?');
 const subdivision=upper(task.sublote||task.adminCancellationData?.sublote||task.agreementData?.sublote);
 const lot=upper(task.loteamento||task.enterprise).replace(/^LOTEAMENTO\s+/,'');
 const parts=[
  upper(task.clientId)&&`ID DO CLIENTE: ${upper(task.clientId)}`,
  upper(task.clientName),quadra&&`QUADRA ${quadra}`,lote&&`LOTE ${lote}`,
  subdivision,lot&&`LOTEAMENTO ${lot}`
 ].filter(Boolean);
 return parts.length?parts.join(' - ')+'.':'';
};
/** Cabeçalho cadastral separado do corpo editável. Mantém o identificador
 * tributário curto dentro do bloco de IPTU, que não é o título da tarefa. */
export function officialCommentIdentity(task:ProcessTask):string{
 return task.category==='Acordo Jurídico'?judicialTaskIdentity(task):task.category==='Distrato Bilateral'?taskNameWithSale(task):property(task)||taskNameWithSale(task);
}
const legacyJudicialIdentity=(task:ProcessTask)=>{
 const quadra=cleanPart(task.quadra,'QUADRA|QD\\.?');
 const lote=cleanPart(task.lote,'LOTE|LT\\.?');
 const identification=[upper(task.clientId)&&`ID: ${upper(task.clientId)}`,upper(task.clientName),
  [quadra&&`QD ${quadra}`,lote&&`LT ${lote}`].filter(Boolean).join(' '),
  upper(task.companySpe||task.enterprise||task.loteamento)].filter(Boolean).join(' - ');
 return identification;
};
export function judicialTaskIdentity(task:ProcessTask):string{
 const name=taskNameWithSale(task);
 const identity=/^ID\s*:/i.test(name)?name:legacyJudicialIdentity(task)||name;
 const company=upper(task.companySpe);
 return company&&!upper(identity).includes(company)?identity+' – '+company:identity;
}
const identityKey=(value:string)=>value.trim().replace(/\s+/g,' ').replace(/\.$/,'').toLocaleUpperCase('pt-BR');
/** Remove somente linhas que correspondem à identificação completa conhecida.
 * Não modifica texto financeiro, referências fiscais ou comentários publicados. */
const pendingHeading=/\bPEND[ÊE]NCIAS\s+IDENTIFICADAS\s*:/i;
const reasonHeading='MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE:';

function withoutPendingReviewBlock(text:string):string{
 const match=pendingHeading.exec(text);
 if(!match)return text;
 const prefix=text.slice(0,match.index).trimEnd();
 if(!prefix.endsWith(reasonHeading))return prefix;
 return prefix.slice(0,-reasonHeading.length).trimEnd();
}

export function bilateralTerminationReason(task:ProcessTask):string{
 return upper(task.adminCancellationData?.terminationReason).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\.+$/,'').trim();
}
const bilateralReasonLine=(task:ProcessTask)=>reasonHeading+' '+(bilateralTerminationReason(task)||'NAO INFORMADO — PREENCHER NO SISTEMA.');
export function officialCommentBody(task:ProcessTask,text:string):string{
 const candidates=[property(task),legacyJudicialIdentity(task),taskNameWithSale(task),judicialTaskIdentity(task)].filter(Boolean);
 // Não remover nomes genéricos de tarefas ou linhas de prosa sem identificação.
 const known=new Set(candidates.filter(line=>/^(?:ID(?: DO CLIENTE)?\s*:)/i.test(line)).map(identityKey));
 const body=withoutPendingReviewBlock(text).split(/\r?\n/).filter(line=>!known.has(identityKey(line))).join('\n').trim();
 if(task.category==='Acordo Jurídico'&&body){
  const withoutFooter=body.split(/\r?\n/).filter(line=>!/^MOTIVO DO CANCELAMENTO (?:RELATADO PELO CLIENTE:|N[ÃA]O INFORMADO)/i.test(line.trim())).join('\n').trimEnd();
  return compactJudicialCommentLines([withoutFooter,judicialReasonLine(task),judicialTaskIdentity(task)].filter(Boolean).join('\n'));
 }
 return task.category==='Distrato Bilateral'&&body?body.split(/\r?\n/).filter(line=>!/^MOTIVO DO CANCELAMENTO (?:RELATADO PELO CLIENTE:|N[ÃA]O INFORMADO)/i.test(line.trim())).join('\n').trimEnd()+'\n\n'+bilateralReasonLine(task)+'\n\n'+taskNameWithSale(task):body;
}

const propertyShort=(task:ProcessTask)=>{
 const quadra=cleanPart(task.quadra,'QUADRA|QD\\.?');
 const lote=cleanPart(task.lote,'LOTE|LT\\.?');
 return [upper(task.clientId)&&`ID CLIENTE: ${upper(task.clientId)}`,quadra&&`QUADRA ${quadra}`,lote&&`LOTE ${lote}`].filter(Boolean).join(' ');
};
function formatTaxReferences(references: ReadonlySet<string>): string {
 const years = new Set<number>();
 const labels: string[] = [];
 for(const reference of references){
  if(/^\d{4}(?:\s*[,;]\s*\d{4})*$/.test(reference)){
   for(const year of reference.split(/[,;]/))years.add(Number(year));
  }else{
   labels.push(reference);
  }
 }
 const intervals: Array<{start:number;end:number}> = [];
 for(const year of [...years].sort((a,b)=>a-b)){
  const last=intervals.at(-1);
  if(last&&year===last.end+1)last.end=year;
  else intervals.push({start:year,end:year});
 }
 return [...intervals.map(({start,end})=>start===end?String(start):`${start} A ${end}`),...labels].sort().join(', ');
}

function taxPeriods(task:ProcessTask):string {
 const a=task.adminCancellationData;
 if(!a)return '';
 const rows=a.iptuRevenueItems||[];
 const charges=administrativeChargeSummary(a);
 const labels=new Map(MUNICIPAL_REVENUE_COLUMNS.map(({kind,label})=>[kind,label]));
 const periods=new Map<string,Set<string>>();
 const add=(label:string,value:string|undefined)=>{
  const period=upper(value).replace(/^(?:REF\.?\s+|DE\s+)+/,'');
  if(!label||!period)return;
  const references=periods.get(label)??new Set<string>();
  references.add(period);
  periods.set(label,references);
 };
 rows.forEach((row,index)=>{
  if(!positive(charges.iptu.itemResults[index]?.calculatedAmount))return;
  if(row.costTypeId==='iptu-cost'||/^CUSTAS? (?:DE |DO )?IPTU\b/i.test(row.description||''))return;
  const kind=classifyMunicipalRevenue(row);
  const label=kind?labels.get(kind)||'':upper(row.description);
  const legacyPeriod=kind==='iptu'?a.iptuYearsDescription:kind==='lixo'?a.wasteFeeYearsDescription:undefined;
  add(label,row.period?.trim()||(Number.isInteger(row.year)?String(row.year):legacyPeriod));
 });
 if(!rows.length&&positive(charges.iptuAmount))add('IPTU',a.iptuYearsDescription);
 if(!periods.has('LIXO')&&positive(a.wasteFeeProportionalAmount))add('LIXO',a.wasteFeeYearsDescription);
 for(const row of a.additionalRevenues||[]){
  if(!positive(row.amount))continue;
  add(upper(row.description),row.period);
 }
 return [...periods].map(([label,references])=>
  `DÉBITOS DE ${label} REF. ${formatTaxReferences(references)}`).join('\n');
}
const hasFinancialInput=(task:ProcessTask):boolean=>{
 const a=task.adminCancellationData,d=task.distratoData;
 return a?.refundBaseAmount!==undefined||a?.provisionedAmount!==undefined||
 Boolean(a?.refundDeductions?.length)||d?.totalToReceive!==undefined||
 d?.paidPrincipalAmount!==undefined;
};
const refundable=(task:ProcessTask):number|undefined=>{
 const a=task.adminCancellationData;
 const imported=activeImportedFinancials(a||{});
 if(imported)return imported.provisioned===undefined?undefined:Math.max(0,Math.round(imported.provisioned*100)/100);
 // This field is the ALREADY CALCULATED final refund. Never subtract taxes/costs again.
 if(amount(a?.provisionedRefundAmount))return Math.max(0,Math.round(a.provisionedRefundAmount*100)/100);
 if(hasFinancialInput(task))return buildFinancialSummary(task).provisioned;
 return undefined;
};
/** Para comentários, aceitar o saldo líquido da Tela de Distrato quando as três
 * alocações de pagamento SALVAS conferem com ela, centavo a centavo.
 * Isso impede que uma base administrativa legada reapareça como PROVISIONADO,
 * sem alterar as parcelas, os cálculos ou os dados persistidos.
 */
function synchronizedDistratoRefund(task:ProcessTask):number|undefined{
 if(task.category!=='Distrato Unilateral')return undefined;
 const verified=confirmedDistratoCommentValues(task);
 const allocations=task.paymentAllocations;
 if(!verified||!allocations)return undefined;
 const same=(value:number|undefined,expected:number)=>
  amount(value)&&Math.round(value*100)===Math.round(expected*100);
 return same(allocations.iptu?.amount,verified.iptu)&&
  same(allocations.costs?.amount,verified.costs)&&
  same(allocations.provisioned?.amount,verified.provisioned)
  ?verified.provisioned:undefined;
}
function construction(task:ProcessTask){
 const value=task.agreementData?.hasConstruction??task.adminCancellationData?.hasConstruction;
 return typeof value==='boolean'?(value?'LOTE COM CONSTRUÇÃO.':'LOTE SEM CONSTRUÇÃO.'):'';
}
function iptuPayment(task:ProcessTask){
 const a=task.agreementData||task.adminCancellationData;
 if(typeof a?.hasIptuPayment!=='boolean')return '';
 if(a.hasIptuPayment){
  const value=a.iptuPaymentAmount;
  return positive(value)?`PARA ESSE DISTRATO HAVERA PAGAMENTO DE IPTU NO VALOR DE ${money(value)}.`:
   'PARA ESSE DISTRATO HAVERA PAGAMENTO DE IPTU.';
 }
 return 'PARA ESSE DISTRATO NAO HAVERA PAGAMENTO DE IPTU.';
}
export function judicialTerminationReason(task:ProcessTask):string{
 const value=task.agreementData?.terminationReason?.trim()||task.adminCancellationData?.terminationReason?.trim()||Object.entries(task.customFields||{}).find(([key])=>key.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase()==='MOTIVO DO DISTRATO')?.[1]||'';
 return upper(withoutPendingReviewBlock(value.replace(/(?:&#x20;|&#32;|&nbsp;)/gi,' '))).replace(/^MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE:\s*/i,'').replace(/\.+$/,'').trim();
}
const judicialReasonLine=(task:ProcessTask)=>judicialTerminationReason(task)?reasonHeading+' '+judicialTerminationReason(task)+'.':'MOTIVO DO CANCELAMENTO NÃO INFORMADO.';
const validRows=(rows:InstallmentSimulation[]|undefined)=>rows?.filter(r=>positive(r.amount)&&r.number>0)||[];
function rowsText(rows:InstallmentSimulation[],count:number,regular:number|undefined,due:string|undefined){
 if(rows.length){
  const parts=rows.map(r=>`PARCELA ${r.number} DE ${money(r.amount)}${r.dueDate?` COM VENCIMENTO EM ${dateBR(r.dueDate)}`:''}`);
  return parts.join('; ')+'.';
 }
 if(count>0&&positive(regular)){
  return `${count} ${count===1?'PARCELA':'PARCELAS'} DE ${money(regular)}${due?` COM VENCIMENTO INICIAL EM ${dateBR(due)}`:''}.`;
 }
 if(count>0&&due)return `${count} PARCELAS COM PRIMEIRO VENCIMENTO EM ${dateBR(due)}.`;
 return '';
}
export function generateOfficialAdministrativeComment(task:ProcessTask):string {
 const a=task.adminCancellationData,parts:string[]=[];
 parts.push('CONTRATO CANCELADO ADMINISTRATIVAMENTE (INADIMPLENCIA)');
 // A data da foto não confirma que o arquivo está no sistema.
 const photoRecord=task.customFields?.['Foto da vistoria no sistema'];
 const hasPhoto=photoRecord==='Sim'?true:photoRecord==='Não'?false:a?.hasInspectionPhoto;
 if(typeof hasPhoto==='boolean')parts.push(`POSSUI VISTORIA COM FOTO - ${hasPhoto?'SIM':'NAO'}`);
 if(typeof a?.hasImprovements==='boolean'||typeof a?.hasConstruction==='boolean')
  parts.push(`POSSUI BENFEITORIA - ${(a?.hasImprovements??a?.hasConstruction)?'SIM':'NAO'}`);
 // Use the same accounting snapshot as the installment breakdown. A stored
 // provisionedRefundAmount may be stale after changing costs or municipal fees.
 const imported=activeImportedFinancials(a||{});
 const canonical=canonicalDistratoAllocation(task);
 const maintenanceLinked=canonical?undefined:resolveMaintenanceFinancialAllocation(task);
 const importedDistrato=canonical||maintenanceLinked?undefined:confirmedImportedDistratoAllocation(task);
 const financial=a?buildFinancialSummary(task):undefined;
 const distratoValues=financial?.reconciledCosts.length?undefined:confirmedDistratoCommentValues(task);
 const hasBase=a?.refundBaseAmount!==undefined||
   task.distratoData?.totalToReceive!==undefined||
   a?.provisionedAmount!==undefined||
   task.agreementData?.netAmountToReceive!==undefined;
 // No comentário, PROVISIONADO é exclusivamente o saldo financeiro calculado
 // após os abatimentos, não um saldo legado do distrato que diverge do resumo.
 // Se o CSV tem uma composição do Distrato matematicamente fechada, a
 // restituição do texto deve ser o saldo FINAL dessa composição, não o
 // provisionado antigo importado que ignorava o IPTU do próprio Distrato.
 // Preservar valores importados originais e indicar a divergência no quadro.
 const rawRefund=canonical?.provisioned??(maintenanceLinked?maintenanceLinked.refundCents/100:undefined)??synchronizedDistratoRefund(task)??importedDistrato?.provisioned??(hasBase?(financial?.provisioned??refundable(task)):
  imported?.provisioned??refundable(task));
 const refund=amount(rawRefund)?Math.max(0,Math.round(rawRefund*100)/100):rawRefund;
 if(amount(refund))parts.push(`CLIENTE TEM VALOR A SER RESTITUIDO: ${Math.round(refund*100)>0?'SIM':'NAO'}`);
 if(a?.defaultingSinceDate)parts.push(`CLIENTE INADIMPLENTE DESDE: ${dateBR(a.defaultingSinceDate)}`);
 const period=taxPeriods(task);
 if(period)parts.push(period);
 const short=propertyShort(task);
 if(short)parts.push(short);
 const subdivision=upper(task.sublote||a?.sublote),lot=upper(task.loteamento||task.enterprise).replace(/^LOTEAMENTO\s+/,'');
 if(lot)parts.push(`LOTEAMENTO ${lot}${subdivision?` (${subdivision})`:''}`);
 // O comentário CAPYS/oficial descreve os fatos e valores; não inclui o status/etapa do processo.
 const charges=a?administrativeChargeSummary(a):undefined;
 // Fora da conciliação de CSV, a linha CUSTAS espelha SOMENTE a
 // alocação de custas do demonstrativo financeiro. Para CSV conciliado,
 // corresponde à 1ª parcela da Tela de Distrato, sem inventar centavos.
 // Não somar novamente taxa administrativa de IPTU (já na 1ª parcela),
 // despesas do grupo tributário nem receitas avulsas: isso inventava um
 // valor diferente daquele calculado e salvo no processo.
 // Em importações confirmadas, preservar exatamente o valor informado,
 // inclusive quando estiver ausente. Em processos apenas com Tela de
 // Distrato, usar a fonte confirmada somente quando não houver alocação.
 const secondInstallmentCosts=financial?.allocationRows.find(row=>row.number===2)?.amount;
 const costs=(canonical?task.distratoData?.outstandingSaleCostsAmount:undefined)??canonical?.costs??(maintenanceLinked?maintenanceLinked.costsCents/100:undefined)??importedDistrato?.costs??(imported?imported.costs:
  amount(secondInstallmentCosts)?secondInstallmentCosts:distratoValues?.costs);
 // O valor "Custas de IPTU" lançado na ficha tributária não comprova
 // IPTU em aberto, portanto segue separado da verificação do principal.
 const iptuCostCents=imported?0:(charges?.iptu.itemResults||[]).reduce((sum,item)=>
  sum+(item.costTypeId==='iptu-cost'||/^CUSTAS? (?:DE |DO )?IPTU\b/i.test(item.description||'')
   ?Math.round(item.calculatedAmount*100):0),0);
 const iptuAdminFeeCents=imported?0:Math.round((charges?.iptu.adminFeeAmount||0)*100);
 // Fora do CSV conciliado, IPTU espelha a alocação tributária do resumo.
 // No distrato importado conciliado, a 2ª parcela exibe IPTU da Tela de
 // Distrato com saldo final conferido em centavos.
 // Essa alocação já considera encargos confirmados, sem somar a taxa novamente.
 // Não substituir pelo IPTU sem taxa nem pelo valor legado da Tela de Distrato.
 const firstInstallmentIptu=financial?.allocationRows.find(row=>row.number===1)?.amount;
 // Uma ficha que contém somente "custas de IPTU" não comprova IPTU em
 // aberto. Não transformar essa custa em tributo, mesmo se o demonstrativo
 // legado a houver incluído indevidamente na primeira alocação.
 const confirmedTaxPrincipalCents=Math.max(0,
  Math.round((charges?.iptuAmount||0)*100)-iptuCostCents-iptuAdminFeeCents);
 const openIptu=(canonical?task.distratoData?.outstandingIptuAmount:undefined)??canonical?.iptu??(maintenanceLinked?maintenanceLinked.iptuCents/100:undefined)??importedDistrato?.iptu??(amount(firstInstallmentIptu)
  ?confirmedTaxPrincipalCents>0?Math.max(0,Math.round(firstInstallmentIptu*100))/100:0
  :distratoValues?.iptu??confirmedTaxPrincipalCents/100);
 // Uma primeira parcela administrativa igual a zero não prova inexistência
 // de IPTU quando a Tela de Distrato já possui saldo internamente conciliado.
 // Identificar a origem divergente, SEM transformar o legado em débito validado.
 const sourceIptuNeedsReview=!canonical&&!imported&&!positive(openIptu)&&positive(distratoValues?.iptu);

 const registeredOtherCents=(a?.additionalRevenues||[]).reduce((sum,item)=>
  sum+(!item.discountFromRefund?Math.round(Math.max(0,Number.isFinite(item.amount)?item.amount:0)*100):0),0);
 // O comentário de restituição usa o valor a devolver, nunca um saldo contábil negativo.
 const provisionedForComment=amount(refund)?Math.max(0,Math.round(refund*100)/100):undefined;
 const valueLines=[
  positive(costs)?`CUSTAS: ${money(costs)}`:'',
  positive(openIptu)?`IPTU EM ABERTO: ${money(openIptu)}`:
   sourceIptuNeedsReview?`IPTU INFORMADO NA TELA DE DISTRATO: ${money(distratoValues!.iptu)} (PENDENTE DE CONFERÊNCIA FINANCEIRA)`:
   'PARA ESSE DISTRATO NÃO HÁ IPTU EM ABERTO.',
  registeredOtherCents>0?`OUTRAS RECEITAS: ${money(registeredOtherCents/100)} (VALOR REGISTRADO, SEM DESCONTO)`:'',
  canonical&&financial?.uncoveredCharges&&financial.uncoveredCharges.total>0?'ABATIMENTOS LIMITADOS AO SALDO: IPTU '+money(canonical.iptu)+'; CUSTAS '+money(canonical.costs)+'; NÃO COBERTO '+money(financial.uncoveredCharges.total):'',
  amount(refund)?`PROVISIONADO: ${money(provisionedForComment!)}`:imported?.provisionedStatus?`PROVISIONADO: ${imported.provisionedStatus}`:''
 ].filter(Boolean);
 if(valueLines.length)parts.push('VALORES',...valueLines);
 return parts.join('\n');
}
/** Texto editado e salvo é autoritativo: NÃO recalcular, completar nem reformatar.
 * Sem edição salva, manter a atualização automática dos dados financeiros.
 */
export function resolveOfficialProcessComment(task:ProcessTask,generated:string):string {
 if(task.generatedProcessComment !== undefined) return withoutPendingReviewBlock(task.generatedProcessComment);
 return withAdministrativeDefaultingDate(task,synchronizeAdministrativeCommentFinancials(task,withoutPendingReviewBlock(generated)));
}

/** Refresh only monetary lines in an older saved official comment. Preserve manual prose. */
export function synchronizeAdministrativeCommentFinancials(task:ProcessTask,text:string):string {
 if(task.category!=='Distrato Unilateral'||!text.trim())return text;
 const official=generateOfficialAdministrativeComment(task);
 const isMoneyLine=(line:string)=>/^(?:(?:CUSTAS|IPTU EM ABERTO|IPTU E LIXO(?:\s+REF[^:]*)?|OUTRAS RECEITAS|ABATIMENTOS LIMITADOS AO SALDO|PROVISIONADO)\s*:|PARA ESSE DISTRATO NÃO HÁ IPTU EM ABERTO\.?$)/i.test(line.trim());
 const moneyLines=official.split('\n').filter(isMoneyLine);
 const oldLines=text.split('\n').filter(line=>!isMoneyLine(line));
 if(!moneyLines.length)return oldLines.join('\n').trimEnd();
 const ix=oldLines.findIndex(line=>line.trim().toUpperCase()==='VALORES');
 if(ix<0)oldLines.push('VALORES',...moneyLines);
 else oldLines.splice(ix+1,0,...moneyLines);
 return oldLines.join('\n').trimEnd();
}

/** Agrupa apenas valores iguais com vencimentos mensais consecutivos reais. */
function judicialRowsText(rows:InstallmentSimulation[],count:number,regular:number|undefined,due:string|undefined,numbered=false){
 if(!rows.length)return rowsText(rows,count,regular,due);
 const sorted=[...rows].sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.number-b.number);
 const monthIndex=(date:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date);return m?Number(m[1])*12+Number(m[2])-1:NaN;};
 const groups:InstallmentSimulation[][]=[];
 for(const row of sorted){
  const group=groups.find(g=>Math.round(g[0].amount*100)===Math.round(row.amount*100)&&
   Boolean(g[0].dueDate&&row.dueDate)&&row.dueDate.slice(8)===g[0].dueDate.slice(8)&&
   monthIndex(row.dueDate)===monthIndex(g[0].dueDate)+g.length);
  if(group)group.push(row);else groups.push([row]);
 }
 return groups.map(g=>{
  const first=g[0];
  const prefix=g.length>1?String(g.length).padStart(2,'0')+' PARCELAS':numbered?'PARCELA '+first.number:'01 PARCELA';
  return prefix+' DE '+money(first.amount)+(first.dueDate?', COM VENCIMENTO EM '+dateBR(first.dueDate):', COM VENCIMENTO NÃO INFORMADO')+
   (g.length>1?' E AS DEMAIS PARCELAS NO MESMO DIA DOS MESES SUBSEQUENTES':'');
 }).join(';\n\n')+'.';
}
export function generateOfficialJudicialComment(task:ProcessTask):string {
 const a=task.agreementData;
 const lines=['AUTORIZADO CANCELAMENTO DESTE CONTRATO - CONFORME ACORDO JUDICIAL.'];
 if(!a)return compactJudicialCommentLines([...lines,judicialReasonLine(task),judicialTaskIdentity(task)].join('\n'));
 const gross=amount(a.agreementAmount)?a.agreementAmount:undefined;
 const withheld=positive(a.iptuWithheldAmount)?a.iptuWithheldAmount:undefined;
 const legalFees=positive(a.lawyerFeesAmount)?a.lawyerFeesAmount:undefined;
 const otherDiscounts=positive(a.agreementDiscountTotal)?a.agreementDiscountTotal:0;
 const net=amount(a.netAmountToReceive)?a.netAmountToReceive:
  amount(gross)?Math.max(0,Math.round((gross-otherDiscounts-(withheld||0)-(a.lawyerFeesIncludedInAgreement?(legalFees||0):0))*100)/100):undefined;
 const grossText=amount(gross)?(a.lawyerFeesIncludedInAgreement&&legalFees?`O VALOR TOTAL DO ACORDO É DE ${money(gross)}.`:`O CLIENTE POSSUI ${money(gross)} A SEREM RESTITUIDOS.`):'VALOR DO ACORDO NÃO INFORMADO.';
 const retention=withheld?`DESSE MONTANTE, FOI RETIDO O VALOR DE ${money(withheld)}${a.iptuPeriod?`, REFERENTE AO IPTU DE ${upper(a.iptuPeriod)}`:''}, JA QUITADO PELA EMPRESA.`:'DESSE MONTANTE, NÃO HOUVE RETENÇÃO DE IPTU.';
 lines.push(grossText+' '+retention);
 if(otherDiscounts>0)lines.push(`DESCONTOS ADICIONAIS DO ACORDO: ${money(otherDiscounts)}.`);
 if(a.lawyerFeesIncludedInAgreement&&legalFees)lines.push(`DO MONTANTE DO ACORDO, ${money(legalFees)} DESTINAM-SE A HONORÁRIOS ADVOCATÍCIOS.`);
 const applicant=validRows(a.applicantInstallments);
 const count=applicant.length||a.installmentsCount||0;
 const installment=judicialRowsText(applicant,count,a.installmentAmount,a.firstDueDate,true);
 if(amount(net)){
  const netText=`DESSA FORMA, O VALOR LÍQUIDO A SER DEVOLVIDO AO CLIENTE É DE ${money(net)}`;
  lines.push(installment&&net>0&&count>0?`${netText}, A SER PAGO EM ${String(count).padStart(2,'0')} ${count===1?'PARCELA':'PARCELAS'}, SENDO:`:`${netText}.`);
  if(installment&&net>0&&count>0)lines.push(installment);
 }else lines.push('VALOR LÍQUIDO A SER DEVOLVIDO AO CLIENTE NÃO INFORMADO.');
 if(legalFees){
  const lawyer=validRows(a.lawyerInstallments);
  const lawyerCount=lawyer.length||a.lawyerInstallmentsCount||0;
  lines.push('PARA ESSE DISTRATO HAVERA PAGAMENTO DE HONORARIOS ADVOCATICIOS'+(lawyerCount>0?`, A SER PAGO EM ${String(lawyerCount).padStart(2,'0')} ${lawyerCount===1?'PARCELA':'PARCELAS'}, SENDO:`:'.'));
  const feeText=judicialRowsText(lawyer,lawyerCount,a.lawyerInstallmentAmount||(lawyerCount===1?legalFees:undefined),a.lawyerFirstDueDate,true);
  if(feeText)lines.push(feeText);else lines.push(`HONORARIOS: ${money(legalFees)}.`);
 }else lines.push('PARA ESSE DISTRATO NÃO HAVERÁ PAGAMENTO DE HONORÁRIOS ADVOCATÍCIOS.');

 lines.push(construction(task)||'SITUAÇÃO DA CONSTRUÇÃO NÃO INFORMADA.');
 lines.push(iptuPayment(task)||'PAGAMENTO DE IPTU NÃO INFORMADO.');
 lines.push(judicialReasonLine(task));
 lines.push(judicialTaskIdentity(task));
 return compactJudicialCommentLines(lines.join('\n'));
}
export function generateOfficialBilateralComment(task:ProcessTask):string {
 const refund=refundable(task),lines=['AUTORIZADO CANCELAMENTO DESTE CONTRATO.'];
 const structure=construction(task);
 if(structure)lines.push(structure.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\.$/,''));
 if(amount(refund)){
  lines.push(refund<=0?'NAO HA VALORES PARA SEREM RESTITUIDOS.':
   `CLIENTE TEM ${money(refund)} A SER RESTITUIDO.`);
 }
 const tax=iptuPayment(task);
 if(tax)lines.push(tax);
 lines.push(bilateralReasonLine(task));
 lines.push(taskNameWithSale(task));
 return lines.filter(Boolean).join('\n\n');
}
/** Acrescenta a data conhecida; omite somente o aviso de dado ausente, sem reescrever fatos salvos. */
export function withAdministrativeDefaultingDate(task:ProcessTask, text:string):string {
 if(task.category!=='Distrato Unilateral')return text;
 const raw=task.adminCancellationData?.defaultingSinceDate?.trim();
 if(!raw)return text.replace(/^CLIENTE INADIMPLENTE DESDE: N[ÃA]O INFORMAD[^\r\n]*(?:\r?\n)?/gm,'').trim();
 const line=`CLIENTE INADIMPLENTE DESDE: ${dateBR(raw)}`;
 const existing=/^CLIENTE INADIMPLENTE DESDE:[^\r\n]*/m;
 if(existing.test(text))return text.replace(existing,line);
 const marker=/^(CLIENTE TEM VALOR A SER RESTITUIDO:[^\r\n]*)(\r?\n)/m;
 if(marker.test(text))return text.replace(marker,(_full:string,first:string,nl:string)=>first+nl+line+nl);
 return text.trimEnd()+'\n'+line;
}

export function generateOfficialProcessComment(task:ProcessTask):string {
 const original=task.category==='Acordo Jurídico'?generateOfficialJudicialComment(task):task.category==='Distrato Bilateral'?generateOfficialBilateralComment(task):generateOfficialAdministrativeComment(task);
 const groups=confirmedMaintenanceGroups(task);
 if(!groups.length)return original;
 const details=groups.map(g=>{
  const rows:InstallmentSimulation[]=g.simulation.rows.map(r=>({number:r.number,amount:r.amountCents/100,dueDate:g.dueDates?.[r.number]||(r.number===1?g.firstDueDate:'')}));
  return upper(g.recipient)+' — '+upper(g.purpose)+': '+money(g.simulation.totalAmount)+'.\n'+judicialRowsText(rows,rows.length,undefined,undefined,true);
 });
 const combined=original+'\n\nCRONOGRAMA DE MANUTENÇÃO CONFIRMADO (DISCRIMINAÇÃO DO PLANEJAMENTO; NÃO SOMAR NOVAMENTE AO ACORDO):\n\n'+details.join('\n\n');
 return task.category==='Acordo Jurídico'?officialCommentBody(task,combined):combined;
}
