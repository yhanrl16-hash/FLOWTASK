import React,{useState} from 'react';
import type {AnnualRevenue} from '../types';
import {AlertTriangle,Calculator,Camera,CheckCircle2,Gavel,Percent,Sparkles} from 'lucide-react';
import {FinancialSummary} from './FinancialSummary';
import {IptuPeriodFields} from './AdministrativeChargeFields';
import {calculateDistratoTotals,calculateInstallmentsSchedule,validateInspectionPhotoDate,calculateCompensationAmount,formatBRL} from '../utils/processCalculations';

/** Ferramenta isolada: usa os mesmos cálculos existentes sem salvar processos/configurações. */
export function RealTimeSimulatorView(){
 const [settings]=useState<{defaultRetentionPercentage?:number;defaultIptuAdminRate?:number}>(()=>{
  try{return JSON.parse(localStorage.getItem('distratoflow_calc_settings')||'null')||{};}catch{return {};}
 });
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
  const [simOriginalPeriodAmount,setSimOriginalPeriodAmount]=useState<number|undefined>(undefined);
  const [simOriginalPeriodAsOf,setSimOriginalPeriodAsOf]=useState('');
  const [simSaleDate,setSimSaleDate]=useState('');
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


  return (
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
            <IptuPeriodFields originalPeriodAmount={simOriginalPeriodAmount} originalPeriodAsOf={simOriginalPeriodAsOf} onOriginalPeriod={(amount,asOf)=>{setSimOriginalPeriodAmount(amount);setSimOriginalPeriodAsOf(asOf);}} saleDate={simSaleDate} onSaleDate={setSimSaleDate} divisor={simIptuDivisor} onDivisor={setSimIptuDivisor} items={simIptuItems} onItems={setSimIptuItems} category="Distrato Bilateral" date={simIptuDate} annualBase={simIptuBase} rate={simIptuRate} onDate={setSimIptuDate} onBase={setSimIptuBase} onRate={setSimIptuRate}/>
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
  );
}
