import {buildJudicialDistratoData,judicialCalculationFromTask} from '../utils/judicialRetentionCalculation';
import {BilateralRetentionFields} from './BilateralRetentionFields';
import {DistratoPaidDistributionChart} from './DistratoPaidDistributionChart';
import {adminRetentionSuggestion} from '../utils/adminRetentionSuggestion';
import {CurrencyInput} from './CurrencyInput';
import {matchesLegacyIllustrativeDistrato} from '../utils/legacyIllustrativeDistrato';
import React, { useState } from 'react';
import {distratoIptuSync,distratoCostsSync} from '../utils/canonicalDistratoAllocation';
import {evaluateMoneyExpression} from '../utils/moneyFieldTools';
import {parseBRL} from '../utils/commentInstallments';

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
import { calculateDistratoTotals, calculateRetentionForTarget, formatBRL, hasExplicitZeroRetention } from '../utils/processCalculations';
import {RetentionPercentageInput,formatRetentionPercentage} from './RetentionPercentageInput';
import {AdditionalRetentionFields} from './AdditionalRetentionFields';
import {totalRetentionPercent,retentionEquivalentPercent,validateFixedRetention,primaryForEquivalentRetention,validateMixedRetention,distratoRetentionBase,contractualRetentionAmount,validateBilateralRetention,resolveRetentionCalculationMode} from '../utils/retentionBreakdown';
import type {RetentionEntry} from '../utils/retentionBreakdown';

/** Calculadora local: só altera o campo após confirmação explícita. */
function DistratoMoneyField({label,value,onChange,disabled,max,className}:{label:string;value:number;onChange:(v:number)=>void;disabled:boolean;max?:number;className?:string}){
 const [open,setOpen]=useState(false);
 const [expression,setExpression]=useState('');
 const [error,setError]=useState('');
 const apply=()=>{
  if(disabled)return;
  try{
   const result=evaluateMoneyExpression(expression);
   if(max!==undefined&&result>max)throw Error('Resultado fora do limite permitido para este campo.');
   onChange(result);setOpen(false);setError('');
  }catch(e){setError(e instanceof Error?e.message:'Confira a operação.');}
 };
 return <div className="min-w-0 space-y-1">
  <div className="flex items-stretch gap-1">
   <CurrencyInput aria-label={label} type="number" min="0" max={max} step="0.01" disabled={disabled} value={value} onChange={e=>onChange(Math.max(0,Number(e.target.value)||0))} className={className||'min-w-0 w-full rounded-lg border border-slate-300 p-2 text-sm'}/>
   <button type="button" disabled={disabled} aria-label={'Abrir calculadora de '+label} title={'Calcular '+label} aria-expanded={open&&!disabled} onClick={()=>{setOpen(v=>!v);setExpression(value.toLocaleString('pt-BR',{useGrouping:false,maximumFractionDigits:2}));setError('');}} className="shrink-0 rounded-lg border border-cyan-500/60 px-2 text-cyan-600 hover:bg-cyan-500/10 disabled:opacity-50"><Calculator size={16}/></button>
  </div>
  {open&&!disabled&&<div className="space-y-2 rounded-lg border border-cyan-500/40 p-2 text-xs">
   <input aria-label={'Operação de '+label} autoFocus value={expression} onChange={e=>setExpression(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();apply();}else if(e.key==='Escape'){e.preventDefault();setOpen(false);}}} placeholder="Ex.: (100,50 + 20) / 2^2" className="w-full rounded border p-2"/>
   <p>Use +, −, ×, ÷, ^, %, √ ou parênteses.</p>
   {error&&<p role="alert" className="text-rose-500">{error}</p>}
   <div className="flex flex-wrap gap-2"><button type="button" onClick={apply} className="rounded bg-emerald-700 px-2 py-1 text-white">Aplicar resultado</button><button type="button" onClick={()=>setOpen(false)} className="rounded border px-2 py-1">Cancelar</button></div>
  </div>}
 </div>;
}

interface DistratoScreenTabProps {
  task: ProcessTask;
  onUpdateDistrato?: (data: DistratoScreenData) => void|boolean|Promise<boolean|void>;
  canEdit?: boolean;
  screen?: 'distrato'|'aditivo';
}

