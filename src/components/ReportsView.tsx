import {clientBlockApplies} from '../services/clientBlocks';
import {BulkStageControls,type BulkStageAdvance} from './BulkStageControls';
import {dashboardSlaBucket,openingBuckets} from '../utils/dashboardMetrics';
import {dashboardSnapshot,dashboardIndicatorRows,dashboardMoneyRows,dashboardProcessSla} from '../utils/dashboardSnapshot';
import {resolveProcessPriority} from '../utils/processPriority';
import {getArchiveNavigationBuckets} from '../utils/archiveNavigation';
import {downloadPdf,downloadExport} from '../utils/exportDownload';
import { NewBadge } from './NewBadge';
import { drawReportHeader } from '../utils/reportBranding';
import { appendProcessChecklist } from '../utils/processChecklist';
import React, { useState } from 'react';
import {
  BarChart3,
  Download,
  Printer,
  FileSpreadsheet,
  Clock,
  AlertTriangle,
  Building,
  FileText,
  CheckCircle,
  Archive,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import {reportAutoTable as autoTable} from '../utils/reportModelTable';
import { ProcessTask, Stage, User } from '../types';
import { isStageAfterApproval, calculateProcessSLA, formatDateTime, formatDuration, isTaskClosed } from '../utils/sla';
import { exportArchiveRemittancePDF } from '../utils/processPdfExport';
import {buildReportOperationalMetrics,reportPeriodTasks,formatReportElapsed,type ReportPeriod} from '../utils/reportOperationalMetrics';
import {OperationalCharts} from './OperationalCharts';

interface ReportsViewProps {
  tasks: ProcessTask[];
  stages: Stage[];
  users: User[];
  now: Date;
  onOpenTask:(task:ProcessTask)=>void;
  onBulkStageAdvance?:BulkStageAdvance;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  tasks,
  stages,
  users,
  now,
  onOpenTask,
  onBulkStageAdvance,
}) => {
  const [selectedArchive,setSelectedArchive]=useState<string[]>([]);
  const [selectedOverdue,setSelectedOverdue]=useState<string[]>([]);
  const toggle=(id:string,set:React.Dispatch<React.SetStateAction<string[]>>)=>set(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [controlPeriod,setControlPeriod]=useState<ReportPeriod>('all');
  const controlMetrics=buildReportOperationalMetrics(reportPeriodTasks(tasks,now,controlPeriod),stages,now);
  const fullMetrics=buildReportOperationalMetrics(tasks,stages,now);

  const snapshot=React.useMemo(()=>dashboardSnapshot(tasks,stages,users,now),[tasks,stages,users,now]);
  const archiveBuckets=getArchiveNavigationBuckets(tasks,stages);
  const archiveTasks=archiveBuckets.sent;
  const archiveIds=archiveTasks.map(t=>t.id);
  const overdueIds=tasks.filter(t=>dashboardSlaBucket(t,stages,now)==='prazo_vencido'||t.isOverdueEver).map(t=>t.id);

  const departmentCounts: Record<string, number> = {};
  tasks.forEach((t) => {
    departmentCounts[t.department] = (departmentCounts[t.department] || 0) + 1;
  });

  const typeCounts: Record<string, number> = {};
  tasks.forEach((t) => {
    const category=t.category||'Não informado';
    typeCounts[category] = (typeCounts[category] || 0) + 1;
  });

  const stageAverages=stages.map(stage=>{
    const row=fullMetrics.stageRows.find(r=>r.id===stage.id);
    return {stage,count:row?.passages??0,avgFormatted:formatReportElapsed(row?.averageMs??null),avgMs:row?.averageMs??0};
  });

  const blockCounts: Record<string, number> = {};
  tasks.forEach(t => (t.clientBlocks || []).filter(block=>clientBlockApplies(t,block)).forEach(block => {
    blockCounts[block] = (blockCounts[block] || 0) + 1;
  }));
  const subtotalRows = (counts: Record<string, number>) =>
    Object.entries(counts).sort((a,b) => a[0].localeCompare(b[0], 'pt-BR'));

  // Client-side PDF Generation with jsPDF & jspdf-autotable
  const handleDownloadPDF = () => {
    try {
      setIsGeneratingPdf(true);
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const emitedAt = now.toLocaleString('pt-BR',{timeZone:'America/Araguaina'});

      let currentY = drawReportHeader(doc, 'RELATÓRIO GERENCIAL DE PROCESSOS E SLA', [
        `Emissão: ${emitedAt} | Controle de prazos e tarefas administrativas`,
      ],false,false);

      // Section: Resumo de Indicadores
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('1. Resumo Executivo e Indicadores de Conformidade', 14, currentY);

      currentY += 5;
      autoTable(doc, {
        startY: currentY,
        head: [['Total Processos', 'Em etapa final', 'Em Andamento', 'SLA Vencido Atualmente', 'Histórico com Atraso']],
        body: [[
          tasks.length.toString(),
          snapshot.emEtapaFinalCount.toString(),
          snapshot.activeCount.toString(),
          snapshot.vencidos.toString(),
          snapshot.historicalOverdue.toString(),
        ]],
        theme: 'grid',
        headStyles: {
          fillColor: [79, 70, 229], // indigo-600
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 8,
          halign: 'center',
        },
        bodyStyles: {
          fontSize: 9,
          halign: 'center',
          fontStyle: 'bold',
        },
        margin: { left: 14, right: 14 },
      });

      currentY = (doc as any).lastAutoTable.finalY+4;

      // Indicadores da visão geral, com as mesmas funções e o mesmo instante.
      const dashboardSections=[
        {title:'Indicadores da Dashboard - base completa',head:['Indicador','Resultado'],rows:dashboardIndicatorRows(snapshot)},
        {title:'Indicadores financeiros da Dashboard',head:['Rubrica','Valor','Registros válidos'],rows:dashboardMoneyRows(snapshot)},
        {title:'Qualidade dos dados financeiros',head:['Indicador','Ocorrências'],rows:[['Sem fonte confirmada',String(snapshot.finance.unverified)],['Pagamentos inválidos ou duplicados',String(snapshot.finance.invalidPayments)]]},
        {title:'Volume por etapa',head:['Etapa','Processos'],rows:snapshot.stageStats.filter(row=>row.count>0).map(row=>[row.stage.name,String(row.count)])},
        {title:'Novos processos - últimos 7 dias',head:['Data','Processos'],rows:openingBuckets(tasks,now,'week').map(row=>[row.label,String(row.value)])},
        {title:'Novos processos - últimos 30 dias',head:['Data','Processos'],rows:openingBuckets(tasks,now,'month').map(row=>[row.label,String(row.value)])},
        {title:'Novos processos - últimos 12 meses',head:['Mês','Processos'],rows:openingBuckets(tasks,now,'year').map(row=>[row.label,String(row.value)])},
        {title:'Prioridades operacionais ativas',head:['Prioridade','Processos'],rows:Object.entries(snapshot.priorityCounts).filter(([,count])=>count>0).map(([priority,count])=>[priority.toUpperCase(),String(count)])},
      ];
      for(const section of dashboardSections){
        if(currentY>240){doc.addPage();currentY=20;}
        doc.setFontSize(10);doc.setFont('helvetica','bold');doc.setTextColor(30,41,59);
        doc.text(section.title,14,currentY);
        autoTable(doc,{startY:currentY+4,head:[section.head],body:section.rows.length?section.rows:[['Sem registros','—']],theme:'grid',headStyles:{fillColor:[30,58,110],textColor:255},styles:{fontSize:8},margin:{left:14,right:14,bottom:18}});
        currentY=(doc as any).lastAutoTable.finalY+4;
      }
      // Subtotais independentes por categoria, departamento e bloqueio.
      const subtotalSections = [
        { title: 'Subtotais por tipo de processo', rows: subtotalRows(typeCounts) },
        { title: 'Subtotais por departamento', rows: subtotalRows(departmentCounts) },
        { title: 'Subtotais por bloqueio aplicável do titular', rows: subtotalRows(blockCounts) },
      ];
      for (const section of subtotalSections) {
        if (currentY > 245) { doc.addPage(); currentY = 20; }
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text(section.title, 14, currentY);
        autoTable(doc, {
          startY: currentY + 3,
          head: [['Classificação', 'Subtotal de processos']],
          body: [...(section.rows.length ? section.rows.map(([name, count]) => [name, String(count)]) : [['Sem registros', '0']]), ['TOTAL DAS OCORRÊNCIAS', String(section.rows.reduce((sum, row) => sum + row[1], 0))]],
          theme: 'grid',
          headStyles: { fillColor: [79,70,229], textColor: 255 },
          margin: { left: 14, right: 14 },
        });
        currentY = (doc as any).lastAutoTable.finalY+4;
      }

      // O painel operacional é exportado com o mesmo período selecionado.
      if(currentY>220){doc.addPage();currentY=20;}
      doc.setFontSize(11);
      doc.setFont('helvetica','bold');
      doc.setTextColor(30,41,59);
      doc.text(controlPeriod==='all'?'Indicadores operacionais - histórico completo':'Indicadores operacionais - últimos '+controlPeriod+' dias',14,currentY);
      autoTable(doc,{
        startY:currentY+4,
        head:[['Indicador','Resultado','Amostra / critério']],
        body:[
          ['Tempo médio por etapa concluída',formatReportElapsed(controlMetrics.averageCompletedStageMs),String(controlMetrics.completedStageSamples)+' passagens encerradas'],
          ['Tempo mediano por etapa concluída',formatReportElapsed(controlMetrics.medianCompletedStageMs),'Passagens encerradas com datas válidas'],
          ['Tempo médio até conclusão registrada',formatReportElapsed(controlMetrics.averageCompletionMs),String(controlMetrics.completionSamples)+' conclusões datadas'],
          ['Cumprimento de SLA',controlMetrics.slaCompliancePercent===null?'Sem registros':controlMetrics.slaCompliancePercent.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%',controlMetrics.withinSla+'/'+controlMetrics.measuredSla+' passagens aferidas'],
          ['Processos com retrabalho',String(controlMetrics.reworkCount),'Encaminhamento para correção registrado'],
          ['Processos em andamento',String(controlMetrics.pending),'Não encerrados'],
          ['Total no período',String(controlMetrics.total),'Abertura no intervalo selecionado'],
          ['Concluídos / encerrados',String(controlMetrics.closed),'Etapa encerrada ou arquivamento registrado'],
        ],
        theme:'grid',headStyles:{fillColor:[30,64,175],textColor:255},bodyStyles:{fontSize:8},
        margin:{left:14,right:14},
      });
      currentY=(doc as any).lastAutoTable.finalY+4;
      for(const section of [
       {title:'Etapas no período selecionado',head:['Etapa','Volume atual','Passagens','Tempo médio','Mediana'],rows:controlMetrics.stageRows.map(row=>[row.name,String(row.current),String(row.passages),formatReportElapsed(row.averageMs),formatReportElapsed(row.medianMs)])},
       {title:'Prioridades anteriores à aprovação - período selecionado',head:['Prioridade','Processos'],rows:controlMetrics.priorityRows.map(([priority,count])=>[priority.toUpperCase(),String(count)])},
       {title:'Processos pendentes mais antigos - período selecionado',head:['Processo','Etapa','Responsável','Tempo na etapa','SLA'],rows:controlMetrics.oldestPending.map(row=>[row.processNumber,row.stage,row.assignee,formatReportElapsed(row.durationMs),row.status])},
      ]){
       if(currentY>240){doc.addPage();currentY=20;}
       doc.setFontSize(10);doc.setFont('helvetica','bold');doc.setTextColor(30,41,59);doc.text(section.title,14,currentY);
       autoTable(doc,{startY:currentY+4,head:[section.head],body:section.rows.length?section.rows:[['Sem registros']],theme:'grid',headStyles:{fillColor:[30,58,110],textColor:255},styles:{fontSize:8},margin:{left:14,right:14,bottom:18}});
       currentY=(doc as any).lastAutoTable.finalY+4;
      }
      if(currentY>230){doc.addPage();currentY=20;}

      // Section: Processos Críticos / Vencidos
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(190, 18, 60); // rose-700
      doc.text('2. Processos com Violação de SLA de 48 Horas (Críticos / Atrasados)', 14, currentY);

      currentY += 4;
      const overdueTableRows = tasks
        .filter((t) => {
          const sla = calculateProcessSLA(t, stages, now);
          return dashboardSlaBucket(t,stages,now)==='prazo_vencido' || t.isOverdueEver;
        })
        .map((t) => {
          const sla = calculateProcessSLA(t, stages, now);
          const stageName = stages.find((s) => s.id === t.currentStageId)?.name || '';
          const delayText = dashboardProcessSla(t,stages,now).delayText;
          return [
            t.clientName,
            stageName,
            t.currentAssignee,
            formatDateTime(t.currentStageStartedAt),
            delayText,
          ];
        });

      if (overdueTableRows.length > 0) {
        autoTable(doc, {
          startY: currentY,
          head: [['Cliente', 'Etapa', 'Responsável', 'Início Etapa', 'Atraso SLA']],
          body: overdueTableRows,
          theme: 'striped',
          headStyles: {
            fillColor: [225, 29, 72], // rose-600
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 7.5,
          },
          bodyStyles: {
            fontSize: 7.5,
            textColor: 50,
          },
          alternateRowStyles: {
            fillColor: [255, 241, 242], // rose-50
          },
          columnStyles: {
            0: { fontStyle: 'bold', cellWidth: 26 },
            4: { fontStyle: 'bold', textColor: [190, 18, 60] },
          },
          margin: { left: 14, right: 14 },
        });
        currentY = (doc as any).lastAutoTable.finalY+4;
      } else {
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(100);
        doc.text('Nenhum processo com atraso ou violação de SLA registrado.', 14, currentY + 4);
        currentY += 10;
      }

      // Check for page break if needed
      if (currentY > 220) {
        doc.addPage();
        currentY = 20;
      }

      // Section: Produtividade por Responsável
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text('3. Desempenho e Produtividade por Responsável', 14, currentY);

      currentY += 4;
      const responsibleRows=snapshot.responsibleStats.map(row=>[row.user.name,row.user.department,String(row.total),String(row.emAndamento),String(row.vencidas),String(row.finalizadas),row.avgDuration]);

      autoTable(doc, {
        startY: currentY,
        head: [['Responsável', 'Departamento', 'Total Atribuído', 'Em Andamento', 'Vencidas', 'Finalizadas', 'Tempo médio']],
        body: responsibleRows,
        theme: 'grid',
        headStyles: {
          fillColor: [51, 65, 85], // slate-700
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 7.5,
        },
        bodyStyles: {
          fontSize: 7.5,
        },
        columnStyles: {
          0: { fontStyle: 'bold' },
          4: { fontStyle: 'bold', textColor: [190, 18, 60] },
          5: { fontStyle: 'bold', textColor: [16, 185, 129] },
        },
        margin: { left: 14, right: 14 },
      });

      currentY = (doc as any).lastAutoTable.finalY+4;

      // Check for page break
      if (currentY > 220) {
        doc.addPage();
        currentY = 20;
      }

      // Section: Lista Completa de Processos Ativos
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text('4. Relação Completa de Todos os Processos Cadastrados', 14, currentY);

      currentY += 4;
      const allTaskRows = tasks.map((t) => {
        const sla=dashboardProcessSla(t,stages,now);
        const stageName = stages.find((s) => s.id === t.currentStageId)?.name || '';
        return [
          t.processNumber,
          t.taskName||'',
          t.clientName,
          `${t.quadra}/${t.lote}`,
          stageName,
          t.currentAssignee,
          sla.label,
          resolveProcessPriority(t,stages,now).level.toUpperCase(),
        ];
      });

      autoTable(doc, {
        startY: currentY,
        head: [['Processo', 'Tarefa', 'Cliente', 'Qd/Lt', 'Etapa', 'Responsável', 'Status SLA', 'Prioridade']],
        body: allTaskRows,
        theme: 'striped',
        headStyles: {
          fillColor: [79, 70, 229],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 7,
        },
        bodyStyles: {
          fontSize: 7,
        },
        columnStyles: {
          0: { fontStyle: 'bold' },
        },
        margin: { left: 14, right: 14 },
      });

      currentY = (doc as any).lastAutoTable.finalY+4;
      for (const task of tasks) currentY = appendProcessChecklist(doc, task, currentY);

      // Footer Page numbers
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184); // slate-400
        doc.text(
          `Relatório de SLA 48h • Página ${i} de ${totalPages}`,
          pageWidth / 2,
          doc.internal.pageSize.getHeight() - 8,
          { align: 'center' }
        );
      }

      // Save PDF
      const fileName = `Relatorio_GestaoFluxo_SLA48h_${new Date().toISOString().slice(0, 10)}.pdf`;
      downloadPdf(doc,fileName);

      setIsGeneratingPdf(false);
      setPdfError(null);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err: any) {
      console.warn('Aviso gerando PDF:', err?.message || err);
      setIsGeneratingPdf(false);
      setPdfError('Não foi possível gerar o arquivo PDF. Tente novamente ou use a opção de Exportar CSV.');
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'Processo',
      'Tarefa',
      'Tipo',
      'Cliente',
      'CPF_CNPJ',
      'Empreendimento',
      'Quadra',
      'Lote',
      'SPE',
      'Etapa_Atual',
      'Responsavel',
      'Departamento',
      'Prioridade',
      'Data_Abertura',
      'Prazo_Etapa',
      'Status_SLA',
      'Atraso_Horas',
      'Bloqueios_Titular',
    ];

    const rows = tasks.map((t) => {
      const sla=dashboardProcessSla(t,stages,now);
      const stageName = stages.find((s) => s.id === t.currentStageId)?.name || '';
      const delayHours = sla.delayHours;

      return [
        `"${t.processNumber}"`,
        `"${(t.taskName||'').replace(/"/g, '""')}"`,
        `"${t.category||'Não informado'}"`,
        `"${(t.clientName||'').replace(/"/g, '""')}"`,
        `"${t.clientDoc}"`,
        `"${t.enterprise}"`,
        `"${t.quadra}"`,
        `"${t.lote}"`,
        `"${t.companySpe}"`,
        `"${stageName}"`,
        `"${t.currentAssignee}"`,
        `"${t.department}"`,
        `"${resolveProcessPriority(t,stages,now).level}"`,
        `"${formatDateTime(t.openedAt)}"`,
        `"${sla.bucket==='sem_sla'?'Não aplicável':formatDateTime(t.currentStageDeadlineAt)}"`,
        `"${sla.label}"`,
        delayHours,
        `"${(t.clientBlocks || []).join(' | ').replace(/"/g, '""')}"`,
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    downloadExport(blob,`Relatorio_Processos_SLA48h_${new Date().toISOString().slice(0, 10)}.csv`);

  };

  return (
    <div className="ft-reports-view space-y-6 pb-12 print:p-0">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            Relatórios Gerenciais & Métricas de SLA<NewBadge feature="report-category-checklists-v1" label="Checklists por tipo de processo e cabeçalho revisado" />
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Estatísticas de conformidade com prazo de 48h, tempos médios por etapa e responsáveis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Download PDF Button with jsPDF */}
          <button
            onClick={handleDownloadPDF}
            disabled={isGeneratingPdf}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-2xs transition active:scale-95 cursor-pointer"
            title="Baixar Relatório em PDF formatado"
          >
            <Download className="w-4 h-4" />
            {isGeneratingPdf ? 'Gerando PDF...' : 'Baixar Relatório PDF'}
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition active:scale-95 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Exportar Excel / CSV
          </button>

          <button
            onClick={() => exportArchiveRemittancePDF(archiveTasks,undefined,{explicitSelection:true})}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white shadow-2xs transition active:scale-95 cursor-pointer"
            title="Gerar Guia de Remessa dos Processos Arquivados para o Arquivo e Financeiro"
          >
            <Archive className="w-4 h-4" />
            Guia de Remessa (Arquivo & Financeiro)
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      </div>

      {downloadSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2 font-semibold">
          <CheckCircle className="w-4 h-4 text-emerald-600" />
          <span>Relatório preparado. Use o link de download se ele não iniciou automaticamente.</span>
        </div>
      )}

      {pdfError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center justify-between gap-2 font-semibold">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <span>{pdfError}</span>
          </div>
          <button
            type="button"
            onClick={() => setPdfError(null)}
            className="text-xs text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <section aria-label="Painel de controle operacional" className="rounded-2xl border border-cyan-300 bg-white p-4 text-slate-900 shadow-sm sm:p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-950">Painel de Controle Operacional</h2>
            <p className="text-xs text-slate-700">Tempos e produtividade a partir dos registros reais. Sem estimativas para dados ausentes.</p>
          </div>
          <label className="flex flex-col gap-1 text-xs font-bold text-slate-800">Período de abertura
            <select aria-label="Filtrar indicadores operacionais por período de abertura" value={controlPeriod}
              onChange={e=>setControlPeriod(e.target.value as ReportPeriod)}
              className="rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-950">
              <option value="all">Todo o histórico</option>
              <option value="7">Últimos 7 dias</option>
              <option value="30">Últimos 30 dias</option>
              <option value="90">Últimos 90 dias</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-slate-600">O filtro considera a abertura do processo e também é aplicado à seção de indicadores operacionais do PDF. A visão geral da Dashboard, os demais totais e o CSV usam a base completa.</p>
        <OperationalCharts metrics={controlMetrics} onOpenTask={onOpenTask}/>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {label:'Tempo médio por passagem',value:formatReportElapsed(controlMetrics.averageCompletedStageMs),sub:`${controlMetrics.completedStageSamples} etapas encerradas`},
            {label:'Mediana por passagem',value:formatReportElapsed(controlMetrics.medianCompletedStageMs),sub:'Reduz distorção de casos extremos'},
            {label:'Conclusão do processo',value:formatReportElapsed(controlMetrics.averageCompletionMs),sub:`${controlMetrics.completionSamples} conclusões com datas válidas`},
            {label:'SLA cumprido',value:controlMetrics.slaCompliancePercent===null?'Sem registros':controlMetrics.slaCompliancePercent.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%',sub:`${controlMetrics.withinSla}/${controlMetrics.measuredSla} passagens aferidas`},
            {label:'Em andamento',value:String(controlMetrics.pending),sub:'Não concluídos, cancelados nem arquivados'},
            {label:'Concluídos / encerrados',value:String(controlMetrics.closed),sub:'Etapa encerrada ou arquivamento registrado'},
            {label:'Processos com retrabalho',value:String(controlMetrics.reworkCount),sub:'Encaminhamento para correção registrado'},
            {label:'Total no período',value:String(controlMetrics.total),sub:'Processos com abertura no intervalo'},
          ].map(item=><div key={item.label} className="rounded-xl border border-slate-300 bg-slate-50 p-3">
            <p className="text-xs font-bold text-slate-700">{item.label}</p>
            <p className="mt-1 break-words text-xl font-extrabold text-indigo-800">{item.value}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{item.sub}</p>
          </div>)}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="ft-operational-table overflow-x-auto rounded-lg border border-slate-300">
            <h3 className="ft-operational-table-title border-b px-3 py-2 text-sm font-bold">Gargalos por etapa</h3>
            <table className="w-full text-left text-xs"><thead><tr><th className="p-2">Etapa</th><th className="p-2">Atuais</th><th className="p-2">Tempo médio encerrado</th><th className="p-2">Amostra</th></tr></thead>
              <tbody>{controlMetrics.stageRows.map(row=><tr key={row.id} className="ft-operational-table-row border-t">
                <td className="p-2 font-semibold">{row.name}</td><td className="p-2">{row.current}</td><td className="p-2">{formatReportElapsed(row.averageMs)}</td><td className="p-2">{row.passages}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="ft-operational-table overflow-x-auto rounded-lg border border-slate-300">
            <h3 className="ft-operational-table-title border-b px-3 py-2 text-sm font-bold">Processos há mais tempo na etapa atual</h3>
            <table className="w-full text-left text-xs"><thead><tr><th className="p-2">Processo</th><th className="p-2">Etapa / responsável</th><th className="p-2">Tempo</th><th className="p-2">SLA</th></tr></thead>
              <tbody>{controlMetrics.oldestPending.map(item=><tr key={item.id} className="ft-operational-table-row border-t">
                <td className="p-2 font-bold">{item.processNumber}</td><td className="p-2">{item.stage}<span className="ft-operational-table-muted block">{item.assignee}</span></td>
                <td className="p-2">{formatReportElapsed(item.durationMs)}</td><td className="p-2">{item.status}</td>
              </tr>)}</tbody>
            </table>
            {!controlMetrics.oldestPending.length&&<p className="p-3 text-xs text-slate-600">Nenhum processo pendente com data válida.</p>}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
          <h3 className="mb-2 text-sm font-bold text-slate-950">Prioridades antes da aprovação</h3>
          <div className="flex flex-wrap gap-2">{controlMetrics.priorityRows.map(([priority,count])=><button key={priority} type="button" onClick={()=>{const button=document.querySelector<HTMLButtonElement>('button[data-priority-level="'+priority+'"]');button?.click();button?.scrollIntoView({behavior:'smooth',block:'center'});}} className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-bold text-slate-800 hover:border-indigo-600 hover:bg-indigo-50" title="Visualizar processos anteriores à aprovação nesta prioridade">{priority.toUpperCase()}: {count}</button>)}</div>
          {!controlMetrics.priorityRows.length&&<p className="text-xs text-slate-600">Sem registros neste período.</p>}
        </div>
        <p className="ft-report-methodology rounded-lg border border-slate-500/60 px-3 py-3 text-xs leading-relaxed"><strong>Metodologia:</strong> tempos por etapa usam início e fim gravados em timers encerrados. SLA considera somente passagens efetivamente aferidas e etapas com SLA aplicável. Tramitação e permanência em etapas sem SLA continuam visíveis, mas não contam como violação de prazo. O tempo total de conclusão requer abertura e conclusão registradas.</p>
      </section>

      <div className="ft-report-status-grid grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Em etapa final
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1">{snapshot.emEtapaFinalCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Em etapa final registrada</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Em andamento
          </div>
          <div className="text-2xl font-black text-indigo-700 mt-1">{snapshot.activeCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Ativos, inclusive sem SLA</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-rose-200 bg-rose-50/20 shadow-xs">
          <div className="text-xs font-bold text-rose-800 uppercase tracking-wider">
            Atualmente Vencidos
          </div>
          <div className="text-2xl font-black text-rose-700 mt-1">{snapshot.vencidos}</div>
          <div className="text-[11px] text-rose-600 font-medium mt-0.5">SLA 48h violado</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/20 shadow-xs">
          <div className="text-xs font-bold text-amber-800 uppercase tracking-wider">
            Passaram do Prazo (Histórico)
          </div>
          <div className="text-2xl font-black text-amber-900 mt-1">
            {snapshot.historicalOverdue}
          </div>
          <div className="text-[11px] text-amber-700 font-medium mt-0.5">Registros com atraso</div>
        </div>
      </div>

      <section className="ft-report-subtotals grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          { title: 'Subtotal por tipo de processo', rows: subtotalRows(typeCounts) },
          { title: 'Subtotal por departamento', rows: subtotalRows(departmentCounts) },
          { title: 'Subtotal por bloqueio aplicável do titular', rows: subtotalRows(blockCounts) }
        ].map(section => (
          <div key={section.title} className="ft-report-subtotal-card bg-white border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-900 mb-3">{section.title}</h3>
            {section.rows.map(([name,count]) => <div key={name} className="flex justify-between gap-2 border-b border-slate-100 py-2 text-xs"><span>{name}</span><strong>{count}</strong></div>)}
            {!section.rows.length && <p className="text-xs text-slate-500">Sem registros.</p>}
            <div className="flex justify-between pt-3 text-sm font-bold"><span>Total de ocorrências</span><span>{section.rows.reduce((sum,row) => sum + row[1],0)}</span></div>
            {section.title.includes('bloqueio') && <p className="text-[11px] text-slate-500 mt-2">Um processo pode ter mais de um bloqueio.</p>}
          </div>
        ))}
      </section>
      <div className="ft-report-details grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            Tempo Médio por Etapa
          </h3>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {stageAverages.map(({ stage, count, avgFormatted }) => (
              <div key={stage.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-800">{stage.order}. {stage.name}</span>
                  <span className="text-[10px] text-slate-400 ml-2">({count} passagens registradas)</span>
                </div>
                <span className="ft-report-stage-duration font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  {avgFormatted}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <Building className="w-4 h-4 text-indigo-600" />
              Volume por Departamento / Setor
            </h3>
            <div className="space-y-2">
              {Object.entries(departmentCounts).map(([dept, count]) => (
                <div key={dept} className="ft-report-volume-row flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-lg">
                  <span className="font-medium text-slate-800">{dept}</span>
                  <span className="font-bold text-slate-900 font-mono">{count} processo(s)</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              Volume por Tipo de Processo
            </h3>
            <div className="space-y-2">
              {Object.entries(typeCounts).map(([type, count]) => (
                <div key={type} className="ft-report-volume-row flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-lg">
                  <span className="font-medium text-slate-800">{type}</span>
                  <span className="font-bold text-indigo-700 font-mono">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SEÇÃO DE PROCESSOS ARQUIVADOS & REMESSA PARA ARQUIVO GERAL E FINANCEIRO */}
      <details className="ft-report-archive bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4"><summary className="cursor-pointer font-semibold text-sm text-purple-800 mb-3">Exibir processos encaminhados / arquivados ({archiveTasks.length})</summary>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Archive className="w-4 h-4 text-purple-600" />
              Processos Encaminhados / Arquivados & Guia de Remessa (Arquivo Geral & Depto Financeiro)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Relação de processos encaminhados para Arquivo/Financeiro e dossiês arquivados. Encaminhar uma demanda não finaliza o processo.
            </p>
          </div>

          <button
            onClick={() => exportArchiveRemittancePDF(archiveTasks,undefined,{explicitSelection:true})}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white shadow-xs transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            Gerar Guia de Remessa em PDF
          </button>
        </div>

        {onBulkStageAdvance&&<BulkStageControls stages={stages} ids={selectedArchive} visibleIds={archiveIds} onSelectAll={checked=>setSelectedArchive(checked?archiveIds:[])} onAdvance={onBulkStageAdvance} onSucceeded={ids=>setSelectedArchive(old=>old.filter(id=>!ids.includes(id)))}/>}
        {archiveTasks.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="ft-report-archive-table w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-purple-50/50 border-b border-purple-100 text-purple-900 font-bold uppercase text-[10px]">
                  <th className="py-2.5 px-3">Processo</th>
                  <th className="py-2.5 px-3">ID Cliente</th>
                  <th className="py-2.5 px-3">Titular</th>
                  <th className="py-2.5 px-3">Categoria</th>
                  <th className="py-2.5 px-3">Loteamento / Quadra / Lote</th>
                  <th className="py-2.5 px-3">Destino da Remessa</th>
                  <th className="py-2.5 px-3">Data do Encaminhamento</th>
                  <th className="py-2.5 px-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {archiveTasks
                  .map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-purple-800">{onBulkStageAdvance&&<input type="checkbox" className="mr-2" aria-label={'Selecionar '+t.processNumber} checked={selectedArchive.includes(t.id)} onChange={()=>toggle(t.id,setSelectedArchive)}/>} {t.processNumber}</td>
                      <td className="py-2 px-3 font-mono text-slate-600">{t.clientId || 'CLI-0000'}</td>
                      <td className="py-2 px-3 font-semibold text-slate-900">{t.clientName}</td>
                      <td className="py-2 px-3 text-slate-700">{t.category}</td>
                      <td className="py-2 px-3 text-slate-600">{t.enterprise} ({t.quadra}/{t.lote})</td>
                      <td className="py-2 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                          {t.remittances?.[0]?.destination || t.archiveDestination || 'Arquivo & Financeiro'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-500 font-mono">
                        {(t.remittances?.[0]?.sentAt||t.archivedAt) ? formatDateTime(t.remittances?.[0]?.sentAt||t.archivedAt!) : 'Registrado'}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          onClick={() => exportArchiveRemittancePDF([t], t.processNumber)}
                          className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                        >
                          Guia Individual
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
            Nenhum processo encaminhado ou arquivado no momento. Ao abrir os detalhes de um processo, clique em <strong>"Arquivar"</strong> para incluir nesta remessa oficial.
          </div>
        )}
      </details>

      <details className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4"><summary className="cursor-pointer font-semibold text-sm text-rose-800 mb-3">Exibir processos com histórico de SLA vencido</summary>
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            Processos que Ultrapassaram o SLA de 48 Horas
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Conforme a Seção 4 e 23, o sistema mantém o histórico de atraso gravado permanentemente.
          </p>
        </div>

        {onBulkStageAdvance&&<BulkStageControls stages={stages} ids={selectedOverdue} visibleIds={overdueIds} onSelectAll={checked=>setSelectedOverdue(checked?overdueIds:[])} onAdvance={onBulkStageAdvance} onSucceeded={ids=>setSelectedOverdue(old=>old.filter(id=>!ids.includes(id)))}/>}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px]">
                <th className="py-2.5 px-3">Processo</th>
                <th className="py-2.5 px-3">Tarefa</th>
                <th className="py-2.5 px-3">Cliente</th>
                <th className="py-2.5 px-3">Etapa do Atraso</th>
                <th className="py-2.5 px-3">Responsável</th>
                <th className="py-2.5 px-3">Início</th>
                <th className="py-2.5 px-3">Vencimento</th>
                <th className="py-2.5 px-3 text-right">Tempo de Atraso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tasks
                .filter((t) => {
                  const sla = calculateProcessSLA(t, stages, now);
                  return dashboardSlaBucket(t,stages,now)==='prazo_vencido' || t.isOverdueEver;
                })
                .map((t) => {
                  const sla = calculateProcessSLA(t, stages, now);
                  const stage = stages.find((s) => s.id === t.currentStageId);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">
                        {onBulkStageAdvance&&<input type="checkbox" className="mr-2" aria-label={'Selecionar '+t.processNumber} checked={selectedOverdue.includes(t.id)} onChange={()=>toggle(t.id,setSelectedOverdue)}/>} {t.processNumber}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{t.taskName}</td>
                      <td className="py-2.5 px-3 text-slate-700">{t.clientName}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{stage?.name}</td>
                      <td className="py-2.5 px-3 text-slate-700">{t.currentAssignee}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                        {formatDateTime(t.currentStageStartedAt)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-rose-700 font-semibold">
                        {isStageAfterApproval(t.currentStageId,stages) ? 'Não aplicável (após aprovação)' : formatDateTime(t.currentStageDeadlineAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span className="font-mono text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          {dashboardProcessSla(t,stages,now).delayText}
                        </span>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
};

