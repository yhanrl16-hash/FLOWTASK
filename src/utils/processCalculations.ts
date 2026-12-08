import {validPaymentDay} from './paymentEntries';
import {totalRetentionPercent,fixedEntryAmount,distratoRetentionBase,distratoFruition,retentionSubtotal,resolveRetentionCalculationMode} from './retentionBreakdown';
import { evaluateOfficialFormula } from '../services/officialFormulaSettings';
import {
  InstallmentSimulation,
  DistratoScreenData,
  AdministrativeCancellationData,
  SettlementAgreementData,
} from '../types';

/**
 * Calcula a simulação de parcelas mensais a partir de uma data inicial.
 * Se a divisão não for exata, os centavos residuais são ajustados na última parcela.
 */
export function calculateInstallmentsSchedule(
  totalAmount: number,
  installmentsCount: number,
  firstDueDate: string,
  beneficiaryType: 'Requerente' | 'Advogado' = 'Requerente'
): {
  baseInstallmentAmount: number;
  lastInstallmentAmount: number;
  schedule: InstallmentSimulation[];
} {
  const count = installmentsCount;
  const total = Math.max(0, Number(totalAmount) || 0);

  if (!Number.isFinite(total)||total <= 0 || !Number.isInteger(count)||count <= 0||count>240||!validPaymentDay(firstDueDate)) {
    return {
      baseInstallmentAmount: 0,
      lastInstallmentAmount: 0,
      schedule: [],
    };
  }

  // Divide com duas casas decimais arredondadas para baixo
  const baseAmount = Math.floor((total / count) * 100) / 100;
  // A última parcela absorve todo o resíduo para garantir soma 100% exata
  const sumOtherInstallments = baseAmount * (count - 1);
  const lastAmount = Number((total - sumOtherInstallments).toFixed(2));

  const schedule: InstallmentSimulation[] = [];

  // Nunca gerar vencimento presumido: a data civil já foi validada.
  const initialDate = new Date(firstDueDate+'T00:00:00Z');

  const initialDay = initialDate.getUTCDate();
  const initialMonth = initialDate.getUTCMonth();
  const initialYear = initialDate.getUTCFullYear();

  for (let i = 0; i < count; i++) {
    // Incrementa mês a mês preservando o dia de vencimento (ajustando fim do mês se necessário)
    const targetMonth = initialMonth + i;
    const dateObj = new Date(Date.UTC(initialYear, targetMonth, 1));
    const maxDaysInMonth = new Date(Date.UTC(initialYear, targetMonth + 1, 0)).getUTCDate();
    const resolvedDay = Math.min(initialDay, maxDaysInMonth);
    dateObj.setUTCDate(resolvedDay);

    const dateStr = dateObj.toISOString().split('T')[0];
    const isLast = i === count - 1;
    const instAmount = isLast ? lastAmount : baseAmount;

    schedule.push({
      number: i + 1,
      dueDate: dateStr,
      amount: instAmount,
      status: 'Pendente',
      beneficiaryType,
    });
  }

  return {
    baseInstallmentAmount: baseAmount,
    lastInstallmentAmount: lastAmount,
    schedule,
  };
}

/**
 * Validação da Data de Vistoria:
 * (Data de hoje - Data que foi tirada a foto)
 * Se >= 30 dias considerada VENCIDA!
 */
export function validateInspectionPhotoDate(
  photoDateStr: string,
  referenceDate: Date = new Date()
): {
  status: 'valida' | 'vencida';
  daysSincePhoto: number;
  daysRemaining: number;
  isExpired: boolean;
  message: string;
} {
  if (!photoDateStr) {
    return {
      status: 'vencida',
      daysSincePhoto: 0,
      daysRemaining: 0,
      isExpired: true,
      message: 'Foto da vistoria não informada (Pendente)',
    };
  }

  const photoDate = new Date(photoDateStr);
  if (isNaN(photoDate.getTime())) {
    return {
      status: 'vencida',
      daysSincePhoto: 0,
      daysRemaining: 0,
      isExpired: true,
      message: 'Data da vistoria inválida',
    };
  }

  // Calcula diferença de dias
  const diffMs = referenceDate.getTime() - photoDate.getTime();
  const daysSincePhoto = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  const isExpired = daysSincePhoto >= 30;
  const daysRemaining = Math.max(0, 30 - daysSincePhoto);

  return {
    status: isExpired ? 'vencida' : 'valida',
    daysSincePhoto,
    daysRemaining,
    isExpired,
    message: isExpired
      ? `Vistoria Vencida! Foto tirada há ${daysSincePhoto} dias (Limite: 30 dias). Exige nova vistoria.`
      : `Vistoria Válida! Foto tirada há ${daysSincePhoto} dias (Restam ${daysRemaining} dias de validade).`,
  };
}