export const DistratoScreenTab: React.FC<DistratoScreenTabProps> = ({
  task,
  onUpdateDistrato,
  canEdit = true,
  screen = 'distrato',
}) => {
  const addendum=screen==='aditivo';
  const screenLabel=addendum?'Tela de Aditivo':'Tela de Distrato';
  const source=addendum?task.addendumData:task.distratoData;
  const prefix=screen+'-';
  const judicial=task.category==='Acordo Jurídico';
  const legacyDistrato=(()=>{if(addendum||!judicial||source)return undefined;try{const legacy=judicialCalculationFromTask(task);return legacy?buildJudicialDistratoData(legacy):undefined;}catch{return undefined;}})();
  const initial = source || legacyDistrato || {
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
  const [retentionMode,setRetentionMode]=useState<'percentage'|'fixed'>((source||legacyDistrato)?.retentionMode||'percentage');
  const [fixedRetention,setFixedRetention]=useState((source||legacyDistrato)?.fixedRetentionAmount??0);
  const [retentionBasisMode,setRetentionBasisMode]=useState<'auto'|'original'|'subtotal'>(source?.retentionCalculationMode??(judicial?'subtotal':'auto'));
  const fixedMode=retentionMode==='fixed';
  const [contractAmount,setContractAmount]=useState(source?.bilateralRetention?.contractAmount??0);
  const [fruitionAmount,setFruitionAmount]=useState(source?.bilateralRetention?.fruitionAmount??0);
  const bilateral=task.category==='Distrato Bilateral';
  const [bilateralBase,setBilateralBase]=useState<'contract'|'paid'>(source?.bilateralRetention?.base??'contract');
  const contractBase=bilateral&&bilateralBase==='contract';
  const bilateralFields=bilateral?{bilateralRetention:{contractAmount,fruitionAmount,base:bilateralBase}}:{};
  const subtotalBasis=judicial||resolveRetentionCalculationMode({retentionCalculationMode:retentionBasisMode,retentionEntries,...bilateralFields})==='subtotal';
  const [retentionModeError,setRetentionModeError]=useState('');
  const updatePrimaryRetention=(percent:number)=>{
    if(!validateMixedRetention(retentionBase,percent,retentionEntries,subtotalBasis)){setRetentionPct(percent);setRetentionModeError('');}else setRetentionModeError('A soma das retenções contratuais não pode ultrapassar a base da retenção.');
  };
  const [iptuDraft,setIptuDraft]=useState<Partial<DistratoScreenData>>({outstandingIptuAmount:initial.outstandingIptuAmount,outstandingIptuSource:source?.outstandingIptuSource});
  const linkedIptu=task.category==='Distrato Unilateral'||task.category==='Distrato Bilateral';
  const sync=distratoIptuSync(task,iptuDraft);
  const outstandingIptu=linkedIptu?sync.amount:iptuDraft.outstandingIptuAmount??0;
  const setOutstandingIptu=(value:number)=>setIptuDraft({outstandingIptuAmount:value,outstandingIptuSource:'manual'});
  const [costsDraft,setCostsDraft]=useState<Partial<DistratoScreenData>>({outstandingSaleCostsAmount:initial.outstandingSaleCostsAmount,outstandingSaleCostsSource:source?.outstandingSaleCostsSource});
  const costSync=distratoCostsSync(task,costsDraft);
  const outstandingSaleCosts=linkedIptu?costSync.amount:costsDraft.outstandingSaleCostsAmount??0;
  const setOutstandingSaleCosts=(value:number)=>setCostsDraft({outstandingSaleCostsAmount:value,outstandingSaleCostsSource:'manual'});
  const [notes, setNotes] = useState<string>(initial.distratoNotes || '');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [savingDistrato,setSavingDistrato]=useState(false);
  const [saveError,setSaveError]=useState('');
  const [retentionCalculatorOpen,setRetentionCalculatorOpen]=useState(false);
  const [targetRefund,setTargetRefund]=useState('0');

  // Recálculo dinâmico
  const calculationData: Partial<DistratoScreenData> = {
    paidPrincipalAmount: principal,
    contractInterestAmount: interest,
    monetaryCorrectionAmount: correction,
    additionAmount: addition,
    discountAmount: discount,
    assignmentOfRightsAmount: cession,
    retentionPercentage: retentionPct,
    retentionEntries,
    retentionMode,fixedRetentionAmount:fixedRetention,...bilateralFields,
    retentionCalculationMode:judicial?'subtotal':retentionBasisMode,
    outstandingIptuAmount: outstandingIptu,
    outstandingSaleCostsAmount: outstandingSaleCosts,
  };
  const totals=calculateDistratoTotals(calculationData);
  const noRetention=hasExplicitZeroRetention(calculationData,totals.calculatedRetentionAmount);
  // Saldo contábil assinado para exibição; a restituição efetiva permanece não negativa.
  const signedBalance=Math.round((totals.totalToReceive-totals.balanceDueAmount)*100)/100;
  const adminSuggestion=adminRetentionSuggestion(task.category,calculationData);
  const recommendation=adminSuggestion?.recommendation;
  const retentionBase=distratoRetentionBase(bilateralFields,totals.totalPaidAmount);
  const contractualAmount=contractualRetentionAmount(bilateralFields,totals.calculatedRetentionAmount);
  const equivalentPct=retentionEquivalentPercent(retentionBase,contractualAmount);
  const retentionTotalPct=fixedMode||retentionEntries.some(e=>e.mode==='fixed')?(equivalentPct??0):totalRetentionPercent(retentionPct,retentionEntries);
  const switchRetentionMode=(mode:'percentage'|'fixed')=>{
    if(mode===retentionMode)return;
    if(mode==='fixed'){setFixedRetention(contractualAmount);}
    else {
      if(validateFixedRetention(retentionBase,fixedRetention)){setRetentionModeError('Corrija o valor fixo antes de converter.');return;}
      const primary=primaryForEquivalentRetention(retentionBase,fixedRetention,retentionEntries,subtotalBasis);
      if(primary===null){setRetentionModeError('Não é possível manter o mesmo valor com as retenções adicionais existentes. Ajuste o valor fixo ou a base.');return;}
      setRetentionPct(primary);
    }
    setRetentionModeError('');setRetentionMode(mode);
  };
  const target=targetRefund.trim()?parseBRL(targetRefund):null;
  const suggestion=retentionCalculatorOpen&&target!==null?calculateRetentionForTarget(calculationData,target):null;

  const handleSave = async () => {
    if (!onUpdateDistrato||savingDistrato) return;
    setSaveError('');setSavedSuccess(false);
    const issue=validateBilateralRetention(bilateralFields)||(fixedMode?validateFixedRetention(retentionBase,fixedRetention):validateMixedRetention(retentionBase,retentionPct,retentionEntries,subtotalBasis));if(issue){window.alert(issue);return;}
    const updated: DistratoScreenData = {
      retentionCalculationMode:judicial?'subtotal':retentionBasisMode,
      ...((source||legacyDistrato)?.judicialCalculation?{judicialCalculation:(source||legacyDistrato)!.judicialCalculation}:{}),
      paidPrincipalAmount: principal,
      contractInterestAmount: interest,
      monetaryCorrectionAmount: correction,
      additionAmount: addition,
      discountAmount: discount,
      assignmentOfRightsAmount: cession,
      totalPaidAmount: totals.totalPaidAmount,
      retentionPercentage: fixedMode?(equivalentPct??0):retentionPct,
      retentionEntries,
      retentionMode,fixedRetentionAmount:contractualAmount,...bilateralFields,
      outstandingIptuAmount: outstandingIptu,
      ...(linkedIptu&&sync.source?{outstandingIptuSource:sync.source}:{}),
      outstandingSaleCostsAmount: outstandingSaleCosts,
      ...(linkedIptu&&costSync.source?{outstandingSaleCostsSource:costSync.source}:{}),
      outstandingDebtAmount: totals.outstandingDebtAmount,
      balanceDueAmount: totals.balanceDueAmount,
      calculatedRetentionAmount: totals.calculatedRetentionAmount,
      totalToReceive: totals.totalToReceive,
      distratoNotes: notes,
    };
    if(addendum&&!window.confirm(`Salvar o demonstrativo do aditivo? Total pago: ${formatBRL(updated.totalPaidAmount)} · Retenção: ${formatBRL(updated.calculatedRetentionAmount)} · Saldo: ${formatBRL(updated.totalToReceive)}. O distrato original e os pagamentos não serão alterados.`))return;
    setSavingDistrato(true);
    try{
      const confirmed=await onUpdateDistrato(updated);
      if(confirmed===false)throw Error('Salvamento não confirmado na base compartilhada.');
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    }catch(error){setSaveError(error instanceof Error?error.message:'Não foi possível salvar '+screenLabel+'.');}
    finally{setSavingDistrato(false);}
  };

  /** Clique no montante: ir ao formulário de onde ele é calculado, sem sublinhado. */
  const openAmountOrigin=(type:'paid'|'retention'|'net'|'iptu'|'costs')=>{
    const id=prefix+(type==='paid'?'composition':type==='retention'?'retention':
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
                {screenLabel}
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
              {addendum?'Demonstrativo Financeiro do Aditivo':'Demonstrativo Financeiro do Distrato Contratual'}{matchesLegacyIllustrativeDistrato(source)&&<span role="alert" className="block text-amber-500 text-xs">A composição coincide com um antigo exemplo automático. Confira os documentos; nenhum valor salvo foi apagado.</span>}
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              {addendum?'Demonstrativo independente: os valores não alteram o distrato original, o acordo judicial ou suas parcelas.':'Cálculo completo do valor total pago pelo cliente, juros, correção monetária, acréscimos, deduções e aplicação da alíquota de retenção contratual.'}
            </p>
          </div>

          {canEdit && onUpdateDistrato && (
            <button
              onClick={handleSave}
              disabled={savingDistrato}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow transition"
            >
              <Save className="w-4 h-4" />
              {savingDistrato?'Salvando...':'Salvar Alterações'}
            </button>
          )}
        </div>

        {addendum&&!source&&Boolean(judicialCalculationFromTask(task)?.addendum.rows.length)&&<p role="status" className="mt-2 text-xs text-amber-200">Existe um demonstrativo jurídico legado. Confira os valores originais antes de preencher este aditivo; nenhum dado legado será substituído.</p>}
        {saveError&&<p role="alert" className="mt-3 text-xs text-red-400">{saveError}</p>}
        {savedSuccess && (
          <div className="mt-3 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-3 py-1.5 rounded-md text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Dados da {screenLabel} atualizados com sucesso no processo!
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
              {bilateral?'Retenção contratual + fruição':`Retenção (${fixedMode?'valor fixo':retentionTotalPct+'%'})`}
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-700">
            {clickable(totals.calculatedRetentionAmount,'retenção','retention','- ')}
          </div>
          <p className="text-xs text-amber-700/80 mt-1">
            {fixedMode?'Retenção contratual por valor fixo informado · '+(equivalentPct===null?'sem base':equivalentPct.toLocaleString('pt-BR',{maximumFractionDigits:6})+'%'):subtotalBasis?`Retenção total equivalente de ${retentionTotalPct}% · percentuais sobre o subtotal após descontos fixos`:`Retenção de ${retentionTotalPct}% aplicada sobre ${contractBase?'o valor do contrato':'o total pago'}`}
          </p>
        </div>

        {/* Saldo Líquido a Devolver / Receber */}
        <div className={`bg-white rounded-xl border p-4 shadow-xs bg-gradient-to-br to-white ${signedBalance<0?'border-rose-400 from-rose-50/50':'border-emerald-200 from-emerald-50/50'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-emerald-800 uppercase tracking-wider">
              Total a Restituir / Receber
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-bold ${signedBalance<0?'text-rose-600':'text-emerald-700'}`}>
            {clickable(signedBalance,addendum?'saldo líquido do aditivo':'saldo líquido do distrato','net')}
          </div>
          <p className="text-xs text-emerald-700/80 mt-1">
            {signedBalance<0?'Saldo contábil negativo — não há valor a restituir ao cliente.':noRetention?'Restituição integral — sem retenção e sem descontos':'Valor líquido final disponível para devolução ao cliente'}
          </p>
        </div>
      </div>

      {/* Formulário Interativo de Valores e Retenção */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Painel Esquerdo: Composição dos Pagamentos */}
        <div id={prefix+'composition-'+task.id} tabIndex={-1} className="scroll-mt-24 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
            <DollarSign className="w-4 h-4 text-indigo-600" />
            Composição das Parcelas Pagas pelo Cliente
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Valor Principal (R$) *
              </label>
              <DistratoMoneyField label="Valor Principal" value={principal} onChange={setPrincipal} disabled={!canEdit}/> 
              <span className="text-[10px] text-slate-400">Total do montante base amortizado</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Juros Contratuais (R$)
              </label>
              <DistratoMoneyField label="Juros Contratuais" value={interest} onChange={setInterest} disabled={!canEdit}/> 
              <span className="text-[10px] text-slate-400">Juros remuneratórios ou moratórios</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Correção Monetária (R$)
              </label>
              <DistratoMoneyField label="Correção Monetária" value={correction} onChange={setCorrection} disabled={!canEdit}/> 
              <span className="text-[10px] text-slate-400">Atualização por índices (IPCA/INCC)</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Acréscimos / Multas (R$)
              </label>
              <DistratoMoneyField label="Acréscimos / Multas" value={addition} onChange={setAddition} disabled={!canEdit}/> 
              <span className="text-[10px] text-slate-400">Outros acréscimos recebidos</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Descontos Concedidos (R$)
              </label>
              <DistratoMoneyField label="Descontos Concedidos" value={discount} onChange={setDiscount} disabled={!canEdit}/> 
              <span className="text-[10px] text-slate-400">Descontos a subtrair do cálculo</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Cessão de Direito (R$)
              </label>
              <DistratoMoneyField label="Cessão de Direito" value={cession} onChange={setCession} disabled={!canEdit}/> 
              <span className="text-[10px] text-slate-400">Taxa de cessão ou transferência</span>
            </div>
          </div>
          <div id={prefix+'balance-'+task.id} tabIndex={-1} className="scroll-mt-24">
            {(!contractBase||contractAmount>0)?<DistratoPaidDistributionChart totals={totals} iptu={noRetention?0:outstandingIptu} costs={noRetention?0:outstandingSaleCosts} onNavigate={openAmountOrigin} fruition={bilateral?fruitionAmount:undefined} />:<p role="status" className="text-xs font-semibold text-amber-500">Informe o valor do contrato para visualizar a distribuição bilateral.</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Observações / Justificativa da {screenLabel}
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

        {/* Painel Direito: Parâmetros de Retenção */}
        <div id={prefix+'retention-'+task.id} tabIndex={-1} className="scroll-mt-24 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
            <Percent className="w-4 h-4 text-amber-600" />
            Parâmetros de Retenção Contratual
          </h4>

          {bilateral&&<BilateralRetentionFields base={bilateralBase} paidAmount={totals.totalPaidAmount} onBase={value=>{setBilateralBase(value);setRetentionModeError('');}} contractAmount={contractAmount} fruitionAmount={fruitionAmount} onContract={setContractAmount} onFruition={setFruitionAmount} disabled={!canEdit} legacy={!source?.bilateralRetention}/>}
          {<label className="block text-xs font-semibold">Modalidade de retenção
            <select className="block w-full border rounded p-2" disabled={!canEdit} value={retentionMode} onChange={e=>switchRetentionMode(e.target.value as 'percentage'|'fixed')}><option value="percentage">Percentual e descontos adicionais</option><option value="fixed">Valor fixo total (R$)</option></select>
          </label>}
          {!fixedMode&&!judicial&&<label className="block text-xs font-semibold">Base de aplicação dos percentuais
            <select aria-label="Base de aplicação dos percentuais" className="block w-full rounded border p-2" value={retentionBasisMode} disabled={!canEdit} onChange={e=>{const value=e.target.value as 'auto'|'original'|'subtotal';const issue=validateMixedRetention(retentionBase,retentionPct,retentionEntries,resolveRetentionCalculationMode({retentionCalculationMode:value,retentionEntries,...bilateralFields})==='subtotal');if(issue){setRetentionModeError(issue);return;}setRetentionBasisMode(value);setRetentionModeError('');}}>
              <option value="auto">Automático — descontar valores fixos primeiro (distrato sobre valor pago)</option>
              <option value="original" disabled={!contractBase&&retentionEntries.some(e=>e.mode==='fixed'&&(e.fixedAmount??0)>0)}>Base original — sem descontos fixos ou base contratual</option>
              <option value="subtotal">Subtotal — descontar valores fixos antes dos percentuais</option>
            </select>
            <span className="block mt-1">Regra UAU: o desconto fixo antecede os percentuais sobre o valor pago, inclusive em processos antigos. Base em uso: {subtotalBasis?'subtotal após descontos fixos':'base original'}. Salve para aplicar ao processo.</span>
          </label>}
          {adminSuggestion&&<section aria-label="Sugestão de retenção para cancelamento administrativo" className="space-y-2 rounded-lg border border-slate-500 p-3 text-xs">
            <h4 className="font-bold">Referência preferencial: até 50% de retenção</h4>
            <p role="status" className={!Number.isFinite(totals.balanceDueAmount)||!Number.isFinite(totals.totalPaidAmount)||totals.totalPaidAmount<=0?'font-semibold text-amber-600':totals.balanceDueAmount>0?'font-semibold text-rose-600':'font-semibold text-emerald-700'}>{adminSuggestion.reason}</p>
            {recommendation&&<>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <p>Retenção total sugerida: <strong>{recommendation.totalPercentage.toLocaleString('pt-BR',{maximumFractionDigits:8})}%</strong></p>
                <p>Valor da retenção: <strong>{formatBRL(recommendation.retentionAmount)}</strong></p>
                <p className={recommendation.balance<0?'font-semibold text-rose-600':'font-semibold text-emerald-700'}>Saldo a restituir: <strong>{formatBRL(recommendation.balance)}</strong></p>
              </div>
              {recommendation.mode==='percentage'&&<p>Percentual principal a aplicar: <strong>{formatRetentionPercentage(recommendation.percentage)}%</strong>. Descontos adicionais preservados.</p>}
              <button type="button" disabled={!canEdit} onClick={()=>{if(recommendation.mode==='fixed'){setFixedRetention(recommendation.retentionAmount);setRetentionModeError('');}else updatePrimaryRetention(recommendation.percentage);}} className="rounded-lg border border-indigo-400 px-3 py-2 font-bold disabled:opacity-40">Aplicar retenção sugerida</button>
              <p>A sugestão não altera os dados salvos até que você aplique e salve a Tela de Distrato.</p>
            </>}
          </section>}
          {retentionModeError&&<p role="alert" className="text-xs font-semibold text-rose-600">{retentionModeError}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold">{bilateral?'Valor da retenção contratual (R$)':'Valor total da retenção (R$)'}
              <DistratoMoneyField label="Valor total da retenção" value={fixedMode?fixedRetention:contractualAmount} onChange={v=>{setFixedRetention(v);setRetentionModeError('');setRetentionMode('fixed');}} disabled={!canEdit} max={retentionBase}/>
            </label>
            <div className="text-xs font-semibold">Percentual total equivalente
              <output className="mt-1 block rounded border p-2 text-sm">{equivalentPct===null?'Sem base para cálculo':equivalentPct.toLocaleString('pt-BR',{maximumFractionDigits:6})+'%'}</output>
            </div>
          </div>
          {fixedMode&&validateFixedRetention(retentionBase,fixedRetention)&&<p role="alert" className="text-xs text-rose-600">Valor superior à base da retenção ou inválido.</p>}
          <p className="text-xs">Edite o valor em reais ou escolha Percentual para informar a alíquota. O valor equivalente é recalculado sobre {contractBase?'o valor do contrato':'o total pago'}, sem duplicar descontos.</p>
          {fixedMode?<p className="text-xs">{retentionEntries.length?'Retenções adicionais preservadas, mas não somadas ao valor fixo total. Para combinar descontos, escolha Percentual e descontos adicionais.':'O valor fixo é a retenção total. Para combinar descontos, escolha Percentual e descontos adicionais.'}</p>:<><div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                Desconto 1 · Percentual de retenção ({subtotalBasis?'subtotal após descontos fixos':contractBase?'valor do contrato':'valor pago'})
              </label>
              <RetentionPercentageInput value={retentionPct} onChange={updatePrimaryRetention} disabled={!canEdit}/>
            </div>

            {/* Slider */}
            <input
              type="range"
              aria-label="Ajustar percentual de retenção pela barra"
              disabled={!canEdit}
              min="0"
              max="100"
              step="any"
              value={retentionPct}
              onChange={(e) => updatePrimaryRetention(parseFloat(e.target.value) || 0)}
              className="ft-retention-slider w-full cursor-pointer disabled:cursor-default"
              style={{'--ft-retention-fill':`${retentionPct}%`} as React.CSSProperties}
            />

            {/* Botões rápidos */}
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[11px] text-slate-500">Alíquotas comuns:</span>
              {quickPcts.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  disabled={!canEdit}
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

          <button type="button" aria-expanded={retentionCalculatorOpen} aria-controls={addendum?'ft-addendum-retention-calculator':'ft-retention-calculator'}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-400 px-3 py-2 text-xs font-semibold"
            onClick={()=>setRetentionCalculatorOpen(open=>!open)}>
            <Calculator className="h-4 w-4" aria-hidden="true"/> Calcular percentual de retenção
          </button>
          {retentionCalculatorOpen&&<section id={addendum?'ft-addendum-retention-calculator':'ft-retention-calculator'} className="space-y-2 rounded-lg border border-indigo-300 p-3 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold">Saldo desejado a restituir (R$)</span>
              <CurrencyInput type="text" inputMode="decimal" value={targetRefund} onChange={event=>setTargetRefund(event.target.value)}
                className="block w-full max-w-48 rounded-lg border px-2 py-1.5"/>
            </label>
            <div role="status">
              {suggestion?<p>Retenção principal sugerida: <strong>{formatRetentionPercentage(suggestion.percentage)}%</strong>
                {' · '}Retenção total: {formatBRL(suggestion.retentionAmount)}{' · '}Saldo: {formatBRL(suggestion.balance)}</p>:
                <p>{target===null||target<0?'Informe um saldo válido a partir de zero.':
                  'Não foi possível atingir esse saldo com a base, os débitos e as retenções atuais.'}</p>}
            </div>
            <button type="button" disabled={!canEdit||!suggestion}
              className="rounded-lg bg-indigo-700 px-3 py-2 font-semibold text-white disabled:opacity-50" onClick={()=>{
                if(suggestion)updatePrimaryRetention(suggestion.percentage);
              }}>Aplicar percentual ao formulário</button>
          </section>}
          <AdditionalRetentionFields primary={retentionPct} entries={retentionEntries} onEntries={setRetentionEntries} totalPaid={retentionBase} calculatedTotal={contractualAmount} contractBase={contractBase} paidAmount={totals.totalPaidAmount} subtotalBasis={subtotalBasis} disabled={!canEdit}/></>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label id={prefix+'iptu-'+task.id} tabIndex={-1} className="scroll-mt-24 text-xs font-semibold text-slate-700">IPTU em aberto (R$)
              <DistratoMoneyField label="IPTU em aberto" value={outstandingIptu} onChange={setOutstandingIptu} disabled={!canEdit||(linkedIptu&&sync.source==='calculated'&&sync.calculated!==undefined)}/>
              {linkedIptu&&sync.source==='calculated'&&<span className="block text-xs">Preenchido pelo cálculo de IPTU com taxa administrativa.</span>}
              {linkedIptu&&sync.difference>0&&<span role="alert" className="block text-xs font-bold text-amber-600">Divergência de IPTU: calculado {formatBRL(sync.calculated!)} · valor anterior {formatBRL(iptuDraft.outstandingIptuAmount??0)} · diferença {formatBRL(sync.difference)}. {sync.source==='calculated'?'A ficha do Cancelamento ADM prevalece.':'Confira a origem antes de salvar.'}</span>}
              {linkedIptu&&canEdit&&sync.source==='manual'&&<button type="button" className="mt-1 text-xs underline" onClick={()=>setIptuDraft({})}>Usar cálculo de IPTU</button>}
            </label>
            <label id={prefix+'costs-'+task.id} tabIndex={-1} className="scroll-mt-24 text-xs font-semibold text-slate-700">Custas da venda em aberto (R$)
              <DistratoMoneyField label="Custas da venda em aberto" value={outstandingSaleCosts} onChange={setOutstandingSaleCosts} disabled={!canEdit}/>
              {linkedIptu&&costSync.source==='calculated'&&<span className="block text-xs">Preenchido pela soma das custas registradas em Cancelamento ADM.</span>}
              {linkedIptu&&costSync.items.length>0&&<span className="block text-xs font-normal mt-1">{costSync.items.map(item=><span key={item.label} className="block">{item.label}: {formatBRL(item.amount)}</span>)}</span>}
              {linkedIptu&&costSync.difference>0&&<span role="alert" className="block text-xs font-bold text-amber-600">Divergência de custas: ADM {formatBRL(costSync.calculated!)} · distrato {formatBRL(outstandingSaleCosts)} · diferença {formatBRL(costSync.difference)}.</span>}
              {linkedIptu&&canEdit&&costSync.source==='manual'&&costSync.calculated!==undefined&&<button type="button" className="mt-1 text-xs underline" onClick={()=>setCostsDraft({outstandingSaleCostsSource:'calculated'})}>Usar soma das custas do Cancelamento ADM</button>}
            </label>
          </div>

        </div>
      </div>
    </div>
  );
};
