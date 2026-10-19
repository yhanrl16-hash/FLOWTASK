import {FinancialRulesPanel} from './FinancialRulesPanel';
import type {AnnualRevenue} from '../types';
import {FinancialSummary} from './FinancialSummary';
import {IptuPeriodFields} from './AdministrativeChargeFields';
import jsPDF from 'jspdf';
import { addReportLogoToPdf, getReportLogo, saveReportLogo, removeReportLogo } from '../utils/reportBranding';
import { DEFAULT_CONFERENCE_DOCUMENTS, DEFAULT_CONFERENCE_RULES, DEFAULT_CONFERENCE_BLOCKS } from './CancelamentoAdminTab';
import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Calculator,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Gavel,
  Camera,
  ShieldCheck,
  ShieldAlert,
  Save,
  RotateCcw,
  Sparkles,
  HelpCircle,
  Percent,
  Calendar,
  Layers,
  ArrowRight,
  Info,
  CheckSquare,
} from 'lucide-react';
import {
  calculateDistratoTotals,
  calculateAdministrativeIptu,
  calculateInstallmentsSchedule,
  validateInspectionPhotoDate,
  calculateCompensationAmount,
  formatBRL,
} from '../utils/processCalculations';

export interface SystemCalcSettings {
  defaultRetentionPercentage: number;
  defaultIptuAdminRate: number;
  maxInspectionDays: number;
  residualCentInstallmentRule: 'last_installment' | 'first_installment';
  unilateralBlocks: string[]; // ['11', '5', '6', '12']
  bilateralBlocks: string[];
  juridicoBlocks: string[];
}

const DEFAULT_SETTINGS: SystemCalcSettings = {
  defaultRetentionPercentage: 20,
  defaultIptuAdminRate: 10,
  maxInspectionDays: 30,
  residualCentInstallmentRule: 'last_installment',
  unilateralBlocks: ['11', '5', '6', '12'],
  bilateralBlocks: ['11', '12'],
  juridicoBlocks: ['11'],
};

