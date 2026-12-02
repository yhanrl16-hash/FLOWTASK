import React from 'react';
import {CurrencyInput} from './CurrencyInput';
import {formatBRL} from '../utils/processCalculations';
type Props={base:'contract'|'paid';paidAmount:number;onBase:(base:'contract'|'paid')=>void;contractAmount:number;fruitionAmount:number;onContract:(value:number)=>void;onFruition:(value:number)=>void;disabled?:boolean;legacy?:boolean};
export function BilateralRetentionFields({base,paidAmount,onBase,contractAmount,fruitionAmount,onContract,onFruition,disabled=false,legacy=false}:Props){
 return <section aria-label="Retenção exclusiva do distrato bilateral" className="space-y-2 rounded-lg border border-indigo-400 p-3 text-xs">
  <h5 className="font-bold">Base de retenção — Distrato Bilateral</h5>
  <label className="block font-semibold">Calcular percentual sobre<select aria-label="Base de cálculo da retenção" value={base} disabled={disabled} onChange={e=>onBase(e.target.value as 'contract'|'paid')} className="block w-full rounded border p-2"><option value="contract">Valor do contrato</option><option value="paid">Valor pago pelo cliente</option></select></label>
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
   <label className="font-semibold">Valor do contrato (R$) {base==='contract'?'*':'(opcional)'}<CurrencyInput aria-label="Valor do contrato" value={contractAmount||''} min={0} disabled={disabled} onChange={e=>onContract(Math.max(0,Number(e.target.value)||0))} className="block w-full rounded border p-2" placeholder="Informe o valor contratual"/></label>
   {fruitionAmount>0&&<label className="font-semibold">Fruição legada (R$)<CurrencyInput aria-label="Retenção de fruição" value={fruitionAmount} min={0} disabled={disabled} onChange={e=>onFruition(Math.max(0,Number(e.target.value)||0))} className="block w-full rounded border p-2"/></label>}
  </div>
  <p>Os percentuais de retenção incidem sobre {base==='contract'?'o valor atualizado do contrato':'o total pago pelo cliente'}. Cadastre a fruição em Retenções adicionais, com percentual e coeficiente.</p>
  {fruitionAmount>0&&<p role="alert" className="font-semibold text-amber-600">Existe fruição legada em reais já abatida no cálculo. Para substituí-la por uma retenção adicional percentual, zere o valor legado antes de cadastrar a nova linha. Não duplique a cobrança.</p>}
  {legacy&&<p className="font-semibold text-amber-500">Confira a base e a alíquota anterior antes de salvar. O cálculo antigo não será alterado sem salvamento.</p>}
  {base==='contract'&&contractAmount<=0&&<p role="alert" className="font-bold text-amber-500">Informe o valor do contrato antes de salvar o cálculo.{legacy?' O registro anterior permanece salvo até a conferência e novo salvamento.':''} Os resultados atuais são provisórios.</p>}
  <p>Base da retenção contratual: <strong>{formatBRL(base==='contract'?contractAmount:paidAmount)}</strong></p>
 </section>;
}