/**
 * Cálculos da Tela de Distrato:
 * Valor Pago = Principal + Juros + Correção + Acréscimo - Desconto + Cessão
 * Retenção = Valor Pago * (X / 100)
 * Total a Receber / Restituir = Valor Pago - Retenção
 */
/** Zero explícito, não ausência de dados. Inclui retenções fixas, adicionais e fruição. */
export function hasExplicitZeroRetention(data:Partial<DistratoScreenData>,effectiveRetention?:number):boolean{
 const fixed=data.retentionMode==='fixed';
 const declared=fixed?data.fixedRetentionAmount===0:data.retentionPercentage===0;
 if(!declared&&data.calculatedRetentionAmount!==0)return false;
 if(fixed&&data.fixedRetentionAmount!==0)return false;
 if(!fixed&&(!Number.isFinite(totalRetentionPercent(data.retentionPercentage??0,data.retentionEntries))||totalRetentionPercent(data.retentionPercentage??0,data.retentionEntries)!==0||fixedEntryAmount(data.retentionEntries)!==0))return false;
 if(distratoFruition(data)!==0)return false;
 const effective=effectiveRetention??data.calculatedRetentionAmount;
 return effective===undefined?declared:Number.isFinite(effective)&&Math.round(effective*100)===0;
}
export function calculateDistratoTotals(
  data: Partial<DistratoScreenData>
): {
  totalPaidAmount: number;
  calculatedRetentionAmount: number;
  totalToReceive: number;
  outstandingDebtAmount: number;
  balanceDueAmount: number;
} {
  const principal = Number(data.paidPrincipalAmount) || 0;
  const interest = Number(data.contractInterestAmount) || 0;
  const correction = Number(data.monetaryCorrectionAmount) || 0;
  const addition = Number(data.additionAmount) || 0;
  const discount = Number(data.discountAmount) || 0;
  const cession = Number(data.assignmentOfRightsAmount) || 0;
  const retentionPct = totalRetentionPercent(data.retentionPercentage??0,data.retentionEntries);
  if(data.retentionMode!=='fixed'&&!Number.isFinite(retentionPct))throw new Error('Retenção inválida: soma dos percentuais deve ser de 0% a 100%.');

  const totalPaid = Math.max(0, evaluateOfficialFormula('totalPaid', { principal, interest, correction, addition, discount, cession }) ?? 0);
  const retentionBase=distratoRetentionBase(data,totalPaid);
  const fixedEntries=fixedEntryAmount(data.retentionEntries);
  const percentageBase=resolveRetentionCalculationMode(data)==='subtotal'?retentionSubtotal(retentionBase,data.retentionEntries):retentionBase;
  const percentageValue=data.retentionMode==='fixed'?0:resolveRetentionCalculationMode(data)==='subtotal'?Math.round(percentageBase*retentionPct+1e-8)/100:(evaluateOfficialFormula('retention', { totalPaid:retentionBase, retentionFraction: retentionPct / 100 }) ?? 0);
  const contractualRetention = data.retentionMode==='fixed'
    ? Math.round(Math.min(retentionBase,Math.max(0,Number(data.fixedRetentionAmount)||0))*100)/100
    : fixedEntries===0?percentageValue:Math.round((percentageValue+fixedEntries)*100)/100;
  // Keep the canonical aggregate inclusive of fruition for allocation and refund consumers.
  const retentionVal=data.bilateralRetention?Math.round((contractualRetention+distratoFruition(data))*100)/100:contractualRetention;
  const iptu = Math.max(0, Number(data.outstandingIptuAmount) || 0);
  const saleCosts = Math.max(0, Number(data.outstandingSaleCostsAmount) || 0);
  const noRetention=hasExplicitZeroRetention(data,retentionVal);
  // Sem retenção, os débitos são informativos: não diminuem a restituição.
  const outstandingDebtAmount = noRetention?0:evaluateOfficialFormula('debt', { iptu, saleCosts }) ?? 0;
  const balance = noRetention?totalPaid:evaluateOfficialFormula('balance', { totalPaid, retention: retentionVal, debt: outstandingDebtAmount }) ?? 0;
  const toReceive = Math.max(0, balance);
  const balanceDueAmount = Math.max(0, -balance);

  return {
    totalPaidAmount: Number(totalPaid.toFixed(2)),
    calculatedRetentionAmount: retentionVal,
    totalToReceive: toReceive,
    outstandingDebtAmount,
    balanceDueAmount,
  };
}

