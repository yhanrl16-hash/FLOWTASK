import type { ProcessTask } from '../types';
import type jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
export function getProcessChecklist(task: ProcessTask) {
  const admin = task.adminCancellationData;
  const agreement = task.agreementData;
  const rows: { item: string; status: string }[] = [];
  const add = (item: string, present: unknown) => rows.push({ item, status: present ? 'Informado' : 'Não informado' });
  add('Identificação do cliente (nome e CPF/CNPJ)', task.clientName && task.clientDoc);
  add('Identificação do imóvel (obra, quadra e lote)', task.enterprise && task.quadra && task.lote);
  add('Documentos anexados ao processo', task.documents?.length);
  add('Tela de distrato e valores de restituição', task.distratoData);
  if (task.category === 'Acordo Jurídico') {
    add('Dados do acordo jurídico', agreement);
    add('Valor do acordo', agreement && agreement.agreementAmount > 0);
    add('Quantidade de parcelas e primeiro vencimento', agreement?.installmentsCount && agreement.firstDueDate);
    add('Dados bancários do beneficiário', agreement?.clientBankDetails?.accountNumber || agreement?.clientBankDetails?.pixKey);
    if (agreement?.hasLawyerFeesOutsideAgreement) add('Honorários e vencimento do advogado', agreement.lawyerFeesAmount && agreement.lawyerFirstDueDate);
    add('Decisão de aprovação registrada', task.approvals?.length);
  } else {
    add('Data do processo para IPTU proporcional', admin?.calculationDate);
    add('Custas e encargos administrativos', admin);
    add('Parcelas e saldo final de restituição', admin?.refundBaseAmount !== undefined || admin?.refundDeductions?.length);
    if (task.category === 'Distrato Unilateral') {
      add('Data da foto da vistoria', admin?.inspectionPhotoDate);
      add('Dados de notificação / cartório', admin?.cartorioSentDate || admin?.cartorioNotificationNumber);
    }
    for (const item of admin?.conferenceData?.documents || []) rows.push({ item: `Documento: ${item.name}`, status: item.notApplicable ? 'Não se aplica' : item.checked ? 'Conferido' : 'Pendente' });
    for (const item of admin?.conferenceData?.rules || []) {
      if (task.category === 'Distrato Bilateral' && item.ruleCategory === 'vistoria') continue;
      rows.push({ item: item.title, status: item.checked ? 'Conferido' : 'Pendente' });
    }
    for (const item of admin?.conferenceData?.clientBlocks || []) rows.push({ item: `Bloqueio: ${item.label}`, status: item.status === 'liberado' ? 'Liberado' : item.status === 'bloqueado' ? 'Bloqueado' : 'Não verificado' });
  }
  return rows;
}
export function appendProcessChecklist(doc: jsPDF, task: ProcessTask, startY: number) {
  if (startY > doc.internal.pageSize.getHeight() - 50) { doc.addPage(); startY = 18; }
  doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
  const title = doc.splitTextToSize(`Checklist - ${task.category} - ${task.clientName||'Titular não informado'}`, doc.internal.pageSize.getWidth() - 28);
  doc.text(title, 14, startY);
  autoTable(doc, { startY: startY + title.length * 4 + 2, head: [['Item', 'Registro no sistema', 'Conferência manual']], body: getProcessChecklist(task).map(row => [row.item, row.status, '[  ]']), theme: 'grid', styles: { fontSize: 8, cellPadding: 0.9 }, columnStyles: { 0: { cellWidth: 'auto' }, 1: { cellWidth: 35 }, 2: { cellWidth: 35 } }, margin: { left: 14, right: 14, bottom: 18 } });
  let y = (doc as any).lastAutoTable.finalY + 4;
  if (y > doc.internal.pageSize.getHeight() - 20) { doc.addPage(); y = 18; }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
  doc.text('Informado indica disponibilidade do dado; não substitui a conferência e a aprovação do responsável.', 14, y);
  return y + 8;
}
