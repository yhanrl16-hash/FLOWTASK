import React from 'react';
import {distratoPaidDistribution} from '../utils/distratoPaidDistribution';
import {formatBRL} from '../utils/processCalculations';
import type {calculateDistratoTotals} from '../utils/processCalculations';
type Props={totals:ReturnType<typeof calculateDistratoTotals>;iptu:number;costs:number;fruition?:number;onNavigate?:(key:'retention'|'iptu'|'costs'|'net')=>void};
const percent=(n:number|null)=>n===null?'—':n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
export function DistratoPaidDistributionChart({totals,iptu,costs,fruition,onNavigate}:Props){
 const model=distratoPaidDistribution(totals,iptu,costs,fruition);
 return <section aria-label="Distribuição do valor pago" className="ft-distrato-distribution rounded-lg border border-slate-400 p-3 space-y-3">
  <div className="flex flex-wrap items-baseline justify-between gap-2"><h5 className="text-sm font-bold">Distribuição do valor pago</h5><span className="text-xs font-semibold">Base: {formatBRL(totals.totalPaidAmount)}</span></div>
  {model.status==='ready'?<>
   <svg role="img" aria-label={model.rows.map(row=>row.label+': '+percent(row.percentage)).join('; ')} viewBox="0 0 1000 24" preserveAspectRatio="none" className="block w-full rounded-lg" style={{height:24,overflow:'hidden'}}>
    {model.rows.filter(row=>row.width>0).map(row=><rect key={row.key} x={row.start*10} y="0" width={row.width*10} height="24" fill={row.color}><title>{row.label}: {formatBRL(row.amount)} ({percent(row.percentage)})</title></rect>)}
    {model.baseMarker!==null&&<line x1={model.baseMarker*10} x2={model.baseMarker*10} y1="0" y2="24" stroke="#fff" strokeWidth="4" strokeDasharray="4 3"/>}
   </svg>
  </>:<p role="status" className="text-xs font-semibold">{model.status==='empty'?'Sem base positiva para calcular percentuais.':model.status==='mismatch'?'A composição não fecha com o cálculo oficial em centavos. Confira os valores antes de interpretar o gráfico.':'Valores inválidos para exibir a distribuição.'}</p>}
  {Number.isFinite(totals.balanceDueAmount)&&totals.balanceDueAmount>0&&<p role="status" className="text-xs font-semibold text-rose-500">Saldo devedor para análise: {formatBRL(totals.balanceDueAmount)}.{model.baseMarker!==null?' A linha branca marca 100% do valor pago; a barra inclui o excesso de débitos e retenção.':''}</p>}
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
   {model.rows.map(row=><button type="button" key={row.key} onClick={()=>onNavigate?.(row.key==='fruition'?'retention':row.key)} disabled={!onNavigate} title={'Ver origem: '+row.label} className="ft-distrato-distribution-item flex items-center gap-2 rounded-md border border-slate-400 p-2 text-left">
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className="shrink-0"><circle cx="6" cy="6" r="5" fill={row.color}/></svg>
    <span className="min-w-0 flex-1"><span className="block text-xs font-semibold">{row.label}</span><span className="block text-xs">{formatBRL(row.amount)}</span></span>
    <strong className="text-sm tabular-nums">{percent(row.percentage)}</strong>
   </button>)}
  </div>
  <p className="text-[11px]">Percentuais sobre o total pago. Atualização conforme os valores da tela, inclusive alterações ainda não salvas.</p>
 </section>;
}