/** Sugere a retenção principal para um saldo líquido exato em centavos. */
export function calculateRetentionForTarget(
  data: Partial<DistratoScreenData>,
  target: number,
): {percentage:number;retentionAmount:number;balance:number}|null {
  if(!Number.isFinite(target)||target<0||data.retentionMode==='fixed')return null;
  const base={...data,retentionPercentage:0,retentionEntries:[]};
  const totals=calculateDistratoTotals(base);
  const retentionBase=distratoRetentionBase(data,totals.totalPaidAmount);
  if(totals.totalPaidAmount<=0||retentionBase<=0)return null;
  const cents=(value:number)=>Math.round(value*100);
  const wanted=cents(target);
  const additional=totalRetentionPercent(0,data.retentionEntries);
  const percentageBase=resolveRetentionCalculationMode(data)==='subtotal'?retentionSubtotal(retentionBase,data.retentionEntries):retentionBase;
  if(percentageBase<=0)return null;
  const totalPercentage=(cents(totals.totalPaidAmount)-cents(evaluateOfficialFormula('debt',{iptu:Math.max(0,Number(data.outstandingIptuAmount)||0),saleCosts:Math.max(0,Number(data.outstandingSaleCostsAmount)||0)})??0)-cents(fixedEntryAmount(data.retentionEntries))-cents(distratoFruition(data))-wanted)/cents(percentageBase)*100;
  const percentage=Math.max(0,totalPercentage-additional);
  if(!Number.isFinite(totalRetentionPercent(percentage,data.retentionEntries)))return null;
  const result=calculateDistratoTotals({...data,retentionPercentage:percentage});
  if(cents(result.totalToReceive)!==wanted||cents(result.balanceDueAmount)>0)return null;
  // Para saldo zero, também confira o saldo assinado quando a fórmula arredonda em centavos.
  return {percentage,retentionAmount:result.calculatedRetentionAmount,balance:result.totalToReceive};
}

/**
 * Cálculos de IPTU Administrativo e Proporcional
 */
export function calculateAdministrativeIptu(
  baseValue: number,
  adminRatePct: number,
  proportionalMonths: number
): {
  proportionalIptu: number;
  adminFeeAmount: number;
  totalPendingAmount: number;
} {
  const base = Math.max(0, Number(baseValue) || 0);
  const rate = Math.max(0, Number(adminRatePct) || 0);
  const months = Math.max(0, Number(proportionalMonths) || 0);

  // Proporcional aos meses do ano (base / 12 * meses)
  const propIptu = Number(((base / 12) * months).toFixed(2));
  // Taxa administrativa sobre o valor proporcional
  const adminFee = Number(((propIptu * rate) / 100).toFixed(2));
  const total = Number((propIptu + adminFee).toFixed(2));

  return {
    proportionalIptu: propIptu,
    adminFeeAmount: adminFee,
    totalPendingAmount: total,
  };
}

/**
 * Regra de Indenização:
 * "quanto a indenização é o valor total da tela de distrato+aditivo se esse valor somado
 * nao for suficiente para o valor acordo significa que é a indenização"
 * Se (Tela de Distrato + Aditivo) < Valor do Acordo -> Indenização = Valor Acordo - (Tela Distrato + Aditivo)
 */
export function calculateCompensationAmount(
  agreementAmount: number,
  distratoTotalToReceive: number,
  addendumAmount: number = 0
): {
  distratoPlusAddendum: number;
  isCompensationTriggered: boolean;
  compensationAmount: number;
} {
  const agreement = Math.max(0, Number(agreementAmount) || 0);
  const distratoPlusAdd = Math.max(0, evaluateOfficialFormula('compensationBase', { refund: Number(distratoTotalToReceive) || 0, addendum: Number(addendumAmount) || 0 }) ?? 0);
  const diff = evaluateOfficialFormula('compensation', { agreement, base: distratoPlusAdd }) ?? 0;
  const isCompensationTriggered = diff > 0.01;
  const compensationAmount = isCompensationTriggered ? Number(diff.toFixed(2)) : 0;

  return {
    distratoPlusAddendum: Number(distratoPlusAdd.toFixed(2)),
    isCompensationTriggered,
    compensationAmount,
  };
}

/**
 * Formata moeda BRL
 */
