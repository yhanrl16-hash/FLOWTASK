import React from 'react';
import {CurrencyInput} from './CurrencyInput';
import {formatBRL} from '../utils/processCalculations';
type Props={contractAmount:number;fruitionAmount:number;onContract:(value:number)=>void;onFruition:(value:number)=>void;disabled?:boolean;legacy?:boolean};
export function BilateralRetentionFields({contractAmount,fruitionAmount,onContract,onFruition,disabled=false,legacy=false}:Props){
 return <section aria-label="Retenção exclusiva do distrato bilateral" className="space-y-2 rounded-lg border border-indigo-400 p-3 text-xs">
  <h5 className="font-bold">Base contratual — Distrato Bilateral</h5>
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
   <label className="font-semibold">Valor do contrato (R$) *<CurrencyInput aria-label="Valor do contrato" value={contractAmount||''} min={0} disabled={disabled} onChange={e=>onContract(Math.max(0,Number(e.target.value)||0))} className="block w-full rounded border p-2" placeholder="Informe o valor contratual"/></label>
   {fruitionAmount>0&&<label className="font-semibold">Fruição legada (R$)<CurrencyInput aria-label="Retenção de fruição" value={fruitionAmount} min={0} disabled={disabled} onChange={e=>onFruition(Math.max(0,Number(e.target.value)||0))} className="block w-full rounded border p-2"/></label>}
  </div>
  <p>Os percentuais de retenção contratual incidem sobre o valor atualizado do contrato. Cadastre a fruição em Retenções adicionais, com percentual e coeficiente.</p>
  {fruitionAmount>0&&<p role="alert" className="font-semibold text-amber-600">Existe fruição legada em reais já abatida no cálculo. Para substituí-la por uma retenção adicional percentual, zere o valor legado antes de cadastrar a nova linha. Não duplique a cobrança.</p>}
  {legacy&&<p className="font-semibold text-amber-500">Confira a alíquota anterior: o percentual passa a incidir sobre o contrato, não sobre o valor pago. O cálculo antigo não será alterado sem salvamento.</p>}
  {contractAmount<=0&&<p role="alert" className="font-bold text-amber-500">Informe o valor do contrato antes de salvar o cálculo.{legacy?' O registro anterior permanece salvo até a conferência e novo salvamento.':''} Os resultados atuais são provisórios.</p>}
  {contractAmount>0&&<p>Base da retenção contratual: <strong>{formatBRL(contractAmount)}</strong></p>}
 </section>;
}
