import type {AdministrativeCancellationData,DistratoScreenData,SettlementAgreementData,ProcessCategory} from '../types';
import {administrativeChargeSummary} from './administrativeCharges';
import {calculateDistratoTotals} from './processCalculations';
import {getAdministrativeRefund} from './refundDeductions';
import {allowedCostItems} from '../services/formCatalog';

export type FinancialSummarySource={category:ProcessCategory;distratoData?:Partial<DistratoScreenData>;agreementData?:Partial<SettlementAgreementData>;adminCancellationData?:Partial<AdministrativeCancellationData>};
export const FINANCIAL_SUMMARY_RULES=[
 {id:'paid',title:'Total pago',formula:'Principal + juros + correção + acréscimos − descontos concedidos + cessão de direitos.',detail:'O resumo utiliza os totais gravados no processo. As operações oficiais personalizadas continuam disponíveis em Configurar Cálculos e Textos.'},
 {id:'retention',title:'Retenção de 0% a 100%',formula:'Retenção = total pago × percentual ÷ 100.',detail:'Arredondamento em centavos; 100% de retenção deixa zero nessa base de restituição, antes dos demais lançamentos.'},
 {id:'base',title:'Base do distrato',formula:'Base informada no cancelamento; se ausente, valor a restituir da tela de distrato.',detail:'A retenção e os débitos já incluídos nessa base não são descontados novamente. No acordo jurídico, usa-se o valor líquido do acordo.'},
 {id:'days',title:'Período inclusivo do IPTU',formula:'Dias = (data de cálculo − 01/01 do mesmo ano) + 1.',detail:'A data inicial é automática. O divisor é editável e salvo por processo: padrão 360 dias, podendo ser 365, 366 ou outro número positivo. A contagem mantém os dias corridos inclusivos; não converte meses em 30 dias. Dias editáveis atualizam a data: 01/01 + (dias − 1); editar a data atualiza a contagem. Valores fora do exercício são rejeitados. Sem data de cálculo, somente receitas marcadas deixam de gerar proporcional; as não marcadas continuam integrais.'},
 {id:'years',title:'Receitas por exercício',formula:'Somente receita marcada com Usar data de cálculo: ano de cálculo = valor anual × dias corridos inclusivos ÷ divisor informado. Demais receitas: integral.',detail:'Extratos anteriores são editáveis na tabela; o exercício da linha é fixo e os totais são recalculados ao informar o valor. Custas ficam no quadro próprio do processo. Nas linhas marcadas, anos anteriores são integrais e exercícios posteriores ao cálculo não são somados. Nas não marcadas, soma-se o valor integral informado. O tipo e o modo gravados na linha prevalecem sobre alterações futuras do catálogo.'},
 {id:'fees',title:'Custas integrais',formula:'Custas de IPTU e demais linhas configuradas como integrais: soma dos valores informados.',detail:'Custas integrais não usam a fração anual. Notificação via cartório, carta de cobrança ADM e demais custas ficam em grupo separado do IPTU.'},
 {id:'admin-fee',title:'Taxa administrativa do grupo IPTU',formula:'Taxa = soma calculada do grupo IPTU × taxa administrativa ÷ 100.',detail:'O total do grupo é a soma das linhas calculadas mais essa taxa; a taxa aparece separadamente no resumo.'},
 {id:'groups',title:'Subtotais por receita',formula:'Subtotal da receita = soma dos seus lançamentos em centavos.',detail:'O total registrado inclui receitas e custas de todos os grupos. Registrar uma receita não autoriza seu desconto automático na restituição.'},
 {id:'deductions',title:'Descontos efetivos',formula:'Abatimentos = parcelas a descontar + outras receitas marcadas para desconto.',detail:'Receitas indicadas como somente registro não reduzem o Provisionado. Não lance a mesma despesa na parcela e na receita marcada para desconto.'},
 {id:'provisioned',title:'Provisionado — valor a devolver',formula:'Provisionado = base do distrato − abatimentos efetivos.',detail:'É a última linha do resumo. Não é o valor bruto nem o valor retido. Saldo negativo exige revisão antes de salvar; não representa devolução negativa ao cliente.'},
 {id:'rounding',title:'Centavos e última parcela',formula:'As somas e subtrações da restituição usam centavos inteiros.',detail:'Na divisão de restituições, a última parcela absorve o resíduo de centavos, conforme a rotina de parcelamento.'},
 {id:'bilateral',title:'Vistoria e cadastro',formula:'Distrato bilateral não inclui vistoria.',detail:'Tipos de custas, opções e campos extras são configuráveis. Campos extras são opcionais; desativar um item do catálogo preserva os valores já registrados.'},
] as const;
export type SummaryReceipt={label:string;period:string;amount:number;deduct:boolean};
export type SummaryGroup={key:string;label:string;amount:number;deducted:number;items:SummaryReceipt[]};
const number=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:0;
const cents=(v:number)=>Math.round(v*100);
export function buildFinancialSummary(source:FinancialSummarySource){
 const d=source.distratoData||{};const original=source.adminCancellationData||{};
 const admin={...original,costRevenueItems:allowedCostItems(original.costRevenueItems||[],source.category),iptuRevenueItems:allowedCostItems(original.iptuRevenueItems||[],source.category)};
 const fiscal=administrativeChargeSummary(admin);
 const refund=getAdministrativeRefund({...source,adminCancellationData:admin});
 const totals=calculateDistratoTotals(d);
 const totalPaid=d.totalPaidAmount??totals.totalPaidAmount;
 const retained=d.calculatedRetentionAmount??totals.calculatedRetentionAmount;
 const payments=[{label:'Principal',amount:number(d.paidPrincipalAmount)},{label:'Juros contratuais',amount:number(d.contractInterestAmount)},{label:'Correção monetária',amount:number(d.monetaryCorrectionAmount)},{label:'Acréscimos',amount:number(d.additionAmount)},{label:'Descontos concedidos',amount:-number(d.discountAmount)},{label:'Cessão de direitos',amount:number(d.assignmentOfRightsAmount)}];
 const groups=new Map<string,SummaryGroup>();
 const add=(key:string,label:string,item:SummaryReceipt)=>{const g=groups.get(key)||{key,label,amount:0,deducted:0,items:[]};g.items.push(item);g.amount=(cents(g.amount)+cents(item.amount))/100;if(item.deduct)g.deducted=(cents(g.deducted)+cents(item.amount))/100;groups.set(key,g);};
 if(admin.iptuRevenueItems?.length){for(const item of fiscal.iptu.itemResults)add('iptu:'+(item.costTypeId||item.description||'iptu'),item.description||'IPTU / receita',{label:item.description||'Receita sem descrição',period:[item.period,item.year,item.future?'Exercício futuro não somado':item.isProportional?`Proporcional: ${fiscal.iptu.daysElapsed}/${fiscal.iptu.calculationYearDays} dias (divisor informado)`:'Integral'].filter(Boolean).join(' · '),amount:item.calculatedAmount,deduct:false});}
 else if(fiscal.iptuAmount!==0)add('iptu:base','IPTU',{label:'IPTU (base anual / registro existente)',period:admin.calculationDate?`${fiscal.iptu.startOfYearFormatted} a ${fiscal.iptu.calcDateFormatted}`:'Período não informado',amount:admin.calculationDate?fiscal.iptu.proportionalAmount:fiscal.iptuAmount,deduct:false});
 if((admin.calculationDate||admin.iptuRevenueItems?.length)&&fiscal.iptu.adminFeeAmount!==0)add('iptu:admin','Taxa administrativa de IPTU',{label:'Taxa administrativa',period:`${number(admin.iptuAdminRate)}%`,amount:fiscal.iptu.adminFeeAmount,deduct:false});
 if(number(admin.iptuCostsAmount)!==0)add('iptu:cost','Custas de IPTU (base)',{label:'Custas de IPTU informadas',period:'Valor integral',amount:number(admin.iptuCostsAmount),deduct:false});
 if(number(admin.cartorioCostsAmount)!==0)add('cost:base','Custas de cartório (base)',{label:'Custas de cartório informadas',period:'Valor integral',amount:number(admin.cartorioCostsAmount),deduct:false});
 for(const item of admin.costRevenueItems||[])add('cost:'+(item.costTypeId||item.description||'outros'),item.description||'Outra custa',{label:item.description||'Custa sem descrição',period:item.period||'Período não informado',amount:item.amount,deduct:false});
 if(number(admin.wasteFeeProportionalAmount)!==0)add('waste','Taxa de lixo',{label:'Taxa de lixo',period:'Valor registrado / proporcional informado',amount:number(admin.wasteFeeProportionalAmount),deduct:false});
 for(const item of admin.additionalRevenues||[])add('other:'+(item.costTypeId||item.description||'outros'),item.description||'Outra receita',{label:item.description||'Receita sem descrição',period:item.period||'Período não informado',amount:item.amount,deduct:item.discountFromRefund});
 const revenueGroups=[...groups.values()];const recordedTotal=revenueGroups.reduce((sum,g)=>sum+cents(g.amount),0)/100;
 return{payments,totalPaid,retained,retentionPercentage:number(d.retentionPercentage),base:refund.base,revenueGroups,recordedTotal,discountedRevenueTotal:revenueGroups.reduce((sum,g)=>sum+cents(g.deducted),0)/100,installments:admin.refundDeductions||[],deductionsTotal:refund.deductionsTotal,provisioned:refund.finalAmount,finalDueDate:admin.refundFinalDueDate||'',period:fiscal.iptu};
}