export const RulesAndCalcConfigView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'rules' | 'config' | 'simulator'>('rules');

  // Configurações Globais persistidas no localStorage
  const [settings, setSettings] = useState<SystemCalcSettings>(() => {
    try {
      const saved = localStorage.getItem('distratoflow_calc_settings');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Erro lendo settings do localStorage', e);
    }
    return DEFAULT_SETTINGS;
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [reportLogo, setReportLogo] = useState<string | null>(() => getReportLogo());
  const [logoError, setLogoError] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [isLoadingLogoUrl, setIsLoadingLogoUrl] = useState(false);
  const rulesContentRef = useRef<HTMLDivElement>(null);

  const handleLogoUpload = (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 500_000) {
      setLogoError('Selecione PNG ou JPEG com até 500 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const value = String(reader.result);
        saveReportLogo(value);
        setReportLogo(value);
        setLogoError('');
      } catch {
        setLogoError('Não foi possível salvar a imagem neste navegador.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUrl = async () => {
    setLogoError('');
    let url: URL;
    try {
      url = new URL(logoUrl.trim());
      if (url.protocol !== 'https:') throw new Error('Use um endereço HTTPS.');
    } catch {
      setLogoError('Informe um link HTTPS válido para a imagem.');
      return;
    }
    setIsLoadingLogoUrl(true);
    try {
      const response = await fetch(url.toString(), { mode: 'cors', credentials: 'omit' });
      if (!response.ok) throw new Error('Não foi possível acessar a imagem.');
      const blob = await response.blob();
      if (!['image/png', 'image/jpeg'].includes(blob.type) || blob.size > 500_000) {
        throw new Error('O link deve apontar diretamente para uma imagem PNG ou JPEG de até 500 KB.');
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Erro ao ler a imagem.'));
        reader.readAsDataURL(blob);
      });
      saveReportLogo(dataUrl);
      setReportLogo(dataUrl);
      setLogoUrl('');
    } catch (error) {
      setLogoError(error instanceof TypeError
        ? 'O site da imagem bloqueou o acesso. Baixe a imagem e use Anexar arquivo.'
        : error instanceof Error ? error.message : 'Não foi possível importar a imagem.');
    } finally {
      setIsLoadingLogoUrl(false);
    }
  };

  const handleExportRulesPdf = () => {
    if (activeTab !== 'rules') { setActiveTab('rules'); return; }
    const source = rulesContentRef.current;
    if (!source) return;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const lines = (source.innerText || '').split(/\n+/).map(line => line.trim()).filter(Boolean);
    let y = 36;
    const newPage = () => {
      doc.addPage();
      y = 20;
    };
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 28, 'F');
    addReportLogoToPdf(doc, 10, 4, 22, 18);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.text('FLOWTASK-PRO | REGRAS E CALCULOS', 37, 13);
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9);
    for (const line of lines) {
      const wrapped = doc.splitTextToSize(line, 180) as string[];
      for (const textLine of wrapped) {
        if (y > 275) newPage();
        doc.text(textLine, 15, y);
        y += 5;
      }
      y += 2;
    }
    doc.save('flowtask-regras-e-calculos.pdf');
  };


  // Estados do Simulador Interativo
  const [simPrincipal, setSimPrincipal] = useState<number>(50000);
  const [simInterest, setSimInterest] = useState<number>(3200);
  const [simCorrection, setSimCorrection] = useState<number>(1800);
  const [simAddition, setSimAddition] = useState<number>(500);
  const [simDiscount, setSimDiscount] = useState<number>(2000);
  const [simCession, setSimCession] = useState<number>(0);
  const [simRetentionPct, setSimRetentionPct] = useState<number>(settings.defaultRetentionPercentage ?? 20);
  const [simOutstandingIptu, setSimOutstandingIptu] = useState<number>(0);
  const [simOutstandingCosts, setSimOutstandingCosts] = useState<number>(0);

  // Acordo & Indenização
  const [simAgreementAmount, setSimAgreementAmount] = useState<number>(55000);
  const [simAddendumAmount, setSimAddendumAmount] = useState<number>(4000);
  const [simInstallmentsCount, setSimInstallmentsCount] = useState<number>(5);
  const [simFirstDueDate, setSimFirstDueDate] = useState<string>(
    new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString().split('T')[0]
  );

  // Vistoria e IPTU
  const [simPhotoDaysAgo, setSimPhotoDaysAgo] = useState<number>(32);
  const [simIptuBase, setSimIptuBase] = useState<number>(2400);
  const [simIptuDate,setSimIptuDate]=useState('');
  const [simIptuItems,setSimIptuItems]=useState<AnnualRevenue[]>([]);
  const [simDiscountOne,setSimDiscountOne]=useState(2287.74);
  const [simDiscountTwo,setSimDiscountTwo]=useState(154.29);
  const [simIptuDivisor,setSimIptuDivisor]=useState(360);
  const [simIptuRate, setSimIptuRate] = useState<number>(settings.defaultIptuAdminRate || 10);

  // Cálculos do Simulador
  const distratoTotals = calculateDistratoTotals({
    paidPrincipalAmount: simPrincipal,
    contractInterestAmount: simInterest,
    monetaryCorrectionAmount: simCorrection,
    additionAmount: simAddition,
    discountAmount: simDiscount,
    assignmentOfRightsAmount: simCession,
    retentionPercentage: simRetentionPct,
    outstandingIptuAmount: simOutstandingIptu,
    outstandingSaleCostsAmount: simOutstandingCosts,
  });

  const compensation = calculateCompensationAmount(
    simAgreementAmount,
    distratoTotals.totalToReceive,
    simAddendumAmount
  );

  const installmentSim = calculateInstallmentsSchedule(
    simAgreementAmount,
    simInstallmentsCount,
    simFirstDueDate
  );

  const simPhotoDate = new Date(Date.now() - simPhotoDaysAgo * 24 * 3600 * 1000).toISOString().split('T')[0];
  const inspectionVal = validateInspectionPhotoDate(simPhotoDate);


  const handleSaveSettings = () => {
    try {
      localStorage.setItem('distratoflow_calc_settings', JSON.stringify(settings));
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      console.error('Erro salvando configurações', e);
    }
  };

  const handleResetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    try {
      localStorage.setItem('distratoflow_calc_settings', JSON.stringify(DEFAULT_SETTINGS));
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  const toggleBlockCode = (category: 'unilateral' | 'bilateral' | 'juridico', code: string) => {
    setSettings((prev) => {
      const field = category === 'unilateral' ? 'unilateralBlocks' : category === 'bilateral' ? 'bilateralBlocks' : 'juridicoBlocks';
      const exists = prev[field].includes(code);
      const updated = exists ? prev[field].filter((c) => c !== code) : [...prev[field], code];
      return { ...prev, [field]: updated };
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <h2 className="font-bold text-slate-900">Identidade visual dos relatórios PDF</h2>
        <p className="text-xs text-slate-600">Cadastre uma logomarca PNG ou JPEG de até 500 KB. Ela será utilizada nos relatórios PDF compatíveis deste navegador.</p>
        <div className="flex flex-wrap items-center gap-3">
          {reportLogo && <img src={reportLogo} alt="Logomarca cadastrada" className="h-14 w-24 object-contain border rounded-lg p-1" />}
          <input aria-label="Selecionar logomarca" type="file" accept="image/png,image/jpeg" onChange={e => handleLogoUpload(e.target.files?.[0])} className="text-xs" />
          {reportLogo && <button type="button" onClick={() => { removeReportLogo(); setReportLogo(null); }} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700">Remover logo</button>}
          <button type="button" onClick={handleExportRulesPdf} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white">Exportar Regras em PDF</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2">
          <label className="text-xs font-semibold text-slate-700">
            Ou cole o link direto da logomarca (HTTPS)
            <input type="url" value={logoUrl} onChange={e => setLogoUrl(e.target.value)}
              placeholder="https://exemplo.com/minha-logo.png"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
          </label>
          <button type="button" onClick={handleLogoUrl} disabled={isLoadingLogoUrl || !logoUrl.trim()}
            className="self-end rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
            {isLoadingLogoUrl ? 'Importando...' : 'Usar imagem do link'}
          </button>
        </div>
        {logoError && <p role="alert" className="text-xs text-rose-700">{logoError}</p>}
        <p className="text-[11px] text-slate-500">A imagem é armazenada localmente neste navegador, não sincronizada entre dispositivos.</p>
      </section>
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" />
                Manual Normativo & Diretrizes
              </span>
              <span className="text-xs text-slate-400">Versão Regulatória 2026.1</span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">
              Regras do Processo & Configurações de Cálculo
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-3xl">
              Especificação formal de todas as fórmulas de cálculo, categorização compulsória (Unilateral, Bilateral, Acordo Jurídico), parametrização de bloqueios no Sistema S e simulação dinâmica.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('rules')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'rules'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              Manual de Regras
            </button>
            <button
              onClick={() => setActiveTab('simulator')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'simulator'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Calculator className="w-4 h-4" />
              Simulador em Tempo Real
            </button>
            <button
              onClick={() => setActiveTab('config')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'config'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Sliders className="w-4 h-4" />
              Configurar Cálculos
            </button>
          </div>
        </div>
      </div>

      {/* ABA 1: MANUAL COMPLETO DE REGRAS */}
      {activeTab === 'rules' && (
        <div ref={rulesContentRef} className="space-y-6">
          <FinancialRulesPanel/>
          {/* Espelho das regras operacionais: utiliza as mesmas constantes do processo ADM. */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
            <h2 className="text-lg font-bold text-slate-900">Conferência de Cancelamento Administrativo — Regras Vigentes</h2>
            <p className="text-xs text-slate-600">Consulta normativa. A marcação de conformidade é feita no próprio processo; os itens abaixo não são confirmação de execução.</p>
            {[
              { title: '1. Documentos que devem compor o processo', items: DEFAULT_CONFERENCE_DOCUMENTS.map(item => ({ id: item.id, text: item.name, detail: item.applicableCondition })) },
              { title: '2. Conferências do processo', items: DEFAULT_CONFERENCE_RULES.map(item => ({ id: item.id, text: item.title, detail: item.description })) },
              { title: '3. Verificação de bloqueios do cliente', items: [
                { id: 'consulta', text: 'Consultar se há bloqueio cadastral ou operacional para o cliente.', detail: '' },
                ...DEFAULT_CONFERENCE_BLOCKS.map(item => ({ id: item.code, text: item.label, detail: item.description })),
                { id: 'encaminhamento', text: 'Registrar o resultado da consulta e encaminhar eventual bloqueio à área responsável antes de prosseguir.', detail: '' },
              ] },
            ].map(group => (
              <section key={group.title} className="rounded-xl border border-indigo-200 overflow-hidden">
                <h3 className="font-bold text-sm text-white bg-indigo-950 px-4 py-3">{group.title}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-indigo-50/40">
                  {group.items.map(item => (
                    <div key={item.id} className="p-3 rounded-lg bg-white border border-slate-200 shadow-xs">
                      <div className="flex gap-2 text-sm font-semibold text-slate-900"><CheckSquare className="h-4 w-4 shrink-0 text-indigo-500 mt-0.5" /><span>{item.text}</span></div>
                      {item.detail && <p className="text-xs text-slate-600 mt-2 ml-6 leading-relaxed">{item.detail}</p>}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Catálogo operacional dos três tipos de processo. */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
            <h2 className="text-lg font-bold text-slate-900">Regras de conferência por tipo de processo</h2>
            <p className="text-xs text-slate-600">Referência operacional dos módulos de processo. Regras condicionais dependem da documentação, contrato e configuração vigente; a consulta aqui não equivale à aprovação.</p>
            {[
              {
                title: 'Distrato Unilateral / Cancelamento Administrativo',
                sections: [
                  { title: 'Instrução documental', rules: ['Utilizar a lista completa de documentos e conferências de Cancelamento ADM exibida nesta aba.', 'Confirmar tela de distrato gravada antes das demais verificações.', 'Conferir notificações administrativas, extrajudiciais, AR e cartório conforme aplicabilidade.'] },
                  { title: 'Vistoria e imóvel', rules: ['Validar data da fotografia da vistoria; com 30 dias ou mais, a vistoria é tratada como vencida pelo módulo.', 'Conferir existência de construção e necessidade de laudo de avaliação.', 'Conferir dados e despesas de cartório, incluindo envio, retorno e situação da notificação.'] },
                  { title: 'Financeiro e bloqueios', rules: ['Validar IPTU em aberto, período proporcional e taxa administrativa vigente.', 'Conferir valores provisionados, retidos e parcelas de restituição.', 'Consultar códigos 11, 05, 06 e 12 e registrar encaminhamento de bloqueios antes de prosseguir.', 'Para Araguaína, verificar notificações administrativa e extrajudicial segundo o procedimento aplicável.'] },
                ],
              },
              {
                title: 'Distrato Bilateral',
                sections: [
                  { title: 'Contrato e valores', rules: ['Confirmar identificação do cliente, contrato e processo.', 'Conferir a tela de distrato e as rubricas: principal, juros contratuais, correção, acréscimos e descontos.', 'Aplicar o percentual de retenção contratual configurado e verificar a base de cálculo.', 'Descontos concedidos devem ser deduzidos, e não somados, ao montante pago.'] },
                  { title: 'Conciliação e restituição', rules: ['Conferir total pago, valor retido e valor líquido a restituir.', 'Validar acordo consensual e termo de rescisão conforme documentação aplicável.', 'Conferir quantidade, vencimentos e valores das parcelas de restituição, com ajuste residual de centavos na última parcela quando aplicável.', 'Consultar os bloqueios definidos na configuração para a modalidade bilateral.'] },
                ],
              },
              {
                title: 'Acordo Jurídico',
                sections: [
                  { title: 'Homologação e valores', rules: ['Conferir a identificação do processo e a documentação do acordo judicial.', 'Registrar valor do acordo e conferir IPTU retido, período de apuração e valor líquido a receber.', 'Conferir aditivo contratual e tela de distrato usados na apuração da indenização.', 'Apurar indenização complementar quando o valor da tela de distrato somado ao aditivo não cobrir o acordo.'] },
                  { title: 'Parcelamento e pagamentos', rules: ['Calcular parcelas do requerente sobre o valor líquido após IPTU retido.', 'Concentrar o resíduo de centavos na última parcela para que a soma seja exata.', 'Conferir honorários advocatícios e dados do advogado favorecido, quando houver.', 'Verificar pagamento de IPTU no processo, vencimentos e cronograma de pagamentos.', 'Consultar os bloqueios definidos na configuração para Acordo Jurídico.'] },
                ],
              },
            ].map((group, groupIndex) => (
              <section key={group.title} className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                <div className={`p-5 text-white ${groupIndex === 0 ? 'bg-indigo-950' : groupIndex === 1 ? 'bg-emerald-950' : 'bg-blue-950'}`}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-lg font-black">{groupIndex + 1}</span>
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-white/70">Manual normativo • Tipo de processo</p>
                      <h3 className="text-base font-black">{group.title}</h3>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 bg-slate-50/70">
                  {group.sections.map((section, sectionIndex) => (
                    <div key={section.title} className="rounded-xl bg-white border border-slate-200 p-4 space-y-3 shadow-xs">
                      <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                        <span className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black ${groupIndex === 0 ? 'bg-indigo-100 text-indigo-800' : groupIndex === 1 ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>{sectionIndex + 1}</span>
                        <h4 className="font-bold text-sm text-slate-900">{section.title}</h4>
                      </div>
                      <ul className="space-y-2">
                        {section.rules.map(rule => (
                          <li key={rule} className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-500 mt-0.5" />
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Card 1: 3 Categorias Obrigatórias */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Layers className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                1. As 3 Categorias Obrigatórias de Processo
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                    Categoria 1
                  </span>
                  <Camera className="w-4 h-4 text-amber-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Distrato Unilateral</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Cancelamento por iniciativa de uma das partes (inadimplência ou desistência). Exige obrigatoriamente <strong>vistoria fotográfica in loco (válida por até 30 dias)</strong>, notificação via cartório, cálculo proporcional de IPTU com taxa administrativa e <strong>conferência dos 4 bloqueios do Sistema S</strong>.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                    Categoria 2
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Distrato Bilateral</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Distrato amigável consensual com acordo mútuo de rescisão contratual. Opera com a <strong>Tela de Distrato</strong>, retenção contratual negociada sobre o valor total pago, desconto deduzido e cronograma financeiro ajustado.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-blue-800 bg-blue-100 px-2 py-0.5 rounded">
                    Categoria 3
                  </span>
                  <Gavel className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Acordo Jurídico</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Cancelamento sob Acordo Judicial homologado em juízo. Obrigatório conter <strong>Valor do Acordo, IPTU retido com período, valor líquido a receber, simulação de parcelas do requerente com ajuste residual na última parcela</strong>, controle de honorários advocatícios e <strong>Regra da Indenização</strong>.
                </p>
              </div>
            </div>
          </div>

          {/* Card 2: Dados Obrigatórios de Revisão */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                2. Dados Obrigatórios para Revisão de Qualquer Processo
              </h2>
            </div>

            <p className="text-xs text-slate-600">
              Conforme exigência do sistema, todo e qualquer processo cadastrado deve conter impreterivelmente estes 6 atributos-chave para conferência e auditoria:
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-mono text-indigo-600 font-bold block text-[11px]">1. ID do Cliente</span>
                <span className="text-slate-800 font-medium">Código do cliente (ex: CLI-0184)</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-mono text-indigo-600 font-bold block text-[11px]">2. Nome do Titular</span>
                <span className="text-slate-800 font-medium">Nome completo do comprador</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-mono text-indigo-600 font-bold block text-[11px]">3. CPF do Titular</span>
                <span className="text-slate-800 font-medium">Documento oficial (CPF/CNPJ)</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-mono text-indigo-600 font-bold block text-[11px]">4. Identificador</span>
                <span className="text-slate-800 font-medium">Número do processo (ex: PROC-2026-0001)</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-mono text-indigo-600 font-bold block text-[11px]">5. Obra / Empreend.</span>
                <span className="text-slate-800 font-medium">Nome da obra e SPE responsável</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="font-mono text-indigo-600 font-bold block text-[11px]">6. Loteamento</span>
                <span className="text-slate-800 font-medium">Nome do loteamento, quadra e lote</span>
              </div>
            </div>
          </div>

          {/* Card 3: Fórmulas Matemáticas da Tela de Distrato */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Calculator className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                3. Tela de Distrato: Lógica e Fórmulas de Cálculo
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3 font-mono text-xs">
                <span className="text-indigo-400 font-bold text-sm block">Fórmula 1: Valor Total Pago</span>
                <div className="p-3 rounded bg-slate-800 border border-slate-700 text-slate-100">
                  Total Pago = Principal + Juros Contratual + Correção + Acréscimo <strong className="text-rose-400">- Desconto</strong> + Cessão de Direito
                </div>
                <p className="text-[11px] text-slate-400 font-sans">
                  * Nota Importante: Caso haja <strong>Desconto</strong> concedido no contrato, ele é obrigatoriamente <strong>DEDUZIDO (subtraído)</strong> do montante pago pelo adquirente.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3 font-mono text-xs">
                <span className="text-emerald-400 font-bold text-sm block">Fórmula 2: Retenção & Valor a Receber</span>
                <div className="p-3 rounded bg-slate-800 border border-slate-700 text-slate-100">
                  Valor da Retenção = Total Pago × (X% / 100)<br />
                  Total a Restituir / Receber = Total Pago - Valor da Retenção
                </div>
                <p className="text-[11px] text-slate-400 font-sans">
                  * O percentual de retenção (ex: 10%, 20%, 25%) é aplicado sobre o valor líquido pago, assegurando a exatidão financeira na liquidação.
                </p>
              </div>
            </div>
          </div>

          {/* Deduções de IPTU e custas pendentes — conferência financeira */}
          <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-lg font-black text-slate-900">IPTU e custas da venda em aberto</h2>
            <p className="text-xs text-slate-600">Os débitos comprovados e aplicáveis são somados e descontados do valor que o cliente tem a receber no distrato.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-900 p-4 text-white space-y-3">
                <h3 className="font-mono text-sm font-bold text-amber-300">Fórmula 3: Débitos pendentes</h3>
                <div className="rounded-lg border border-slate-600 bg-slate-800 p-3 font-mono text-xs">
                  Total de débitos = IPTU em aberto + Custas da venda em aberto
                </div>
                <p className="text-xs text-slate-300">Conferir os valores nos extratos. Incluir taxa administrativa apenas quando prevista no procedimento vigente.</p>
              </div>
              <div className="rounded-xl bg-emerald-950 p-4 text-white space-y-3">
                <h3 className="font-mono text-sm font-bold text-emerald-300">Fórmula 4: Restituição líquida</h3>
                <div className="rounded-lg border border-emerald-700 bg-emerald-900 p-3 font-mono text-xs">
                  Restituição líquida = Total pago - Retenção - IPTU em aberto - Custas da venda em aberto
                </div>
                <p className="text-xs text-emerald-100">Não duplicar descontos. Se o resultado for negativo, encaminhar o saldo para análise.</p>
              </div>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2">
              <h3 className="text-sm font-bold text-blue-950">Exemplo do demonstrativo</h3>
              <p className="text-xs text-blue-900">Total pago: R$ 23.791,99. Retenção de 50%: R$ 11.896,00. Saldo antes dos débitos: R$ 11.895,99.</p>
              <p className="font-mono text-xs text-blue-950">Base do distrato = R$ 11.895,99 - débitos da tela de distrato; Provisionado = base - parcelas a descontar - receitas marcadas</p>
              <p className="text-xs text-blue-800">Os valores de IPTU e custas devem ser extraídos dos documentos do processo, sem estimativas.</p>
            </div>
          </section>

          {/* Card 4: Regra da Indenização e Parcelamento Judicial */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Gavel className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">
                4. Regra da Indenização & Parcelamento do Requerente e Advogado
              </h2>
            </div>

            <div className="p-4 rounded-xl border-2 border-blue-300 bg-blue-50/60 space-y-2">
              <h3 className="text-sm font-extrabold text-blue-900 uppercase tracking-wide flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600" />
                Definição Normativa da Indenização
              </h3>
              <p className="text-xs text-blue-950 leading-relaxed font-medium">
                "A indenização é o valor total da <strong>Tela de Distrato + Aditivo</strong>. Se esse valor somado <strong>NÃO for suficiente</strong> para cobrir o <strong>Valor do Acordo</strong>, a diferença apurada constitui a <strong>Indenização Complementar</strong>."
              </p>
              <div className="p-2.5 rounded bg-white border border-blue-200 font-mono text-xs text-blue-900">
                Indenização = Max(0, Valor do Acordo - (Total Tela Distrato + Aditivo))
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <h4 className="font-bold text-slate-900">Parcelas do Requerente (Divisão Exata)</h4>
                <p className="text-slate-600">
                  O valor da parcela é calculado sobre o <strong>Valor Líquido</strong> (Valor Acordo - IPTU Retido). Caso a divisão por centavos não dê exato, todo o resíduo fracionário é <strong>ajustado na última parcela</strong> para que a soma total bata 100% com o valor contratado.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <h4 className="font-bold text-slate-900">Honorários do Advogado</h4>
                <p className="text-slate-600">
                  Caso haja honorários advocatícios fora do acordo, o sistema permite definir quantidade de parcelas, valor mensal e cronograma independente de vencimentos a partir da 1ª parcela.
                </p>
              </div>
            </div>
          </div>

          {/* Card 5: Regras de Cancelamento Administrativo e Bloqueios no Sistema S */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Camera className="w-5 h-5 text-amber-600" />
              <h2 className="text-base font-bold text-slate-900">
                5. Cancelamento Administrativo: Vistoria (30 dias) & Bloqueios no Sistema S
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2 text-xs">
                <h3 className="font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Validação da Data de Vistoria
                </h3>
                <div className="p-2 rounded bg-white border border-amber-300 font-mono text-amber-950">
                  (Data de Hoje - Data que foi tirada a foto) &ge; 30 dias &rarr; VENCIDA!
                </div>
                <p className="text-amber-900">
                  Se a foto tiver 30 dias ou mais, o laudo é considerado automaticamente <strong>VENCIDO</strong>, bloqueando a liquidação até que uma nova vistoria fotográfica seja registrada.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/50 space-y-2 text-xs">
                <h3 className="font-bold text-purple-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-purple-600" />
                  Conferência de Bloqueios no Sistema S
                </h3>
                <p className="text-purple-900">
                  Para cancelamentos administrativos, é <strong>compulsório</strong> verificar e confirmar na conferência as 4 categorias de bloqueio:
                </p>
                <ul className="space-y-1 font-semibold text-purple-950 font-mono">
                  <li>&bull; 11 - CLIENTES INELEGÍVEIS</li>
                  <li>&bull; 5 - BLOQUEIO INCLUSÃO NO SPC</li>
                  <li>&bull; 6 - BLOQUEIO CARTA COBRANÇA E INCLUSÃO NO SPC</li>
                  <li>&bull; 12 - INELEGÍVEIS DISTRATAR ADM</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: SIMULADOR INTERATIVO EM TEMPO REAL */}
      {activeTab === 'simulator' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-indigo-600" />
                  Simulador Interativo de Cálculos em Tempo Real
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Altere os valores de entrada abaixo e veja a aplicação imediata de todas as regras regulamentares.
                </p>
              </div>
            </div>

            {/* Simulação 1: Tela de Distrato */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-indigo-600" />
                1. Teste da Tela de Distrato (Dedução de Desconto e Retenção)
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Principal (R$)</label>
                  <input
                    type="number"
                    value={simPrincipal}
                    onChange={(e) => setSimPrincipal(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Juros (R$)</label>
                  <input
                    type="number"
                    value={simInterest}
                    onChange={(e) => setSimInterest(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Correção (R$)</label>
                  <input
                    type="number"
                    value={simCorrection}
                    onChange={(e) => setSimCorrection(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Acréscimo (R$)</label>
                  <input
                    type="number"
                    value={simAddition}
                    onChange={(e) => setSimAddition(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-rose-700 mb-1">Desconto (R$) - Deduz</label>
                  <input
                    type="number"
                    value={simDiscount}
                    onChange={(e) => setSimDiscount(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-rose-300 bg-rose-50/30 rounded-lg font-mono font-bold text-rose-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">% Retenção</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={simRetentionPct}
                    onChange={(e) => setSimRetentionPct(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700">IPTU em aberto (R$)
                  <input type="number" min="0" step="0.01" value={simOutstandingIptu}
                    onChange={e => setSimOutstandingIptu(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700">Custas da venda em aberto (R$)
                  <input type="number" min="0" step="0.01" value={simOutstandingCosts}
                    onChange={e => setSimOutstandingCosts(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
                </label>
              </div>
              <p className="text-xs text-slate-600">Total de débitos: {formatBRL(distratoTotals.outstandingDebtAmount)}. Saldo devedor, se houver: {formatBRL(distratoTotals.balanceDueAmount)}.</p>

              {/* Resultado Distrato */}
              <div className="p-4 bg-indigo-50/60 rounded-xl border border-indigo-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-600 block">Total Pago pelo Cliente:</span>
                  <strong className="text-sm font-bold text-slate-900 font-mono">
                    {formatBRL(distratoTotals.totalPaidAmount)}
                  </strong>
                  <span className="text-[10px] text-slate-500 block">
                    (Principal+Juros+Correção+Acréscimo - Desconto)
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 block">Valor Retido ({simRetentionPct}%):</span>
                  <strong className="text-sm font-bold text-rose-700 font-mono">
                    {formatBRL(distratoTotals.calculatedRetentionAmount)}
                  </strong>
                  <span className="text-[10px] text-rose-600 block">
                    Retenção retida pela loteadora
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 block">Total a Restituir ao Cliente:</span>
                  <strong className="text-base font-extrabold text-emerald-800 font-mono">
                    {formatBRL(distratoTotals.totalToReceive)}
                  </strong>
                  <span className="text-[10px] text-emerald-700 block">
                    Montante líquido da tela de distrato
                  </span>
                </div>
              </div>
            </div>

            {/* Simulação 2: Acordo & Indenização */}
            <div className="space-y-3 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Gavel className="w-4 h-4 text-blue-600" />
                2. Teste da Regra de Indenização (Distrato + Aditivo vs Acordo)
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Valor do Acordo (R$)</label>
                  <input
                    type="number"
                    value={simAgreementAmount}
                    onChange={(e) => setSimAgreementAmount(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Tela de Distrato (R$)</label>
                  <input
                    type="number"
                    disabled
                    value={distratoTotals.totalToReceive}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 bg-slate-100 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Aditivo Contratual (R$)</label>
                  <input
                    type="number"
                    value={simAddendumAmount}
                    onChange={(e) => setSimAddendumAmount(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Parcelas Requerente</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={simInstallmentsCount}
                    onChange={(e) => setSimInstallmentsCount(parseInt(e.target.value) || 1)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              {/* Resultado Indenização */}
              <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-blue-900 block">
                      Soma Distrato + Aditivo: {formatBRL(compensation.distratoPlusAddendum)}
                    </span>
                    <span className="text-[11px] text-blue-700">
                      Comparação com o Valor do Acordo ({formatBRL(simAgreementAmount)})
                    </span>
                  </div>

                  <div>
                    {compensation.isCompensationTriggered ? (
                      <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        Indenização Calculada: {formatBRL(compensation.compensationAmount)}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Soma Suficiente (Sem Indenização)
                      </span>
                    )}
                  </div>
                </div>

                {/* Cronograma Parcelas */}
                <div className="pt-2 border-t border-blue-200/60 text-xs">
                  <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider block mb-1">
                    Simulação de Parcelas com Ajuste na Última Parcela:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {installmentSim.schedule.map((inst) => (
                      <span
                        key={inst.number}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border ${
                          inst.number === simInstallmentsCount
                            ? 'bg-purple-100 text-purple-900 border-purple-300 font-bold'
                            : 'bg-white text-slate-800 border-slate-200'
                        }`}
                      >
                        P{inst.number}: {formatBRL(inst.amount)} ({inst.dueDate})
                        {inst.number === simInstallmentsCount && ' *Ajuste'}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <section className="space-y-3 border-t pt-4"><h3 className="text-sm font-bold">Exemplo de Provisionado — base R$ 11.895,99</h3><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs">Parcela 1 a descontar<input aria-label="Simular primeiro desconto" type="number" min="0" step="0.01" value={simDiscountOne} onChange={e=>setSimDiscountOne(Math.max(0,Number(e.target.value)||0))} className="mt-1 w-full rounded border p-2"/></label><label className="text-xs">Parcela 2 a descontar<input aria-label="Simular segundo desconto" type="number" min="0" step="0.01" value={simDiscountTwo} onChange={e=>setSimDiscountTwo(Math.max(0,Number(e.target.value)||0))} className="mt-1 w-full rounded border p-2"/></label></div><FinancialSummary source={{category:'Distrato Bilateral',distratoData:{paidPrincipalAmount:17751.4,contractInterestAmount:4251.78,monetaryCorrectionAmount:2504.72,additionAmount:1.13,discountAmount:717.04,assignmentOfRightsAmount:0,totalPaidAmount:23791.99,retentionPercentage:50,calculatedRetentionAmount:11896,totalToReceive:11895.99},adminCancellationData:{refundBaseAmount:11895.99,refundDeductions:[{id:'one',installment:'Parcela 1',dueDate:'2026-11-25',amount:simDiscountOne},{id:'two',installment:'Parcela 2',dueDate:'2026-12-25',amount:simDiscountTwo}],refundFinalDueDate:'2028-12-29'}}}/></section>
            <IptuPeriodFields divisor={simIptuDivisor} onDivisor={setSimIptuDivisor} items={simIptuItems} onItems={setSimIptuItems} category="Distrato Bilateral" date={simIptuDate} annualBase={simIptuBase} rate={simIptuRate} onDate={setSimIptuDate} onBase={setSimIptuBase} onRate={setSimIptuRate}/>
            {/* Simulação 3: Vistoria (30 dias) */}
            <div className="space-y-3 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-amber-600" />
                3. Teste da Regra de Vistoria (&ge; 30 dias considerada Vencida)
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Dias desde que a foto foi tirada: {simPhotoDaysAgo} dias
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="60"
                    value={simPhotoDaysAgo}
                    onChange={(e) => setSimPhotoDaysAgo(parseInt(e.target.value) || 1)}
                    className="w-full accent-amber-600 cursor-pointer"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-center gap-3 ${
                      inspectionVal.isExpired
                        ? 'bg-rose-50 border-rose-300 text-rose-900 font-bold'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
                    }`}
                  >
                    {inspectionVal.isExpired ? (
                      <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    )}
                    <div>
                      <div>{inspectionVal.message}</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        Data Simulada da Foto: {simPhotoDate} | Referência Limite: 30 dias
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: CONFIGURAÇÃO DE CÁLCULOS E BLOQUEIOS */}
      {activeTab === 'config' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-indigo-600" />
                  Parametrização Geral de Cálculos & Bloqueios do Sistema
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ajuste os parâmetros padrão utilizados no preenchimento de novos distratos e nas regras de bloqueio.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleResetSettings}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-300 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurar Padrões
                </button>
                <button
                  onClick={handleSaveSettings}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Salvar Parâmetros
                </button>
              </div>
            </div>

            {savedSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-lg text-xs flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Configurações de cálculo atualizadas e salvas com sucesso!
              </div>
            )}

            {/* Seção 1: Taxas e Prazos Globais */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Percent className="w-4 h-4 text-indigo-600" />
                Percentuais e Limites Temporais
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    % Retenção Padrão Contratual
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={settings.defaultRetentionPercentage}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultRetentionPercentage: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-bold"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Sugestão de mercado: 10% a 25%
                  </span>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Taxa Administrativa Padrão de IPTU (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={settings.defaultIptuAdminRate}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultIptuAdminRate: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-bold"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Encargo de cobrança administrativa
                  </span>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Prazo Limite de Vistoria (Dias)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={settings.maxInspectionDays}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxInspectionDays: parseInt(e.target.value) || 30,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-bold"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Norma regulamentar: 30 dias corridos
                  </span>
                </div>
              </div>
            </div>

            {/* Seção 2: Bloqueios Compulsórios do Sistema S por Tipo de Processo */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-purple-600" />
                Categorias de Bloqueio no Sistema S por Categoria de Cancelamento
              </h3>

              <div className="space-y-4">
                {/* Unilateral */}
                <div className="p-4 bg-amber-50/50 rounded-xl border border-amber-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 uppercase">
                      Distrato Unilateral (Cancelamento Administrativo)
                    </span>
                    <span className="text-[11px] text-amber-700 font-semibold">
                      Exigência Máxima de Travas
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {[
                      { code: '11', label: '11 - CLIENTES INELEGÍVEIS' },
                      { code: '5', label: '5 - BLOQUEIO INCLUSÃO NO SPC' },
                      { code: '6', label: '6 - BLOQUEIO CARTA COBRANÇA E SPC' },
                      { code: '12', label: '12 - INELEGÍVEIS DISTRATAR ADM' },
                    ].map((item) => (
                      <label
                        key={item.code}
                        className={`p-2.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition ${
                          settings.unilateralBlocks.includes(item.code)
                            ? 'bg-amber-100 border-amber-300 text-amber-950 font-bold'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={settings.unilateralBlocks.includes(item.code)}
                          onChange={() => toggleBlockCode('unilateral', item.code)}
                          className="h-4 w-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500 cursor-pointer"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Bilateral */}
                <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900 uppercase">
                      Distrato Bilateral (Consensual)
                    </span>
                    <span className="text-[11px] text-emerald-700 font-semibold">
                      Travas Cadastrais Recomendadas
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {[
                      { code: '11', label: '11 - CLIENTES INELEGÍVEIS' },
                      { code: '5', label: '5 - BLOQUEIO INCLUSÃO NO SPC' },
                      { code: '6', label: '6 - BLOQUEIO CARTA COBRANÇA E SPC' },
                      { code: '12', label: '12 - INELEGÍVEIS DISTRATAR ADM' },
                    ].map((item) => (
                      <label
                        key={item.code}
                        className={`p-2.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition ${
                          settings.bilateralBlocks.includes(item.code)
                            ? 'bg-emerald-100 border-emerald-300 text-emerald-950 font-bold'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={settings.bilateralBlocks.includes(item.code)}
                          onChange={() => toggleBlockCode('bilateral', item.code)}
                          className="h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Acordo Jurídico */}
                <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-900 uppercase">
                      Acordo Jurídico (Cancelamento Judicial)
                    </span>
                    <span className="text-[11px] text-blue-700 font-semibold">
                      Homologação em Juízo
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {[
                      { code: '11', label: '11 - CLIENTES INELEGÍVEIS' },
                      { code: '5', label: '5 - BLOQUEIO INCLUSÃO NO SPC' },
                      { code: '6', label: '6 - BLOQUEIO CARTA COBRANÇA E SPC' },
                      { code: '12', label: '12 - INELEGÍVEIS DISTRATAR ADM' },
                    ].map((item) => (
                      <label
                        key={item.code}
                        className={`p-2.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer transition ${
                          settings.juridicoBlocks.includes(item.code)
                            ? 'bg-blue-100 border-blue-300 text-blue-950 font-bold'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={settings.juridicoBlocks.includes(item.code)}
                          onChange={() => toggleBlockCode('juridico', item.code)}
                          className="h-4 w-4 rounded border-blue-400 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

