import {documentMediumInventory,processArchiveMediumLabel,allowsFinanceArchiveProtocol} from './documentMedium';
import {totalRetentionPercent} from './retentionBreakdown';
import {inspectionDeadlineApplies} from './processCompletion';
import {finalCommentText} from './finalCommentText';
import {getRemittanceTasks,formatRemittanceDelivery,validRecordedDelivery,currentRemittanceDay} from './processRemittance';
import {isOutsideClientResponsibility} from './revenueResponsibility';
import {withAdministrativeDefaultingDate} from './officialProcessComment';
import {formatCpfCnpj} from './cpfCnpj';
import {downloadPdf} from './exportDownload';
import { appendProcessChecklist } from './processChecklist';
import {appendFinancialSummary} from './appendFinancialSummary';
import {compactReportPairs,compactReportDetails,hasReportValue,hasPostedAmount} from './reportRows';
import { optionalIptuPeriod, administrativeChargeSummary } from './administrativeCharges';
import { getAdministrativeRefund } from './refundDeductions';
import { drawReportHeader } from './reportBranding';
import { jsPDF } from 'jspdf';
import {reportAutoTable as autoTable} from './reportModelTable';
import { ProcessTask, Stage } from '../types';
import { formatBRL, validateInspectionPhotoDate, calculateJudicialAgreementComposition } from './processCalculations';
import { formatDateTime, calculateProcessSLA, isStageAfterApproval } from './sla';
import { getGeneratedCommentsForTask } from './processCommentGenerator';
import {appendExecutiveSummary,appendExecutivePayments,appendExecutiveHistory} from './executiveProcessReport';
import {INDIVIDUAL_REPORT_SECTIONS,normalizeIndividualReportSections,type IndividualReportSection} from './individualReportSections';

/**
 * Gera e baixa o Relatório Oficial em PDF Completo do Processo
 * com todos os dados cadastrais, financeiros, telas de distrato, acordos,
 * cancelamentos administrativos, vistorias, cartório, bloqueios Sistema S e histórico.
 */
