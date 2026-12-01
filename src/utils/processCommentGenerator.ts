import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';
import {getAdministrativeRefund} from './refundDeductions';
import {finalCommentText} from './finalCommentText';
import {generateOfficialAdministrativeComment,generateOfficialProcessComment} from './officialProcessComment';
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
 * DÉBITOS DE IPTU REF. ... / DÉBITOS DAS DEMAIS RECEITAS POR EXERCÍCIO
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
  return generateOfficialAdministrativeComment(task);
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

  const clientName = (clientBank?.beneficiaryName || task.clientName || '').trim().toUpperCase();
  const clientCpf = clientBank?.cpfCnpj || task.clientDoc || '';

  const quadraStr = task.quadra ? task.quadra.replace(/^(QD|QUADRA)\s*/i, '').trim() : '';
  const loteStr = task.lote ? task.lote.replace(/^(LT|LOTE)\s*/i, '').trim() : '';
  const loteamentoNorm = cleanLoteamento(task.loteamento || task.enterprise || '');

  const refType = agreement?.agreementReferenceType || (task.category === 'Acordo Jurídico' ? 'ACORDO JUDICIAL' : 'DISTRATO');

  // Valor da Indenização e Parcelas
  const judicialComposition=task.category==='Acordo Jurídico'&&agreement?.financialAddendumAmount!==undefined;
  const knownCompensation = judicialComposition?(agreement?.netAmountToReceive ?? agreement?.agreementAmount):agreement?.compensationAmount ?? agreement?.netAmountToReceive ?? agreement?.agreementAmount ?? task.distratoData?.totalToReceive;
  const fallbackIndemnizacaoVal = judicialComposition?(knownCompensation??0):(agreement?.compensationAmount || agreement?.netAmountToReceive || agreement?.agreementAmount || task.distratoData?.totalToReceive || 0);
  const administrative=task.category==='Distrato Unilateral'||task.category==='Distrato Bilateral';
  const indemnizacaoVal=administrative?(canonicalDistratoAllocation(task)?.provisioned??getAdministrativeRefund(task).finalAmount):fallbackIndemnizacaoVal;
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
    scheduleText = '';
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

    const knownLawyerCount=Boolean(agreement?.lawyerInstallmentsCount||agreement?.lawyerInstallments?.length);
    lawyerBlock = ` • ${lawyerName}, ${bankLabel}, AGÊNCIA ${agency}, CONTA CORRENTE Nº ${account}, CPF/PIX Nº ${pixCpf}.${knownLawyerCount?` EM ${lawyerWord} PARCELA(S)`:''}${lawyerScheduleText?` COM O VENCIMENTO ${lawyerScheduleText}`:''}`;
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
    const method = secondBank.paymentMethodType || '';

    secondBlock = ` - ${method?`ATRAVÉS DE ${method.toUpperCase()} `:''}PARA ${secondName}, ${secondBankName}, AGÊNCIA ${secondAgency}, CONTA CORRENTE Nº ${secondAccount}, CPF/PIX Nº ${secondPix}.`;
  }

  const propertyText=[quadraStr&&`QUADRA ${quadraStr}`,loteStr&&`LOTE ${loteStr}`,loteamentoNorm&&`LOTEAMENTO ${loteamentoNorm}`].filter(Boolean).join(' ');
  const knownCount=Boolean(agreement?.installmentsCount||agreement?.applicantInstallments?.length);
  const compensationText=knownCompensation!==undefined?` (PARA ESSE ACORDO HAVERA ${judicialComposition?'PAGAMENTO AO TITULAR':'IDENIZACAO'} DE R$ ${formatDecimalBRL(indemnizacaoVal)} (${extensoIndenizacao})${knownCount?` EM ${clientParcWord} PARCELA(S)`:''}${scheduleText?` COM O VENCIMENTO. ${scheduleText}`:''}`:'';
  const comment = `COMENTÁRIO PROC DE PAGAMENTO
${clientName?`PGTO DE ${clientName}`:'PGTO'}${clientCpf?`, INSCRITO NO CPF/MF SOB O Nº ${clientCpf}`:''} - REF ${refType}${propertyText?' '+propertyText:''}${compensationText}${lawyerBlock}${secondBlock}`;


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
  return finalCommentText(comment,true) + (alerts.length ? '\\n\\nPENDÊNCIAS DE CONFERÊNCIA\\n' + alerts.join('\\n') : '');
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
  const processComment = generateOfficialProcessComment(task);

  const paymentComment = generatePaymentComment(task);

  return {
    processComment,
    paymentComment,
  };
}

