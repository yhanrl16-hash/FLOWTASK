import React, { useState } from 'react';
import {
  DollarSign,
  PieChart,
  Percent,
  TrendingDown,
  TrendingUp,
  FileText,
  AlertCircle,
  CheckCircle2,
  Calculator,
  Save,
} from 'lucide-react';
import { DistratoScreenData, ProcessTask } from '../types';
import { calculateDistratoTotals, formatBRL } from '../utils/processCalculations';
import {AdditionalRetentionFields} from './AdditionalRetentionFields';
import {totalRetentionPercent} from '../utils/retentionBreakdown';
import type {RetentionEntry} from '../utils/retentionBreakdown';

interface DistratoScreenTabProps {
  task: ProcessTask;
  onUpdateDistrato?: (data: DistratoScreenData) => void;
  canEdit?: boolean;
}

export const DistratoScreenTab: React.FC<DistratoScreenTabProps> = ({
  task,
  onUpdateDistrato,
  canEdit = true,
}) => {
  const initial = task.distratoData || {
    paidPrincipalAmount: 0,
    contractInterestAmount: 0,
    monetaryCorrectionAmount: 0,
    additionAmount: 0,
    discountAmount: 0,
    assignmentOfRightsAmount: 0,
    totalPaidAmount: 0,
    retentionPercentage: 0,
    calculatedRetentionAmount: 0,
    totalToReceive: 0,
    distratoNotes: '',
  };

  const [principal, setPrincipal] = useState<number>(initial.paidPrincipalAmount || 0);
  const [interest, setInterest] = useState<number>(initial.contractInterestAmount || 0);
  const [correction, setCorrection] = useState<number>(initial.monetaryCorrectionAmount || 0);
  const [addition, setAddition] = useState<number>(initial.additionAmount || 0);
  const [discount, setDiscount] = useState<number>(initial.discountAmount || 0);
  const [cession, setCession] = useState<number>(initial.assignmentOfRightsAmount || 0);
  const [retentionPct, setRetentionPct] = useState<number>(initial.retentionPercentage ?? 0);
  const [retentionEntries,setRetentionEntries]=useState<RetentionEntry[]>(initial.retentionEntries||[]);
  const [retentionMode,setRetentionMode]=useState<'percentage'|'fixed'>(task.distratoData?.retentionMode||'percentage');
  const [fixedRetention,setFixedRetention]=useState(task.distratoData?.fixedRetentionAmount??0);
  const fixedMode=task.category==='Acordo Jurídico'&&retentionMode==='fixed';
  const paidBase=Math.max(0,principal+interest+correction+addition-discount+cession);
  const retentionTotalPct=fixedMode?(paidBase?Math.round(Math.min(fixedRetention,paidBase)/paidBase*10000)/100:0):totalRetentionPercent(retentionPct,retentionEntries);
  const updatePrimaryRetention=(percent:number)=>{
    if(Number.isFinite(totalRetentionPercent(percent,retentionEntries)))setRetentionPct(percent);
  };
  const [outstandingIptu, setOutstandingIptu] = useState<number>(initial.outstandingIptuAmount ?? 0);
  const [outstandingSaleCosts, setOutstandingSaleCosts] = useState<number>(initial.outstandingSaleCostsAmount ?? 0);
  const [notes, setNotes] = useState<string>(initial.distratoNotes || '');
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Recálculo dinâmico
  const totals = calculateDistratoTotals({
    paidPrincipalAmount: principal,
    contractInterestAmount: interest,
    monetaryCorrectionAmount: correction,
    additionAmount: addition,
    discountAmount: discount,
    assignmentOfRightsAmount: cession,
    retentionPercentage: retentionPct,
    retentionEntries,
    ...(task.category==='Acordo Jurídico'?{retentionMode,fixedRetentionAmount:fixedRetention}:{}),
    outstandingIptuAmount: outstandingIptu,
    outstandingSaleCostsAmount: outstandingSaleCosts,
  });

  const handleSave = () => {
    if (!onUpdateDistrato) return;
    if(fixedMode&&(!Number.isFinite(fixedRetention)||fixedRetention<0||fixedRetention>totals.totalPaidAmount)){window.alert('Retenção fixa deve estar entre zero e o total pago.');return;}
    const updated: DistratoScreenData = {
      paidPrincipalAmount: principal,
      contractInterestAmount: interest,
      monetaryCorrectionAmount: correction,
      additionAmount: addition,
      discountAmount: discount,
      assignmentOfRightsAmount: cession,
      totalPaidAmount: totals.totalPaidAmount,
      retentionPercentage: retentionPct,
    retentionEntries,
    ...(task.category==='Acordo Jurídico'?{retentionMode,fixedRetentionAmount:fixedRetention}:{}),
      outstandingIptuAmount: outstandingIptu,
      outstandingSaleCostsAmount: outstandingSaleCosts,
      outstandingDebtAmount: totals.outstandingDebtAmount,
      balanceDueAmount: totals.balanceDueAmount,
      calculatedRetentionAmount: totals.calculatedRetentionAmount,
      totalToReceive: totals.totalToReceive,
      distratoNotes: notes,
    };
    onUpdateDistrato(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  /** Clique no montante: ir ao formulário de onde ele é calculado, sem sublinhado. */
  const openAmountOrigin=(type:'paid'|'retention'|'net'|'iptu'|'costs')=>{
    const id='distrato-'+(type==='paid'?'composition':type==='retention'?'retention':
      type==='net'?'balance':type==='iptu'?'iptu':'costs')+'-'+task.id;
    const target=document.getElementById(id);
    target?.scrollIntoView({behavior:'smooth',block:'center'});
    if(target instanceof HTMLElement)target.focus({preventScroll:true});
  };
  const clickable=(value:number,label:string,origin:'paid'|'retention'|'net'|'iptu'|'costs',prefix='')=>
    <button type="button" title={'Ver origem: '+label} aria-label={'Abrir origem do cálculo de '+label}
      onClick={()=>openAmountOrigin(origin)}
      className="cursor-pointer rounded px-1 text-inherit no-underline transition-colors hover:bg-indigo-500/10 hover:text-indigo-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500">
      {prefix}{formatBRL(value)}
    </button>;

  const quickPcts = [10, 20, 30, 50, 75, 100];

  return (
    <div className="space-y-6">
      {/* Cabeçalho explicativo */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-xl p-5 shadow-sm border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                Tela de Distrato
              </span>
              <span className="text-xs text-slate-300">
                Processo: <strong className="text-white">{task.processNumber}</strong>
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                {task.category}
              </span>
            </div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Calculator className="w-5 h-5 text-indigo-400" />
              Demonstrativo Financeiro do Distrato Contratual
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              Cálculo completo do valor total pago pelo cliente, juros, correção monetária, acréscimos, deduções e aplicação da alíquota de retenção contratual.
            </p>
          </div>

          {canEdit && onUpdateDistrato && (
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow transition"
            >
              <Save className="w-4 h-4" />
              Salvar Alterações
            </button>
          )}
        </div>

        {savedSuccess && (
          <div className="mt-3 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-3 py-1.5 rounded-md text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Dados da tela de distrato atualizados com sucesso no processo!
          </div>
        )}
      </div>

      {/* Cards de Resumo dos Totais */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total Pago */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Total Pago pelo Cliente
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {clickable(totals.totalPaidAmount,'total pago','paid')}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Principal + Juros + Correção + Acréscimos - Descontos
          </p>
        </div>

        {/* Retenção */}
        <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-xs bg-gradient-to-br from-amber-50/40 to-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-amber-800 uppercase tracking-wider">
              Retenção ({fixedMode?'valor fixo':retentionTotalPct+'%'})
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-700">
            {clickable(totals.calculatedRetentionAmount,'retenção','retention','- ')}
          </div>
          <p className="text-xs text-amber-700/80 mt-1">
            {fixedMode?'Retenção por valor fixo informado':`Retenção de ${retentionTotalPct}% aplicada sobre o total pago`}
          </p>
        </div>

        {/* Saldo Líquido a Devolver / Receber */}
        <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-xs bg-gradient-to-br from-emerald-50/50 to-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-emerald-800 uppercase tracking-wider">
              Total a Restituir / Receber
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-700">
            {clickable(totals.totalToReceive,'restituição líquida','net')}
          </div>
          <p className="text-xs text-emerald-700/80 mt-1">
            Valor líquido final disponível para devolução ao cliente
          </p>
        </div>
      </div>

      {/* Barra Visual de Proporção (Total Restituir vs Retenção) */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-2">
          <span>Distribuição Financeira do Distrato</span>
          <span>
            {totals.totalPaidAmount > 0
              ? `${(100 - retentionTotalPct).toFixed(1)}% Restituir / ${retentionTotalPct}% Retenção`
              : 'Sem valores'}
          </span>
        </div>
        <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden flex shadow-inner">
          <div
            className="bg-emerald-500 transition-all duration-300 relative group"
            style={{ width: `${Math.max(0, 100 - retentionTotalPct)}%` }}
            title={`Restituição: ${formatBRL(totals.totalToReceive)}`}
          />
          <div
            className="bg-amber-500 transition-all duration-300 relative group"
            style={{ width: `${Math.min(100, retentionTotalPct)}%` }}
            title={`Retenção: ${formatBRL(totals.calculatedRetentionAmount)}`}
          />
        </div>
        <div className="flex items-center gap-6 mt-3 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-emerald-500" />
            <span>Restituição Líquida ({clickable(totals.totalToReceive,'restituição líquida','net')})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-amber-500" />
            <span>Retenção Retida ({clickable(totals.calculatedRetentionAmount,'retenção','retention')})</span>
          </div>
        </div>
      </div>

      {/* Formulário Interativo de Valores e Retenção */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Painel Esquerdo: Composição dos Pagamentos */}
        <div id={'distrato-composition-'+task.id} tabIndex={-1} className="scroll-mt-24 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
            <DollarSign className="w-4 h-4 text-indigo-600" />
            Composição das Parcelas Pagas pelo Cliente
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Valor Principal (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={principal}
                onChange={(e) => setPrincipal(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Total do montante base amortizado</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Juros Contratuais (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={interest}
                onChange={(e) => setInterest(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Juros remuneratórios ou moratórios</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Correção Monetária (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={correction}
                onChange={(e) => setCorrection(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Atualização por índices (IPCA/INCC)</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Acréscimos / Multas (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={addition}
                onChange={(e) => setAddition(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Outros acréscimos recebidos</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Descontos Concedidos (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Descontos a subtrair do cálculo</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cessão de Direito (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={cession}
                onChange={(e) => setCession(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Taxa de cessão ou transferência</span>
            </div>
          </div>
        </div>

        {/* Painel Direito: Parâmetros de Retenção & Notas */}
        <div id={'distrato-retention-'+task.id} tabIndex={-1} className="scroll-mt-24 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
            <Percent className="w-4 h-4 text-amber-600" />
            Parâmetros de Retenção Contratual
          </h4>

          {task.category==='Acordo Jurídico'&&<label className="block text-xs font-semibold">Modalidade de retenção
            <select className="block w-full border rounded p-2" disabled={!canEdit} value={retentionMode} onChange={e=>setRetentionMode(e.target.value as 'percentage'|'fixed')}><option value="percentage">Percentual</option><option value="fixed">Valor fixo (R$)</option></select>
          </label>}
          {fixedMode?<label className="block text-xs font-semibold">Valor fixo da retenção (R$)
            <input className="block w-full border rounded p-2" type="number" min="0" max={totals.totalPaidAmount} step="0.01" disabled={!canEdit} value={fixedRetention} onChange={e=>setFixedRetention(Number(e.target.value))}/>
            {fixedRetention>totals.totalPaidAmount&&<span role="alert">Valor superior ao total pago.</span>}
          </label>:<><div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Percentual de Retenção (X% do valor pago)
              </label>
              <span className="text-sm font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                {retentionPct}%
              </span>
            </div>

            {/* Slider */}
            <input
              type="range"
              min="0"
              max="100"
              step="0.001"
              value={retentionPct}
              onChange={(e) => updatePrimaryRetention(parseFloat(e.target.value) || 0)}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />

            {/* Botões rápidos */}
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[11px] text-slate-500">Alíquotas comuns:</span>
              {quickPcts.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => updatePrimaryRetention(pct)}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium border transition ${
                    retentionPct === pct
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <AdditionalRetentionFields primary={retentionPct} entries={retentionEntries} onEntries={setRetentionEntries} totalPaid={totals.totalPaidAmount} disabled={!canEdit}/></>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label id={'distrato-iptu-'+task.id} tabIndex={-1} className="scroll-mt-24 text-xs font-semibold text-slate-700">IPTU em aberto (R$)
              <input type="number" min="0" step="0.01" value={outstandingIptu}
                onChange={e => setOutstandingIptu(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
            </label>
            <label id={'distrato-costs-'+task.id} tabIndex={-1} className="scroll-mt-24 text-xs font-semibold text-slate-700">Custas da venda em aberto (R$)
              <input type="number" min="0" step="0.01" value={outstandingSaleCosts}
                onChange={e => setOutstandingSaleCosts(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
            </label>
          </div>
          <div id={'distrato-balance-'+task.id} tabIndex={-1} className="scroll-mt-24 bg-slate-50 rounded-lg p-3 border border-slate-200 text-xs space-y-1.5">
            <div className="flex justify-between text-slate-600">
              <span>Total Base Calculado:</span>
              <span className="font-semibold">{clickable(totals.totalPaidAmount,'total pago','paid')}</span>
            </div>
            <div className="flex justify-between text-amber-700 font-medium">
              <span>Retenção ({retentionTotalPct}%):</span>
              <span>{clickable(totals.calculatedRetentionAmount,'retenção','retention','- ')}</span>
            </div>
            <div className="flex justify-between text-rose-700"><span>IPTU em aberto:</span><span>{clickable(outstandingIptu,'IPTU em aberto','iptu','- ')}</span></div>
            <div className="flex justify-between text-rose-700"><span>Custas da venda em aberto:</span><span>{clickable(outstandingSaleCosts,'custas da venda','costs','- ')}</span></div>
            {totals.balanceDueAmount > 0 && <p className="text-rose-700 font-bold">Saldo devedor para análise: {clickable(totals.balanceDueAmount,'saldo devedor','net')}</p>}
            <div className="pt-1.5 border-t border-slate-200 flex justify-between text-emerald-700 font-bold text-sm">
              <span>Saldo a Restituir ao Titular:</span>
              <span>{clickable(totals.totalToReceive,'restituição líquida','net')}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Observações / Justificativa da Tela de Distrato
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Descreva detalhes específicos da retenção, deduções ou particularidades acordadas..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