export function buildIndividualProcessPDF(task: ProcessTask, stages: Stage[] = [], sections?:readonly IndividualReportSection[], issuedAt=new Date()) {
  const selected=normalizeIndividualReportSections(sections);
  if(!selected.length)throw Error('Selecione pelo menos uma seção para exportar.');
  const includes=(id:IndividualReportSection)=>selected.includes(id);
  const complete=selected.length===INDIVIDUAL_REPORT_SECTIONS.length;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const emitedAt = issuedAt.toLocaleString('pt-BR',{timeZone:'America/Araguaina'});

  let currentY = drawReportHeader(doc, 'RELATÓRIO COMPLETO DO PROCESSO', [
    `Emissão: ${emitedAt}`,
    ...(!complete?['RELATÓRIO PERSONALIZADO — somente seções selecionadas','Referência do processo: '+(task.processNumber||task.id||'Não informado')]:[]),
  ],true,false);
  const contentStartY=currentY;
  const room=(height=38)=>{if(currentY>pageHeight-height){doc.addPage();currentY=16;}};

  if(includes('executive'))currentY = appendExecutiveSummary(doc,task,stages,currentY,issuedAt);

  // 1. DADOS OBRIGATÓRIOS DO CLIENTE E IDENTIFICAÇÃO DO PROCESSO
  if(includes('identification')){
  room();
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Identificação Obrigatória do Processo & Imóvel', 14, currentY);

  currentY += 3;
  const identificationRows = [
    [
      'ID do Cliente:', task.clientId || 'Não informado',
      'Nome do Titular:', task.clientName,
    ],
    [
      'CPF / CNPJ do Titular:', formatCpfCnpj(task.clientDoc),
    ],
    [
      'Obra / Empreendimento:', task.enterprise,
      'Loteamento:', task.loteamento || `${task.enterprise} (${task.quadra}/${task.lote})`,
    ],
    [
      'Quadra / Lote:', `${task.quadra} / ${task.lote}`,
      'SPE / Construtora:', task.companySpe,
    ],
    [
      'Categoria do Processo:', task.category,
      'Tipo de Processo:', task.processType,
    ],
    [
      'Responsável Atual:', task.currentAssignee,
      'Departamento:', task.department,
    ],
  ];

  autoTable(doc, {
    startY: currentY,
    body: compactReportPairs(identificationRows),
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 0.9, overflow:'linebreak' },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 38 },
      1: { cellWidth: 55 },
      2: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 42 },
      3: { cellWidth: 47 },
    },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 2.5;

  }
  if(includes('customFields')){
  const extraRows=compactReportDetails(Object.entries(task.customFields || {}).filter(([key,value])=>key.startsWith('extra:')&&hasReportValue(value)).map(([key,value])=>[task.customFieldLabels?.[key] || key,value]));
  if(extraRows.length){room(35);autoTable(doc,{startY:currentY,head:[['Campo adicional','Valor']],body:extraRows,theme:'grid',styles:{fontSize:8,cellPadding:0.9},margin:{left:14,right:14,bottom:18}});currentY=(doc as any).lastAutoTable.finalY + 2.5;}

  }

  // 2. TELA DE DISTRATO E MEMÓRIA DE CÁLCULO FINANCEIRO
  if (includes('distrato') && task.distratoData) {
    room();
    const d = task.distratoData;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('2. Memória de Cálculo • Tela de Distrato', 14, currentY);

    currentY += 3;
    const distratoRows = [
      [
        'Valor Principal (R$):', formatBRL(d.paidPrincipalAmount),
        'Juros Contratual (R$):', hasPostedAmount(d.contractInterestAmount)?formatBRL(d.contractInterestAmount):'',
      ],
      [
        'Correção Monetária (R$):', hasPostedAmount(d.monetaryCorrectionAmount)?formatBRL(d.monetaryCorrectionAmount):'',
        'Acréscimo (R$):', hasPostedAmount(d.additionAmount)?formatBRL(d.additionAmount):'',
      ],
      [
        'Desconto Deduzido (R$):', hasPostedAmount(d.discountAmount)?`- ${formatBRL(d.discountAmount)}`:'',
        'Cessão de Direito (R$):', hasPostedAmount(d.assignmentOfRightsAmount)?formatBRL(d.assignmentOfRightsAmount):'',
      ],
      [
        'Total Pago pelo Cliente:', formatBRL(d.totalPaidAmount),
        'Percentual de Retenção:', hasPostedAmount(d.retentionPercentage)?`${totalRetentionPercent(d.retentionPercentage,d.retentionEntries)}%`:'',
      ],
      [
        'Valor da Retenção (R$):', hasPostedAmount(d.calculatedRetentionAmount)?formatBRL(d.calculatedRetentionAmount):'',
        'TOTAL A RESTITUIR / RECEBER:', formatBRL(d.totalToReceive),
      ],
    ];

    autoTable(doc, {
      startY: currentY,
      body: compactReportPairs(distratoRows),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 0.9, overflow:'linebreak' },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [238, 242, 255], cellWidth: 45 },
        1: { cellWidth: 48, fontStyle: 'bold' },
        2: { fontStyle: 'bold', fillColor: [238, 242, 255], cellWidth: 45 },
        3: { cellWidth: 44, fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 2.5;
  }

  // 3. CANCELAMENTO SOB ACORDO JUDICIAL (SE ACORDO JURÍDICO)
  if (includes('judicial') && (task.category === 'Acordo Jurídico' || task.agreementData)) {
    const a = task.agreementData || {
      agreementAmount: 0,
      iptuWithheldAmount: 0,
      netAmountToReceive: 0,
      installmentsCount: 1,
      installmentAmount: 0,
      lastInstallmentAmount: 0,
      firstDueDate: '',
      hasLawyerFeesOutsideAgreement: false,
      hasConstruction: false,
      hasIptuPayment: false,
      terminationReason: 'Acordo Judicial',
    };

    if (currentY > pageHeight - 40) {
      doc.addPage();
      currentY = 16;
    }

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 58, 138); // blue-900
    doc.text('3. Parâmetros do Acordo Judicial & Simulação de Parcelas', 14, currentY);

    currentY += 3;

    const composition=calculateJudicialAgreementComposition(task.distratoData?.totalPaidAmount,task.distratoData?.totalToReceive,task.agreementData?.agreementAmount);
    const acordoRows = [
      ['Total nominal pago:',composition?formatBRL(composition.nominalPaid):'Não informado','Subtotal distrato:',composition?formatBRL(composition.subtotal):'Não informado'],
      ['Aditivo financeiro:',composition?formatBRL(composition.addendumAmount):'Não informado','Subtotal com aditivo:',composition?formatBRL(composition.baseAmount):'Não informado'],
      [
        'Valor Total do Acordo:', formatBRL(a.agreementAmount),
        'Valor Retido de IPTU:', hasPostedAmount(a.iptuWithheldAmount)?formatBRL(a.iptuWithheldAmount):'',
      ],
      ...(task.agreementData?.agreementDiscountTotal?[['Descontos adicionais:',formatBRL(task.agreementData.agreementDiscountTotal),'Subtotal após descontos:',formatBRL(Math.max(0,a.agreementAmount-task.agreementData.agreementDiscountTotal))]]:[]),
      [
        'Período do IPTU Retido:', a.iptuPeriod || 'Não informado',
        'VALOR LÍQUIDO A RECEBER:', formatBRL(a.netAmountToReceive),
      ],
      [
        'Qtd Parcelas Requerente:', `${a.installmentsCount} parcelas`,
        'Valor Parcela Requerente:', formatBRL(a.installmentAmount),
      ],
      [
        'Última Parcela (Ajuste):', formatBRL(a.lastInstallmentAmount),
        'Vencimento 1ª Parcela:', a.firstDueDate || 'Não informado',
      ],
      [
        'Honorários fora do Acordo?', a.hasLawyerFeesOutsideAgreement ? `SIM (${formatBRL(a.lawyerFeesAmount || 0)})` : 'NÃO',
        'Imóvel Possui Construção?', a.hasConstruction ? 'SIM' : 'NÃO',
      ],
      [
        'Existe Pagamento de IPTU?', a.hasIptuPayment ? `SIM (${formatBRL(a.iptuPaymentAmount || 0)} - ${a.iptuPaymentPeriod || ''})` : 'NÃO',
        'Motivo do Distrato:', a.terminationReason || 'Acordo Judicial',
      ],
      [
        'Regra de Indenização:',
        composition?formatBRL(composition.compensationAmount):'Não informado',
        'Aditivo Contratual:', a.hasAddendum ? `Aditivo nº ${a.addendumNumber || 'S/N'}` : 'Sem Aditivo',
      ],
    ];

    autoTable(doc, {
      startY: currentY,
      body: compactReportPairs(acordoRows),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 0.9, overflow:'linebreak' },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [239, 246, 255], cellWidth: 44 },
        1: { cellWidth: 48 },
        2: { fontStyle: 'bold', fillColor: [239, 246, 255], cellWidth: 44 },
        3: { cellWidth: 46 },
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 2.5;
  }

  const judicialRows=task.category==='Acordo Jurídico'?[...(task.agreementData?.applicantInstallments||[]).map(r=>['Titular',String(r.number),r.dueDate,formatBRL(r.amount)]),...(task.agreementData?.lawyerInstallments||[]).map(r=>['Advogado',String(r.number),r.dueDate,formatBRL(r.amount)])]:[];
  const groupRows=(task.installmentMaintenanceGroups||[]).filter(g=>g.confirmed).flatMap(g=>g.simulation.rows.map(r=>[g.recipient+' — '+g.purpose,String(r.number),g.dueDates?.[r.number]||(r.number===1?g.firstDueDate:''),formatBRL(r.amountCents/100)]));
  for(const [heading,rows] of [['Cronograma judicial',judicialRows],['Grupos de manutenção confirmados (planejamento independente)',groupRows]] as const){
    if(!rows.length||!includes(heading==='Cronograma judicial'?'judicialSchedule':'maintenance'))continue;
    room(35);
    autoTable(doc,{startY:currentY,head:[[heading,'Parcela','Vencimento','Valor']],body:rows,styles:{fontSize:8},margin:{left:14,right:14}});
    currentY=(doc as any).lastAutoTable.finalY + 2.5;
  }

  // 4. CANCELAMENTO ADMINISTRATIVO (VISTORIA, CARTÓRIO, IPTU E BLOQUEIOS SISTEMA S)
  if (
    (includes('administrative')||includes('adminInstallments')||includes('adminRefund')||includes('adminNotes')||includes('taxes')||includes('blocks'))&&(
    task.category === 'Distrato Unilateral' ||
    task.category === 'Distrato Bilateral' ||
    task.adminCancellationData)
  ) {
    const adm = task.adminCancellationData || {
      inspectionCost: 0,
      inspectionPhotoDate: '',
      inspectionStatus: 'valida' as const,
      daysSincePhoto: 0,
      hasConstruction: false,
      hadCartorioNotification: false,
      cartorioCostsAmount: 0,
      iptuCostsAmount: 0,
      iptuBaseValue: 0,
      iptuAdminRate: 10,
      iptuProportionalMonths: 0,
      iptuPendingAmount: 0,
    };

    if(includes('administrative')){
    room(40);
    const inspValidation = validateInspectionPhotoDate(adm.inspectionPhotoDate);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(146, 64, 14); // amber-800
    doc.text(
      task.category === 'Distrato Bilateral' ? '4. Cancelamento Administrativo • Cartório & IPTU' : '4. Cancelamento Administrativo • Vistoria, Cartório & IPTU',
      14,
      currentY
    );

    currentY += 3;
    const adminRows = [
      ...(task.category === 'Distrato Bilateral' ? [] : [[
        'Data da Foto da Vistoria:', adm.inspectionPhotoDate || '',
        'Status da Vistoria (30 dias):',
        !inspectionDeadlineApplies(task,stages)?'SEM CONTAGEM — PROCESSO CONCLUÍDO':inspValidation.isExpired
          ? `VENCIDA (${inspValidation.daysSincePhoto} dias desde a foto)`
          : `VÁLIDA (${inspValidation.daysSincePhoto} dias)`,
      ],
      [
        'Custo de Vistoria (R$):', formatBRL(adm.inspectionCost),
        'Imóvel Possui Construção?', adm.hasConstruction ? 'SIM' : 'NÃO',
      ]]),
      ...(task.category === 'Distrato Bilateral' ? [['Imóvel Possui Construção?', adm.hasConstruction ? 'SIM' : 'NÃO', '', '']] : []),
      [
        'Notificação via Cartório?', adm.hadCartorioNotification ? 'SIM' : 'NÃO',
        'Nº Notificação / Prenotação:', adm.cartorioNotificationNumber || 'N/A',
      ],
      [
        'Custas de Cartório (R$):', hasPostedAmount(administrativeChargeSummary(adm).costsAmount)?formatBRL(administrativeChargeSummary(adm).costsAmount):'',
        'Status Notificação Cartório:', adm.cartorioStatus || 'Não informado',
      ],
      [
        'IPTU em Aberto Proporcional:', (!adm.iptuRevenueItems?.length&&adm.calculationDate)?'':(adm.calculationDate||adm.iptuRevenueItems?.length)?formatBRL(adm.calculationDate ? optionalIptuPeriod(adm.calculationDate, adm.iptuBaseValue, adm.iptuAdminRate, adm.iptuStartDate, adm.iptuRevenueItems,adm.iptuYearDivisor,adm.saleDate).totalPendingAmount : adm.iptuPendingAmount):'',
        'Taxa Administrativa de IPTU:', adm.calculationDate&&hasPostedAmount(adm.iptuAdminRate)?`${adm.iptuAdminRate}% (${optionalIptuPeriod(adm.calculationDate, 0, 0, adm.iptuStartDate).daysElapsed} dias)`:'' ,
      ],
    ];

    autoTable(doc, {
      startY: currentY,
      body: compactReportPairs(adminRows),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 0.9, overflow:'linebreak' },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [254, 243, 199], cellWidth: 44 },
        1: { cellWidth: 48, fontStyle: 'bold' },
        2: { fontStyle: 'bold', fillColor: [254, 243, 199], cellWidth: 44 },
        3: { cellWidth: 46 },
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 2.5;

    }
    // Only supplied overdue/notification installments are printed. Do not repeat them in the final financial summary.
    const declaredInstallments=[
      ...(adm.overdueInstallments||[]).filter(i=>i.number.trim()&&hasPostedAmount(i.amount)).map(i=>['Em atraso',i.number,i.dueDate?i.dueDate.split('-').reverse().join('/'): '',formatBRL(i.amount)]),
      ...(adm.notificationInstallments||[]).filter(i=>i.number.trim()&&hasPostedAmount(i.amount)).map(i=>['Notificação administrativa',i.number,i.dueDate?i.dueDate.split('-').reverse().join('/'): '',formatBRL(i.amount)]),
    ];
    if(includes('adminInstallments')&&declaredInstallments.length){
      room(35);
      autoTable(doc,{startY:currentY,head:[['Origem','Parcela','Vencimento','Valor']],body:declaredInstallments,
        theme:'grid',styles:{fontSize:8,cellPadding:0.9},margin:{left:14,right:14,bottom:18}});
      currentY=(doc as any).lastAutoTable.finalY + 2.5;
    }

    if (includes('adminRefund')&&(hasPostedAmount(adm.refundBaseAmount) || adm.refundDeductions?.some(item=>hasPostedAmount(item.amount)) || adm.additionalRevenues?.some(item=>hasPostedAmount(item.amount)) || adm.refundFinalDueDate)) {
      room(35);
      const refund = getAdministrativeRefund(task);
      autoTable(doc, {
        startY: currentY,
        head: [['Parcela / Restituição', 'Dt. de vencimento', 'Valor (R$)']],
        body: [
          ...(hasPostedAmount(adm.refundBaseAmount)?[['Valor antes das parcelas', '', formatBRL(refund.base)]]:[]),
          ...(adm.refundDeductions || []).filter(item=>hasPostedAmount(item.amount)).map(item => [item.installment || 'Parcela', item.dueDate ? item.dueDate.split('-').reverse().join('/') : '', formatBRL(item.amount)]),
          ...(hasPostedAmount(refund.deductionsTotal)?[['Total a descontar', '', formatBRL(refund.deductionsTotal)]]:[]),
          ['PROVISIONADO — VALOR A DEVOLVER', adm.refundFinalDueDate ? adm.refundFinalDueDate.split('-').reverse().join('/') : '', formatBRL(refund.finalAmount)],
        ],
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 0.9 },
        margin: { left: 14, right: 14 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 2.5;
    }

    if (includes('adminNotes')&&(adm.administrativeNotes || adm.requestDate || adm.formalizationDate || adm.analystName)) {
      room(35);
      autoTable(doc, {
        startY: currentY,
        body: [
          ...(hasReportValue(adm.administrativeNotes)?[['Observações do cancelamento', adm.administrativeNotes!]]:[]),
          ...(adm.requestDate?[['Data da solicitação', adm.requestDate.split('-').reverse().join('/')]]:[]),
          ...(adm.formalizationDate?[['Data da formalização', adm.formalizationDate.split('-').reverse().join('/')]]:[]),
          ...(hasReportValue(adm.analystName)?[['Responsável pela análise', adm.analystName!]]:[]),
          ...(hasReportValue(adm.terminationReason)?[['Motivo do cancelamento', adm.terminationReason!]]:[]),
        ],
        theme: 'grid', styles: { fontSize: 8, cellPadding: 0.9 }, margin: { left: 14, right: 14 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 2.5;
    }

    if (includes('taxes')&&(adm.calculationDate || adm.additionalRevenues?.length || adm.iptuRevenueItems?.length || adm.costRevenueItems?.length)) {
      room(35);
      const period = optionalIptuPeriod(adm.calculationDate || '', adm.iptuBaseValue, adm.iptuAdminRate, adm.iptuStartDate, adm.iptuRevenueItems,adm.iptuYearDivisor,adm.saleDate);
      autoTable(doc, {
        startY: currentY,
        head: [['Receita / Encargo', 'Período', 'Valor', 'Tratamento']],
        body: [
          ...(adm.saleDate ? [['Data da venda', adm.saleDate.split('-').reverse().join('/'), '', 'Exercícios até o ano da venda não são do cliente']] : []),
          ...(adm.calculationDate && hasPostedAmount(period.totalPendingAmount) ? [['Total de IPTU e lixo (com taxa)', `${period.startOfYearFormatted} a ${period.calcDateFormatted} (${period.daysElapsed}/${period.calculationYearDays} dias)`, formatBRL(period.totalPendingAmount), 'Total consolidado, não somar novamente às linhas abaixo']] : []),
          ...period.itemResults.filter(item=>hasPostedAmount(item.amount)).map(item => [item.description || 'IPTU / receita', `${item.period || ''} · ${item.year}`, formatBRL(item.calculatedAmount), item.outsideClientResponsibility ? `Não é responsabilidade do cliente (valor registrado: ${formatBRL(item.amount)})` : item.future ? 'Exercício futuro: não somado' : item.isProportional ? `Anual ${formatBRL(item.amount)} × ${period.daysInLastYear}/${period.calculationYearDays}` : `Integral: ${formatBRL(item.amount)}`]),
          ...(hasPostedAmount(period.adminFeeAmount)?[['Taxa administrativa do IPTU', `${adm.iptuAdminRate ?? 0}% sobre ${formatBRL(period.proportionalAmount)}`, formatBRL(period.adminFeeAmount), 'Compõe o total consolidado acima']]:[]),
          ...(hasPostedAmount(adm.cartorioCostsAmount)?[['Custas de cartório — base', '', formatBRL(adm.cartorioCostsAmount), 'Valor integral']]:[]),
          ...(adm.costRevenueItems || []).filter(item=>hasPostedAmount(item.amount)).map(item => [item.description || 'Custa', item.period || '', formatBRL(item.amount), isOutsideClientResponsibility(item,adm.saleDate)?'Não é responsabilidade do cliente — não descontada':'Custa exceto IPTU — integral']),
          ...(hasPostedAmount(administrativeChargeSummary(adm).costsAmount)?[['Subtotal de custas', '', formatBRL(administrativeChargeSummary(adm).costsAmount), 'Base + receitas de custas']]:[]),

          ...(adm.additionalRevenues || []).filter(item=>hasPostedAmount(item.amount)).map(item => [item.description || 'Receita', item.period || '', formatBRL(item.amount), isOutsideClientResponsibility(item,adm.saleDate)?'Não é responsabilidade do cliente — não descontada':item.discountFromRefund ? 'Descontar da restituição' : 'Somente registro']),
        ], theme: 'grid', styles: { fontSize: 8, cellPadding: 0.9 }, margin: { left: 14, right: 14, bottom: 18 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 2.5;
    }

    if(includes('blocks')){
    room(40);
    // Conferência Obrigatória das 4 Categorias de Bloqueio no Sistema S
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(88, 28, 135); // purple-900
    doc.text('Conferência Obrigatória de Bloqueios no Sistema S:', 14, currentY);

    currentY += 3;
    const blocks = adm.sistemaSBlocks || [
      { code: '11', label: '11 - CLIENTES INELEGÍVEIS', isActive: true },
      { code: '5', label: '5 - BLOQUEIO INCLUSÃO NO SPC', isActive: true },
      { code: '6', label: '6 - BLOQUEIO CARTA COBRANÇA E INCLUSÃO NO SPC', isActive: true },
      { code: '12', label: '12 - INELEGÍVEIS DISTRATAR ADM', isActive: true },
    ];

    const blockRows = blocks.map((b) => [
      b.code,
      b.label,
      b.isActive ? 'BLOQUEADO NO SISTEMA S (CONFORME)' : 'PENDENTE DE BLOQUEIO',
      b.appliedDate || emitedAt.split(' ')[0],
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [['Código', 'Categoria de Bloqueio Sistema S', 'Situação Cadastral', 'Data Registro']],
      body: blockRows,
      theme: 'striped',
      headStyles: {
        fillColor: [126, 34, 206],
        textColor: 255,
        fontSize: 7.5,
        fontStyle: 'bold',
      },
      styles: { fontSize: 7.5, cellPadding: 0.9, overflow:'linebreak' },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 20 },
        2: { fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 2.5;
    }
  }

  if(includes('financialSummary'))currentY = appendFinancialSummary(doc, task, currentY);
  if(includes('payments'))currentY = appendExecutivePayments(doc, task, currentY, issuedAt);
  if(includes('checklist'))currentY = appendProcessChecklist(doc, task, currentY);

  // 5. STATUS ATUAL, SLA DE 48H E HISTÓRICO
  if(includes('sla')){
  if (currentY > pageHeight - 38) {
    doc.addPage();
    currentY = 16;
  }

  const currentStage = stages.find((s) => s.id === task.currentStageId);
  const sla = calculateProcessSLA(task,stages,issuedAt);
  const postApprovalStage=isStageAfterApproval(task.currentStageId,stages);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('5. Controle Operacional de Prazos (SLA 48h) & Auditoria', 14, currentY);

  currentY += 3;
  const operationalRows = [
    [
      'Etapa Atual:', currentStage?.name || 'Não definida',
      'Início da Etapa:', formatDateTime(task.currentStageStartedAt),
    ],
    [
      'Prazo Limite (48h):', postApprovalStage?'NÃO APLICÁVEL — APÓS APROVAÇÃO':formatDateTime(task.currentStageDeadlineAt),
      'Situação do SLA:', sla.statusLabel,
    ],
    [
      postApprovalStage?'Tempo nesta etapa:':'Tempo Restante / Atraso:', postApprovalStage?sla.formattedElapsed:sla.formattedRemaining,
      'Histórico de Violação de Prazo:', task.isOverdueEver ? 'REGISTRO DE ATRASO ANTERIOR' : 'NO PRAZO',
    ],
    [
      'Status de Arquivamento:',
      task.isArchived
        ? `ARQUIVADO (${task.archiveDestination || 'Arquivo Geral'} em ${task.archivedAt ? formatDateTime(task.archivedAt) : 'Sim'})`
        : 'EM TRAMITAÇÃO ATIVA',
      'Observações do Arquivo:', task.archiveNotes || 'Nenhuma restrição',
    ],
  ];

  autoTable(doc, {
    startY: currentY,
    body: operationalRows,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 0.9, overflow:'linebreak' },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 44 },
      1: { cellWidth: 48 },
      2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 44 },
      3: { cellWidth: 46, fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 2.5;

  }
  if(includes('history'))currentY = appendExecutiveHistory(doc,task,currentY);

  // 6. COMENTÁRIO OFICIAL PADRONIZADO DO PROCESSO
  if(includes('officialComment')||includes('paymentComment')||includes('accountingComments')){
  const commentsGenerated = includes('officialComment')||includes('paymentComment')?getGeneratedCommentsForTask(task):{processComment:'',paymentComment:''};
  // Atualiza somente a linha factual ausente, preservando comentários personalizados.
  const savedProcessComment = task.generatedProcessComment || commentsGenerated.processComment;
  const processCommentText = includes('officialComment')?finalCommentText(withAdministrativeDefaultingDate(task,savedProcessComment),true):'';
  const paymentCommentText = includes('paymentComment')?finalCommentText(task.generatedPaymentComment || commentsGenerated.paymentComment,true):'';

  // Renderiza comentários como texto simples, sem grade ou bordas. Cada linha pode
  // continuar na página seguinte sem deslocar o comentário inteiro.
  const writeComment = (heading: string, content: string, headingColor: [number, number, number]) => {
    const left = 14;
    const right = 14;
    const bottom = pageHeight - 16;
    const lineHeight = 3.2;
    const headingHeight = 4.5;
    if (currentY + headingHeight + lineHeight > bottom) {
      doc.addPage();
      currentY = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...headingColor);
    doc.text(heading, left, currentY);
    currentY += headingHeight;
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    for (const sourceLine of content.split(/\r?\n/)) {
      const lines = sourceLine ? doc.splitTextToSize(sourceLine, pageWidth - left - right) as string[] : [''];
      for (const line of lines) {
        if (currentY + lineHeight > bottom) {
          doc.addPage();
          currentY = 16;
        }
        if (line) doc.text(line, left, currentY);
        currentY += lineHeight;
      }
    }
    currentY += 3;
  };
  if(includes('officialComment'))writeComment('6. Comentário Padronizado Oficial do Processo', processCommentText, [15, 23, 42]);
  if (includes('paymentComment')&&paymentCommentText) {
    writeComment('Comentário para Processo de Pagamento / Tesouraria:', paymentCommentText, [30, 58, 138]);
  }

  if(includes('accountingComments'))for (const [model,content] of Object.entries(task.generatedFinancialComments||{})) {
    if (content.trim()) writeComment('Registro contábil salvo: '+model,content,[15,23,42]);
  }

  }
  // Campo de Assinaturas e Autenticação
  if(includes('signatures')){
  if (currentY > pageHeight - 40) {
    doc.addPage();
    currentY = 16;
  }

  if (currentY > pageHeight - 55) { doc.addPage(); currentY = 16; }
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('DECLARAÇÃO DE CONFERÊNCIA E HOMOLOGAÇÃO:', 14, currentY);
  currentY += 12;

  const colWidth = (pageWidth - 44) / 3;
  doc.setDrawColor(148, 163, 184);
  doc.line(14, currentY, 14 + colWidth, currentY);
  doc.line(22 + colWidth, currentY, 22 + colWidth * 2, currentY);
  doc.line(30 + colWidth * 2, currentY, 30 + colWidth * 3, currentY);

  currentY += 3;
  doc.setFontSize(7);
  doc.text('Responsável pelo Processo', 14 + colWidth / 2, currentY, { align: 'center' });
  doc.text('Conferência Jurídica / Distratos', 22 + colWidth * 1.5, currentY, { align: 'center' });
  doc.text('Depto Financeiro / Liquidação', 30 + colWidth * 2.5, currentY, { align: 'center' });

  }
  if(!complete&&doc.getNumberOfPages()===1&&currentY===contentStartY){
    doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(71,85,105);
    doc.text('Nenhuma informação disponível nas seções selecionadas.',14,currentY);
  }
  // Rodapé das páginas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `FLOWREPORT EPR | Página ${i} de ${totalPages} | Emissão Eletrônica`,
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
  }

  return doc;
}
export function exportProcessFullPDF(task:ProcessTask,stages:Stage[]=[],sections?:readonly IndividualReportSection[]){
  const issuedAt=new Date();
  const doc=buildIndividualProcessPDF(task,stages,sections,issuedAt);
  downloadPdf(doc, `Relatorio_Processo_${(task.processNumber||'sem_numero').replace(/[^a-zA-Z0-9_-]/g,'_')}_${issuedAt.toISOString().slice(0, 10)}.pdf`);
}

/**
 * Gera e baixa a Guia Oficial de Remessa e Arquivamento
 * para envio tanto para o Arquivo Geral quanto para o Depto Financeiro.
 */
export function exportArchiveRemittancePDF(tasks: ProcessTask[], singleProcessNumber?: string, options?:{explicitSelection?:boolean;batchId?:string;issuedAt?:Date}) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const issuedAt=options?.issuedAt??new Date();
  const emitedAt=issuedAt.toLocaleString('pt-BR',{timeZone:'America/Araguaina'});

  // Filtrar se for um processo específico ou todos os arquivados
  const targetTasks = getRemittanceTasks(tasks,singleProcessNumber,options?.explicitSelection).filter(t=>{
    const entry=options?.batchId?t.remittances?.find(row=>row.batchId===options.batchId):t.remittances?.[0];
    const destination=entry?.destination||t.archiveDestination||'Arquivo & Financeiro';
    return destination==='Arquivo Geral'||allowsFinanceArchiveProtocol(t);
  });
  if(!targetTasks.length)throw Error('Não há processos elegíveis para a guia de remessa. Processos digitais não integram o protocolo financeiro.');

  // Cabeçalho Oficial de Remessa
  let currentY = drawReportHeader(doc, 'GUIA DE REMESSA DE PROCESSOS', [
    `Destinação: ${[...new Set(targetTasks.map(t=>(options?.batchId?t.remittances?.find(row=>row.batchId===options.batchId):t.remittances?.[0])?.destination||t.archiveDestination||'Arquivo & Financeiro'))].join(' / ')} | Emissão: ${emitedAt}`,
    `Total de processos na remessa: ${targetTasks.length}`,
  ],false,false);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Relação Oficial de Dossiês para Custódia & Registro Contábil', 14, currentY);

  currentY += 4;

  const tableRows = targetTasks.map((t, idx) => {
    const liquidAmount = getAdministrativeRefund(t).finalAmount;
    const entry=options?.batchId?t.remittances?.find(row=>row.batchId===options.batchId):t.remittances?.[0];
    const dest=entry?.destination||t.archiveDestination||'Arquivo & Financeiro';
    return [
      (idx + 1).toString(),
      t.clientId || 'Não informado',
      t.clientName,
      t.clientDoc,
      t.category,
      `${t.enterprise} (${t.quadra}/${t.lote})`,
      formatBRL(liquidAmount),
      [dest,entry?.notes,validRecordedDelivery(entry)&&entry?.effectiveSentAt?"Entrega: "+formatRemittanceDelivery(entry.effectiveSentAt):"Entrega não confirmada"].filter(Boolean).join(" — "),
      processArchiveMediumLabel(t),
    ];
  });

  autoTable(doc, {
    startY: currentY,
    head: [[
      'Item',
      'ID Cliente',
      'Titular',
      'CPF',
      'Categoria',
      'Empreendimento',
      'Valor Líquido',
      'Destino',
      'Formato do arquivo',
    ]],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: 255,
      fontSize: 7,
      fontStyle: 'bold',
      halign: 'center',
    },
    styles: { fontSize: 6.5, cellPadding: 1.2 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 7 },
      1: { fontStyle: 'bold', cellWidth: 15 },
      2: { cellWidth: 28 },
      3: { cellWidth: 21 },
      4: { cellWidth: 20 },
      5: { cellWidth: 24 },
      6: { fontStyle: 'bold', halign: 'right', cellWidth: 18 },
      7: { cellWidth: 22 },
      8: { cellWidth: 27 },
    },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;
  // Individual inventory, preserving the format explicitly recorded for each document.
  const inventoryRows=targetTasks.map((t,index)=>[String(index+1),t.clientName||'Não informado',documentMediumInventory(t)]);
  autoTable(doc,{startY:currentY,head:[['Item','Titular','Relação de documentos e formato']],body:inventoryRows,theme:'grid',styles:{fontSize:7,cellPadding:1.2,overflow:'linebreak'},headStyles:{fillColor:[79,70,229]},columnStyles:{0:{cellWidth:10},1:{cellWidth:47},2:{cellWidth:125}},margin:{left:14,right:14,bottom:18},showHead:'everyPage'});
  currentY = (doc as any).lastAutoTable.finalY + 5;

  if (currentY > pageHeight - 60) {
    doc.addPage();
    currentY = 25;
  }

  // Remessas para Arquivo e Financeiro não incluem checklist individual.
  if (currentY > pageHeight - 60) { doc.addPage(); currentY = 20; }

  // Seção de Protocolo de Recebimento
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('TERMO DE PROTOCOLO E RECEBIMENTO DE DOSSIÊS:', 14, currentY);

  currentY += 15;
  const colWidth = (pageWidth - 44) / 3;

  doc.setDrawColor(148, 163, 184);
  doc.line(14, currentY, 14 + colWidth, currentY);
  doc.line(22 + colWidth, currentY, 22 + colWidth * 2, currentY);
  doc.line(30 + colWidth * 2, currentY, 30 + colWidth * 3, currentY);

  currentY += 4;
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Entregue por: Distratos & Atendimento', 14 + colWidth / 2, currentY, { align: 'center' });
  doc.text('Recebido por: Arquivo Central / Guarda', 22 + colWidth * 1.5, currentY, { align: 'center' });
  doc.text('Recebido por: Depto Financeiro / Contas', 30 + colWidth * 2.5, currentY, { align: 'center' });

  currentY += 6;
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Data: ____/____/______   Carimbo / Matrícula', 14 + colWidth / 2, currentY, { align: 'center' });
  doc.text('Data: ____/____/______   Carimbo / Matrícula', 22 + colWidth * 1.5, currentY, { align: 'center' });
  doc.text('Data: ____/____/______   Carimbo / Matrícula', 30 + colWidth * 2.5, currentY, { align: 'center' });

  // Rodapé
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Guia de Remessa para Arquivo & Financeiro • Página ${i} de ${totalPages}`,
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
  }

  downloadPdf(doc, `Guia_Remessa_Arquivo_Financeiro_${currentRemittanceDay(issuedAt)}.pdf`);
}