export function formatBRL(value: number): string {
  if (value === undefined || value === null || isNaN(value)) {
    return 'R$ 0,00';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

/**
 * Regra: "O VALOR PROPORCIONAL DEVE SER CONSIDERADO O DIA INICIAL DO ANO VIGENTE E A DATA DE CALCULO FORNECIDA"
 * Calcula o proporcional do ano considerando o dia inicial do ano vigente (01/01/ANO)
 * e a data de cálculo fornecida.
 */
export function calculateProportionalFromDates(
  calcDateInput: string | Date = new Date(),
  annualBaseValue: number = 0,
  adminRatePct: number = 10
): {
  startOfYearFormatted: string; // "01/01/AAAA"
  calcDateFormatted: string; // "DD/MM/AAAA"
  year: number;
  daysElapsed: number; // Dias corridos entre 01/01 e a data fornecida
  totalDaysInYear: number; // Base comercial fixa: 360
  proportionalMonths: number; // Equivalente em meses (daysElapsed / totalDaysInYear * 12)
  fractionOfYear: number; // daysElapsed / totalDaysInYear
  proportionalAmount: number; // (annualBaseValue / totalDaysInYear) * daysElapsed
  adminFeeAmount: number; // Taxa administrativa sobre o proporcional
  totalPendingAmount: number; // Proporcional + Taxa administrativa
} {
  // Datas civis em UTC evitam diferenças de horário de verão e de fuso.
  const input = calcDateInput instanceof Date
    ? `${calcDateInput.getFullYear()}-${String(calcDateInput.getMonth() + 1).padStart(2, '0')}-${String(calcDateInput.getDate()).padStart(2, '0')}`
    : calcDateInput.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    throw new Error('Informe uma data de cancelamento válida (AAAA-MM-DD).');
  }
  const [year, month, day] = input.split('-').map(Number);
  const dateUtc = new Date(Date.UTC(year, month - 1, day));
  if (dateUtc.getUTCFullYear() !== year || dateUtc.getUTCMonth() !== month - 1 || dateUtc.getUTCDate() !== day) {
    throw new Error('Data de cancelamento inválida.');
  }
  const totalDaysInYear = 360;
  const daysElapsed = Math.floor((dateUtc.getTime() - Date.UTC(year, 0, 1)) / 86400000) + 1;
  const validCalcDate = dateUtc;

  const fractionOfYear = daysElapsed / totalDaysInYear;
  const proportionalMonths = Number(((fractionOfYear) * 12).toFixed(1));

  const base = Math.max(0, Number(annualBaseValue) || 0);
  const rate = Math.max(0, Number(adminRatePct) || 0);

  const propAmount = Math.max(0, evaluateOfficialFormula('iptuProportional', { annualBase: base, yearDays: totalDaysInYear, elapsedDays: daysElapsed }) ?? 0);
  const adminFee = Math.max(0, evaluateOfficialFormula('iptuFee', { proportional: propAmount, rateFraction: rate / 100 }) ?? 0);
  const total = Math.max(0, evaluateOfficialFormula('iptuTotal', { proportional: propAmount, fee: adminFee }) ?? 0);

  const pad = (n: number) => String(n).padStart(2, '0');
  const startOfYearFormatted = `01/01/${year}`;
  const calcDateFormatted = `${pad(validCalcDate.getUTCDate())}/${pad(validCalcDate.getUTCMonth() + 1)}/${year}`;

  return {
    startOfYearFormatted,
    calcDateFormatted,
    year,
    daysElapsed,
    totalDaysInYear,
    proportionalMonths,
    fractionOfYear,
    proportionalAmount: propAmount,
    adminFeeAmount: adminFee,
    totalPendingAmount: total,
  };
}



/** Composição judicial: o aditivo recompõe o nominal pago, não o acordo. */
export function calculateJudicialAgreementComposition(nominalPaid:number|undefined,subtotal:number|undefined,agreement:number|undefined){
 if(typeof nominalPaid!=='number'||typeof subtotal!=='number'||typeof agreement!=='number'||![nominalPaid,subtotal,agreement].every(v=>Number.isFinite(v)&&v>=0))return undefined;
 const nominal=Math.round(nominalPaid*100),refund=Math.round(subtotal*100),target=Math.round(agreement*100);
 const addendum=Math.max(0,nominal-refund);
 const base=refund+addendum;
 return {nominalPaid:nominal/100,subtotal:refund/100,addendumAmount:addendum/100,baseAmount:base/100,compensationAmount:Math.max(0,target-base)/100,shortfallAmount:Math.max(0,base-target)/100};
}
