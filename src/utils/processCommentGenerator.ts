import {buildFinancialSummary} from './financialSummary';
import { administrativeChargeSummary } from './administrativeCharges';
import { getAdministrativeRefund } from './refundDeductions';
import { ProcessTask } from '../types';

/**
 * Converte número inteiro menor que 1.000.000 para texto por extenso (PT-BR)
 */
function integerToWordsPT(n: number): string {
  const unidades = [
    '', 'UM', 'DOIS', 'TRÊS', 'QUATRO', 'CINCO', 'SEIS', 'SETE', 'OITO', 'NOVE',
    'DEZ', 'ONZE', 'DOZE', 'TREZE', 'QUATORZE', 'QUINZE', 'DEZESSEIS', 'DEZESSETE', 'DEZOITO', 'DEZENOVE'
  ];
  const dezenas = [
    '', '', 'VINTE', 'TRINTA', 'QUARENTA', 'CINQUENTA', 'SESSENTA', 'SETENTA', 'OITENTA', 'NOVENTA'
  ];
  const centenas = [
    '', 'CENTO', 'DUZENTOS', 'TREZENTOS', 'QUATROCENTOS', 'QUINHENTOS', 'SEISCENTOS', 'SETECENTOS', 'OITOCENTOS', 'NOVECENTOS'
  ];

  if (n === 0) return 'ZERO';
  if (n === 100) return 'CEM';

  const parts: string[] = [];

  // Milhares
  if (n >= 1000) {
    const milhares = Math.floor(n / 1000);
    n %= 1000;
    if (milhares === 1) {
      parts.push('MIL');
    } else {
      parts.push(`${integerToWordsPT(milhares)} MIL`);
    }
  }

  // Centenas
  if (n >= 100) {
    if (n === 100) {
      parts.push('CEM');
      n = 0;
    } else {
      const c = Math.floor(n / 100);
      parts.push(centenas[c]);
      n %= 100;
    }
  }

  // Dezenas e Unidades
  if (n > 0) {
    if (n < 20) {
      parts.push(unidades[n]);
    } else {
      const d = Math.floor(n / 10);
      const u = n % 10;
      if (u > 0) {
        parts.push(`${dezenas[d]} E ${unidades[u]}`);
      } else {
        parts.push(dezenas[d]);
      }
    }
  }

  return parts.join(' E ');
}

/**
 * Converte valor em Reais (BRL) para extenso completo (ex: SETE MIL SEISCENTOS E NOVENTA E NOVE REAIS E QUINZE CENTAVOS)
 */
export function currencyInWordsBRL(value: number): string {
  const rounded = Math.round(Math.abs(value) * 100) / 100;
  const inteiros = Math.floor(rounded);
  const centavos = Math.round((rounded - inteiros) * 100);

  const parts: string[] = [];

  if (inteiros > 0) {
    const extensoReais = integerToWordsPT(inteiros);
    parts.push(`${extensoReais} ${inteiros === 1 ? 'REAL' : 'REAIS'}`);
  }

  if (centavos > 0) {
    const extensoCentavos = integerToWordsPT(centavos);
    parts.push(`${extensoCentavos} ${centavos === 1 ? 'CENTAVO' : 'CENTAVOS'}`);
  }

  if (parts.length === 0) {
    return 'ZERO REAIS';
  }

  return parts.join(' E ');
}

/**
 * Converte número de parcelas para extenso em parênteses: 4 -> 4 (QUATRO)
 */
export function countWithWord(count: number): string {
  const c = Math.max(1, count || 1);
  const extenso = integerToWordsPT(c);
  return `${c} (${extenso})`;
}

/**
 * Formata moeda BRL com R$
 */
export function formatBRLCurrency(val: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(val || 0);
}

/**
 * Formata valor decimal simples BRL (sem R$)
 */
export function formatDecimalBRL(val: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val || 0);
}

/**
 * Formata data ISO para DD/MM/AAAA
 */
export function formatDateBR(dateStr?: string): string {
  if (!dateStr) return '';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

/**
 * Normaliza nome de loteamento (evita duplicar "LOTEAMENTO" caso já venha na string)
 */
export function cleanLoteamento(name: string): string {
  let res = (name || '').trim().toUpperCase();
  if (res.startsWith('LOTEAMENTO ')) {
    res = res.replace(/^LOTEAMENTO\s+/, '');
  }
  return res || 'LOTEAMENTO';
}

/**
 * Gera o Comentário Oficial de Cancelamento Administrativo (Inadimplência)
 * Conforme o padrão corporativo, extraído ESTRITAMENTE dos dados de CADA processo:
 * 
 * CONTRATO CANCELADO ADMINISTRATIVAMENTE (INADIMPLENCIA)
 * POSSUI VISTORIA COM FOTO - SIM / NAO
 * POSSUI BENFEITORIA - SIM / NAO
 * CLIENTE TEM VALOR A SER RESTITUIDO: SIM / NAO
 * CLIENTE INADIMPLENTE DESDE: DD/MM/AAAA
 * TAXA DE IPTU DE ... E TAXA DE LIXO DE ...
 * ID CLIENTE: ... QUADRA ... LOTE ...
 * LOTEAMENTO ... (...)
 * PROCESSO ENCAMINHADO PARA CONFERENCIA E APROVACAO
 * VALORES
 * CUSTAS: R$ ...
 * PROVISIONADO: R$ ... A SEREM RESTITUIDOS. DESSE MONTANTE, FOI RETIDO O VALOR DE R$ ..., A SER PAGO EM ... PARCELAS, SENDO:
 * ... PARCELAS DE R$ ... COM VENCIMENTO EM ...
 * LOTE COM/SEM CONSTRUÇÃO.
 * PARA ESSE DISTRATO NAO HAVERA PAGAMENTO DE IPTU. / HAVERA PAGAMENTO DE IPTU NO VALOR DE R$ ...
 * MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: ...
 * ID DO CLIENTE: ... - NOME - QUADRA ... LOTE ... - SUBLOTE - LOTEAMENTO ...
 */
export function generateAdminCancellationComment(task: ProcessTask): string {
  const admin = task.adminCancellationData;
  const distrato = task.distratoData;
  const agreement = task.agreementData;

  // Vistoria com foto
  const hasPhoto = task.category !== 'Distrato Bilateral' && (admin?.hasInspectionPhoto !== undefined
    ? admin.hasInspectionPhoto
    : (admin?.inspectionStatus === 'valida' || Boolean(admin?.inspectionPhotoDate)));

  // Benfeitorias
  const hasImprovements = admin?.hasImprovements !== undefined
    ? admin.hasImprovements
    : Boolean(admin?.hasConstruction);

  // Valores Provisionados e Retenção
  const provisionedVal = admin?.provisionedAmount !== undefined
    ? admin.provisionedAmount
    : (distrato?.totalPaidAmount || 0);

  const retainedVal = admin?.retainedAmount !== undefined
    ? admin.retainedAmount
    : (distrato?.calculatedRetentionAmount || agreement?.compensationAmount || 0);

  const refund = getAdministrativeRefund(task);
  const toReceive = refund.finalAmount;

  const hasRestituicao = toReceive > 0;

  // Inadimplência
  const rawDefaulting = admin?.defaultingSinceDate || task.openedAt;
  const defaultingSince = rawDefaulting ? formatDateBR(rawDefaulting) : 'NÃO INFORMADA';

  // Taxas de IPTU e Lixo
  const iptuYears = admin?.iptuYearsDescription?.trim();
  const wasteYears = admin?.wasteFeeYearsDescription?.trim();

  let taxasLine = '';
  if (iptuYears && wasteYears) {
    taxasLine = `TAXA DE IPTU DE ${iptuYears.toUpperCase()} E TAXA DE LIXO DE ${wasteYears.toUpperCase()}`;
  } else if (iptuYears) {
    taxasLine = `TAXA DE IPTU DE ${iptuYears.toUpperCase()}`;
  } else if (wasteYears) {
    taxasLine = `TAXA DE LIXO DE ${wasteYears.toUpperCase()}`;
  } else {
    taxasLine = 'TAXAS DE IPTU E LIXO: REGULARES';
  }

  // Identificação do lote
  const clientId = task.clientId || 'S/N';
  const quadraStr = task.quadra ? task.quadra.replace(/^(QD|QUADRA)\s*/i, '').trim() : 'S/N';
  const loteStr = task.lote ? task.lote.replace(/^(LT|LOTE)\s*/i, '').trim() : 'S/N';
  const sublote = task.sublote || agreement?.sublote;
  const subloteSuffix = sublote ? ` (${sublote.trim()})` : '';
  const loteamentoNorm = cleanLoteamento(task.loteamento || task.enterprise || 'LOTEAMENTO');

  // Encaminhamento
  const forwardingStatus = admin?.forwardingStatusText || 'PROCESSO ENCAMINHADO PARA CONFERENCIA E APROVACAO';

  // Custas
  const custasVal = admin?.iptuAndWasteTotalAmount !== undefined
    ? admin.iptuAndWasteTotalAmount
    : ((admin?.cartorioCostsAmount || 0) + (admin?.iptuCostsAmount || 0));

  // Parcelamento da restituição
  const parcelasCount = admin?.refundInstallmentsCount || agreement?.installmentsCount || (retainedVal > 0 ? 1 : 0);
  const parcelasCountFormatted = String(parcelasCount).padStart(2, '0');
  const parcelaValor = admin?.refundInstallmentAmount || (parcelasCount > 0 ? retainedVal / parcelasCount : 0);
  const vencimentoPrimeira = formatDateBR(admin?.refundFirstDueDate || agreement?.firstDueDate);

  // Construção e IPTU
  const hasConstrucao = admin?.hasConstruction ?? agreement?.hasConstruction ?? false;
  const hasIptu = admin?.hasIptuPayment ?? agreement?.hasIptuPayment ?? false;
  const iptuVal = admin?.iptuPaymentAmount ?? agreement?.iptuPaymentAmount ?? 0;

  // Motivo relatado pelo cliente
  const motivoRelatado = admin?.terminationReason || agreement?.terminationReason || task.description || 'DESISTÊNCIA DO LOTE';

  const lines: string[] = [
    'CONTRATO CANCELADO ADMINISTRATIVAMENTE (INADIMPLENCIA)',
    `POSSUI VISTORIA COM FOTO - ${hasPhoto ? 'SIM' : 'NAO'}`,
    `POSSUI BENFEITORIA - ${hasImprovements ? 'SIM' : 'NAO'}`,
    `CLIENTE TEM VALOR A SER RESTITUIDO: ${hasRestituicao ? 'SIM' : 'NAO'}`,
    `CLIENTE INADIMPLENTE DESDE: ${defaultingSince}`,
    taxasLine,
    `ID CLIENTE: ${clientId} QUADRA ${quadraStr} LOTE ${loteStr}`,
    `LOTEAMENTO ${loteamentoNorm}${subloteSuffix}`,
    forwardingStatus,
    'VALORES',
    `CUSTAS: ${formatBRLCurrency(custasVal)}`,
  ];

  if (provisionedVal > 0) {
    if (parcelasCount > 0 && retainedVal > 0) {
      lines.push(
        `MONTANTE BRUTO HISTÓRICO: ${formatBRLCurrency(provisionedVal)}. RETENÇÃO INFORMADA: ${formatBRLCurrency(retainedVal)}, A SER PAGO EM ${parcelasCountFormatted} PARCELAS, SENDO:`,
        `${parcelasCount} PARCELAS DE ${formatBRLCurrency(parcelaValor)}${vencimentoPrimeira ? ` COM VENCIMENTO EM ${vencimentoPrimeira}.` : '.'}`
      );
    } else {
      lines.push(
        `MONTANTE BRUTO HISTÓRICO: ${formatBRLCurrency(provisionedVal)}. RETENÇÃO INFORMADA: ${formatBRLCurrency(retainedVal)}.`
      );
    }
  } else {
    lines.push('NÃO HÁ MONTANTE BRUTO HISTÓRICO INFORMADO.');
  }

  if (admin?.refundBaseAmount !== undefined || admin?.refundDeductions?.length || admin?.additionalRevenues?.length) {
    lines.push(`VALOR A RESTITUIR ANTES DAS PARCELAS: ${formatBRLCurrency(refund.base)}`);
    for (const item of admin?.refundDeductions || []) lines.push(`PARCELA ${item.installment || 'NÃO INFORMADA'} | VENCIMENTO ${item.dueDate ? formatDateBR(item.dueDate) : 'NÃO INFORMADO'} | DESCONTO ${formatBRLCurrency(item.amount)}`);
    for (const item of admin?.additionalRevenues || []) lines.push(`OUTRA RECEITA: ${item.description || 'NÃO INFORMADA'} | PERÍODO ${item.period || 'NÃO INFORMADO'} | ${formatBRLCurrency(item.amount)} | ${item.discountFromRefund ? 'DESCONTAR DA RESTITUIÇÃO' : 'SOMENTE REGISTRO'}`);
    lines.push(`VALOR FINAL A RESTITUIR: ${formatBRLCurrency(refund.finalAmount)}${admin?.refundFinalDueDate ? ` | VENCIMENTO ${formatDateBR(admin.refundFinalDueDate)}` : ''}`);
  }

  if (admin && (admin.iptuRevenueItems?.length || admin.costRevenueItems?.length || admin.iptuStartDate)) {
    const charges = administrativeChargeSummary(admin);
    lines.push(`PERÍODO DO CÁLCULO: ${charges.iptu.startOfYearFormatted} A ${charges.iptu.calcDateFormatted} | DIFERENÇA + 1: ${charges.iptu.daysElapsed} DIAS`);
    for (const item of charges.iptu.itemResults) lines.push(`IPTU / RECEITA: ${item.description || 'NÃO INFORMADA'} | ${item.period || 'PERÍODO NÃO INFORMADO'} | EXERCÍCIO ${item.year} | VALOR ANUAL ${formatBRLCurrency(item.amount)} | ${item.future ? 'FUTURO NÃO SOMADO' : item.isProportional ? 'PROPORCIONAL' : 'INTEGRAL'} ${formatBRLCurrency(item.calculatedAmount)}`);
    lines.push(`TOTAL IPTU COM TAXA: ${formatBRLCurrency(charges.iptuAmount)}`);
    for (const item of admin.costRevenueItems || []) lines.push(`CUSTA EXCETO IPTU: ${item.description || 'NÃO INFORMADA'} | PERÍODO ${item.period || 'NÃO INFORMADO'} | ${formatBRLCurrency(item.amount)}`);
    lines.push(`TOTAL CARTÓRIO E DEMAIS CUSTAS: ${formatBRLCurrency(charges.costsAmount)}`);
    lines.push(`TOTAL GERAL DAS RECEITAS E CUSTAS: ${formatBRLCurrency(charges.total)}`);
  }

  for(const [key,value] of Object.entries(task.customFields || {}))if(key.startsWith('extra:') && value)lines.push(`${task.customFieldLabels?.[key] || key}: ${value}`);

  lines.push(hasConstrucao ? 'LOTE COM CONSTRUÇÃO.' : 'LOTE SEM CONSTRUÇÃO.');

  if (hasIptu) {
    lines.push(`HAVERA PAGAMENTO DE IPTU NO VALOR DE ${formatBRLCurrency(iptuVal)}.`);
  } else {
    lines.push('PARA ESSE DISTRATO NAO HAVERA PAGAMENTO DE IPTU.');
  }

  lines.push(`MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: ${motivoRelatado}.`);

  // Identificação do cliente completa no fechamento
  const clientNameUpper = (task.clientName || 'CLIENTE').trim().toUpperCase();
  const subLotePart = sublote ? ` - ${sublote.trim()}` : '';
  lines.push(`ID DO CLIENTE: ${clientId} - ${clientNameUpper} - QUADRA ${quadraStr} LOTE ${loteStr}${subLotePart} - LOTEAMENTO ${loteamentoNorm}.`);

  const finalSummary=buildFinancialSummary(task);
  lines.push('RESUMO POR RECEITA');
  for(const group of finalSummary.revenueGroups)lines.push(`${group.label.toUpperCase()}: ${formatBRLCurrency(group.amount)} | A DESCONTAR: ${formatBRLCurrency(group.deducted)}`);
  lines.push(`TOTAL DE RECEITAS REGISTRADAS: ${formatBRLCurrency(finalSummary.recordedTotal)}`);
  lines.push(`ABATIMENTOS EFETIVOS: ${formatBRLCurrency(finalSummary.deductionsTotal)}`);
  lines.push(`PROVISIONADO — VALOR A DEVOLVER AO CLIENTE: ${formatBRLCurrency(finalSummary.provisioned)}`);


  return lines.join('\n');
}

/**
 * Gera o Comentário Oficial de Processo de Pagamento (Tesouraria / Acordo Judicial)
 * Extrai EXCLUSIVAMENTE os dados de CADA processo:
 * 
 * COMENTÁRIO PROC DE PAGAMENTO
 * PGTO DE [NOME], INSCRITO NO CPF/MF SOB O Nº [CPF] - REF [ACORDO JUDICIAL/DISTRATO] QUADRA [QD] LOTE [LT] LOTEAMENTO [LOT] (PARA ESSE ACORDO HAVERA IDENIZACAO DE R$ ... (...) EM ... (...) PARCELA(S) COM O VENCIMENTO. [CRONOGRAMA DE PARCELAS DO REQUERENTE] [• DADOS DO ADVOGADO se houver] [- ATRAVÉS DE TRANSFERÊNCIA PARA SEGUNDO FAVORECIDO se houver]
 */
export function generatePaymentComment(task: ProcessTask): string {
  const agreement = task.agreementData;
  const clientBank = agreement?.clientBankDetails;
  const lawyerBank = agreement?.lawyerBankDetails;
  const secondBank = agreement?.secondBeneficiaryBankDetails;

  const clientName = (clientBank?.beneficiaryName || task.clientName || 'CLIENTE NÃO INFORMADO').trim().toUpperCase();
  const clientCpf = clientBank?.cpfCnpj || task.clientDoc || 'NÃO INFORMADO';

  const quadraStr = task.quadra ? task.quadra.replace(/^(QD|QUADRA)\s*/i, '').trim() : 'S/N';
  const loteStr = task.lote ? task.lote.replace(/^(LT|LOTE)\s*/i, '').trim() : 'S/N';
  const loteamentoNorm = cleanLoteamento(task.loteamento || task.enterprise || 'LOTEAMENTO');

  const refType = agreement?.agreementReferenceType || (task.category === 'Acordo Jurídico' ? 'ACORDO JUDICIAL' : 'DISTRATO');

  // Valor da Indenização e Parcelas
  const indemnizacaoVal = agreement?.compensationAmount || agreement?.netAmountToReceive || agreement?.agreementAmount || task.distratoData?.totalToReceive || 0;
  const extensoIndenizacao = currencyInWordsBRL(indemnizacaoVal);
  const clientParcCount = agreement?.installmentsCount || (agreement?.applicantInstallments?.length || 1);
  const clientParcWord = countWithWord(clientParcCount);

  // Montagem do cronograma do cliente / acordo
  let scheduleText = '';
  if (agreement?.applicantInstallments && agreement.applicantInstallments.length > 0) {
    scheduleText = agreement.applicantInstallments
      .map(
        (sim) =>
          `PARC. ${sim.number}: ${formatDateBR(sim.dueDate)} DE ${formatDecimalBRL(sim.amount)}`
      )
      .join(' - ');
  } else if (agreement?.firstDueDate) {
    const valParc = clientParcCount > 0 ? indemnizacaoVal / clientParcCount : indemnizacaoVal;
    scheduleText = `PARC. 1: ${formatDateBR(agreement.firstDueDate)} DE ${formatDecimalBRL(valParc)}`;
  } else {
    scheduleText = 'A DEFINIR';
  }

  // Bloco de Honorários / Advogado (SÓ SE O PROCESSO TIVER DADOS DE ADVOGADO CADASTRADOS)
  let lawyerBlock = '';
  const hasLawyerConfigured = Boolean(
    (agreement?.hasLawyerFeesOutsideAgreement || (agreement?.lawyerFeesAmount && agreement.lawyerFeesAmount > 0)) &&
    lawyerBank?.beneficiaryName &&
    lawyerBank.beneficiaryName.trim().length > 0
  );

  if (hasLawyerConfigured && lawyerBank?.beneficiaryName) {
    const lawyerName = lawyerBank.beneficiaryName.trim().toUpperCase();
    const bankLabel = lawyerBank.bankName
      ? `${lawyerBank.bankName}${lawyerBank.bankCode ? ` (${lawyerBank.bankCode})` : ''}`
      : 'BANCO NÃO INFORMADO';
    const agency = lawyerBank.agency || 'S/AG';
    const account = lawyerBank.accountNumber || 'S/CC';
    const pixCpf = lawyerBank.pixKey || lawyerBank.cpfCnpj || 'S/PIX';

    const lawyerCount = agreement?.lawyerInstallmentsCount || (agreement?.lawyerInstallments?.length || 1);
    const lawyerWord = countWithWord(lawyerCount);

    let lawyerScheduleText = '';
    if (lawyerBank.installmentsSummary) {
      lawyerScheduleText = lawyerBank.installmentsSummary;
    } else if (agreement?.lawyerInstallments && agreement.lawyerInstallments.length > 0) {
      lawyerScheduleText = agreement.lawyerInstallments
        .map(
          (sim) =>
            `PARC. ${sim.number}: ${formatDateBR(sim.dueDate)} DE ${formatDecimalBRL(sim.amount)}`
        )
        .join(' - ');
    } else if (agreement?.lawyerFirstDueDate) {
      const fees = agreement.lawyerFeesAmount || 0;
      const valL = lawyerCount > 0 ? fees / lawyerCount : fees;
      lawyerScheduleText = `PARC. 1: ${formatDateBR(agreement.lawyerFirstDueDate)} DE ${formatDecimalBRL(valL)}`;
    }

    lawyerBlock = ` • ${lawyerName}, ${bankLabel}, AGÊNCIA ${agency}, CONTA CORRENTE Nº ${account}, CPF/PIX Nº ${pixCpf}. EM ${lawyerWord} PARCELA(S) COM O VENCIMENTO ${lawyerScheduleText || 'CONFORME HOMOLOGAÇÃO'}`;
  }

  // Bloco Segundo Favorecido / Transferência Direta (SÓ SE O PROCESSO TIVER 2º FAVORECIDO)
  let secondBlock = '';
  const hasSecondConfigured = Boolean(
    agreement?.hasSecondBeneficiary !== false &&
    secondBank?.beneficiaryName &&
    secondBank.beneficiaryName.trim().length > 0
  );

  if (hasSecondConfigured && secondBank?.beneficiaryName) {
    const secondName = secondBank.beneficiaryName.trim().toUpperCase();
    const secondBankName = (secondBank.bankName || 'BANCO NÃO INFORMADO').toUpperCase();
    const secondAgency = secondBank.agency || 'S/AG';
    const secondAccount = secondBank.accountNumber || 'S/CC';
    const secondPix = secondBank.pixKey || secondBank.cpfCnpj || 'S/PIX';
    const method = secondBank.paymentMethodType || 'TRANSFERÊNCIA BANCÁRIA';

    secondBlock = ` - ATRAVÉS DE ${method.toUpperCase()} PARA ${secondName}, ${secondBankName}, AGÊNCIA ${secondAgency}, CONTA CORRENTE Nº ${secondAccount}, CPF/PIX Nº ${secondPix}.`;
  }

  const comment = `COMENTÁRIO PROC DE PAGAMENTO
PGTO DE ${clientName}, INSCRITO NO CPF/MF SOB O Nº ${clientCpf} - REF ${refType} QUADRA ${quadraStr} LOTE ${loteStr} LOTEAMENTO ${loteamentoNorm} (PARA ESSE ACORDO HAVERA IDENIZACAO DE R$ ${formatDecimalBRL(indemnizacaoVal)} (${extensoIndenizacao}) EM ${clientParcWord} PARCELA(S) COM O VENCIMENTO. ${scheduleText}${lawyerBlock}${secondBlock}`;

  const alerts: string[] = [];
  const installments = agreement?.applicantInstallments || [];
  if (installments.length) {
    const totalCents = installments.reduce((sum, item) => sum + Math.round((item.amount || 0) * 100), 0);
    const expectedCents = Math.round(indemnizacaoVal * 100);
    if (totalCents !== expectedCents) {
      alerts.push(`DIVERGÊNCIA: SOMA DAS PARCELAS ${formatBRLCurrency(totalCents / 100)} DIFERE DO VALOR INFORMADO ${formatBRLCurrency(indemnizacaoVal)}. CONFERIR ANTES DO PAGAMENTO.`);
    }
    if (clientParcCount !== installments.length) {
      alerts.push(`DIVERGÊNCIA: QUANTIDADE INFORMADA (${clientParcCount}) DIFERE DAS ${installments.length} PARCELAS CADASTRADAS.`);
    }
    const dueDates = installments.map(item => item.dueDate).filter(Boolean);
    if (dueDates.length > 1 && new Set(dueDates).size === 1) {
      alerts.push('ATENÇÃO: TODAS AS PARCELAS POSSUEM O MESMO VENCIMENTO. CONFIRMAR CRONOGRAMA.');
    }
  }
  return comment + (alerts.length ? '\\n\\nPENDÊNCIAS DE CONFERÊNCIA\\n' + alerts.join('\\n') : '');
}


/**
 * Complemento automático: incorpora os campos preenchidos do processo sem
 * expor metadados internos, trilhas de auditoria ou comentários anteriores.
 * Limita a profundidade e quantidade para evitar ciclos e textos excessivos.
 */
export function generateProcessVariablesAppendix(task: ProcessTask): string {
  const sections: string[] = [];
  const topLevel: Array<[string, unknown]> = [
    ['Número do processo', task.processNumber], ['Tipo do processo', task.processType],
    ['Categoria', task.category], ['Nome da tarefa', task.taskName],
    ['ID do cliente', task.clientId], ['Titular', task.clientName],
    ['CPF/CNPJ do titular', task.clientDoc], ['Empreendimento', task.enterprise],
    ['Loteamento', task.loteamento], ['Quadra', task.quadra], ['Lote', task.lote],
    ['Sublote', task.sublote], ['Empresa/SPE', task.companySpe],
    ['Responsável atual', task.currentAssignee], ['Responsável anterior', task.previousAssignee],
    ['Departamento', task.department], ['Prioridade', task.priority],
    ['Abertura', task.openedAt], ['Prazo', task.expectedEndAt],
    ['Atribuição', task.assignedAt], ['Etapa atual', task.currentStageId],
    ['Início da etapa', task.currentStageStartedAt],
    ['Prazo da etapa', task.currentStageDeadlineAt],
    ['Descrição', task.description], ['Observações', task.notes],
    ['Possui pagamento', task.hasPayment], ['Arquivado', task.isArchived],
    ['Data de arquivamento', task.archivedAt], ['Destino do arquivo', task.archiveDestination],
    ['Observações de arquivamento', task.archiveNotes]
  ];
  const formatValue = (value: unknown): string => {
    if (typeof value === 'boolean') return value ? 'SIM' : 'NÃO';
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') return /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value) ? formatDateBR(value) : value.trim();
    return '';
  };
  const add = (label: string, value: unknown) => {
    const formatted = formatValue(value);
    if (formatted) sections.push(`${label}: ${formatted}`);
  };
  topLevel.forEach(([label, value]) => add(label, value));
  if (task.clientBlocks?.length) sections.push(`BLOQUEIOS DO TITULAR (SISTEMA S): ${task.clientBlocks.join(' | ')}`);

  const walk = (prefix: string, value: unknown, depth: number): void => {
    if (depth > 4 || sections.length >= 200 || value === null || value === undefined) return;
    if (Array.isArray(value)) {
      value.slice(0, 30).forEach((item, index) => walk(`${prefix} / Item ${index + 1}`, item, depth + 1));
      return;
    }
    if (typeof value === 'object') {
      Object.entries(value as Record<string, unknown>).forEach(([key, nested]) => {
        if (sections.length < 200 && !['password', 'token', 'secret', 'accessToken'].includes(key))
          walk(`${prefix} / ${key}`, nested, depth + 1);
      });
      return;
    }
    add(prefix, value);
  };
  walk('Dados cadastrais', task.customFields, 0);
  walk('Distrato', task.distratoData, 0);
  walk('Cancelamento administrativo', task.adminCancellationData, 0);
  walk('Acordo jurídico', task.agreementData, 0);
  walk('Pagamento', task.payment, 0);
  walk('Manutenção de parcelas', task.installmentMaintenance, 0);
  if (!sections.length) return '';
  return '\n\nDADOS COMPLEMENTARES DO PROCESSO\n' + sections.join('\n');
}

/**
 * Retorna os comentários automáticos adequados para a tarefa fornecida
 */
export function getGeneratedCommentsForTask(task: ProcessTask): {
  processComment: string;
  paymentComment: string;
} {
  let processComment = '';
  if (task.category === 'Acordo Jurídico') {
    processComment = generatePaymentComment(task);
  } else {
    processComment = generateAdminCancellationComment(task);
  }

  const paymentComment = generatePaymentComment(task);

  return {
    processComment,
    paymentComment,
  };
}

