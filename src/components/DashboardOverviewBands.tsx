import React from 'react';
import type {dashboardSnapshot} from '../utils/dashboardSnapshot';
import {formatBRL} from '../utils/processCalculations';
import type {DashboardCardId} from '../utils/dashboardCardColors';
type Snapshot=ReturnType<typeof dashboardSnapshot>;
type Props={snap:Snapshot|null;paymentRisk:number|null;onPaymentRisk:()=>void;onFilter:(type:string,value:string)=>void;onBase:(kind:'total'|'active'|'final')=>void;style:(id:DashboardCardId)=>React.CSSProperties|undefined};
export function overviewStatusRows(s:Snapshot|null){
 return [
 ['Etapa não localizada',s?.missingStage,'stage','__sem_etapa','status-total','amber'],
 ['Em Conferência',s?.emConferenciaCount,'stage','__conferencia','status-review','blue'],
 ['Aprovação',s?.emAprovacaoCount,'group','approvals','status-approval','purple'],
 ['Controle de Pagamento',s?.aguardandoPagamentoCount,'group','payments','status-awaiting-payment','teal'],
 ['Em Pagamento',s?.pagamentoEmAndamentoCount,'stage','__pagamento_andamento','status-payment','orange'],
 ['Finalizados (aba)',s?.finalizadosCount,'group','completed',null,'green'],
 ['Arquivo',s?.archiveCount,'group','archive','status-done','slate'],
 ['Cancelados',s?.canceladosCount,'stage','__cancelados','status-canceled','red']
 ] as const;
}
const fmt=(n:number|undefined|null)=>n==null?'—':n.toLocaleString('pt-BR');
const money=(m:{cents:number;samples:number}|undefined)=>m?.samples?formatBRL(m.cents/100):'—';
export function DashboardOverviewBands({snap,paymentRisk,onPaymentRisk,onFilter,onBase,style}:Props){
 const f=snap?.finance;
 const categories=[['Distrato Unilateral',snap?.unilateralCount,'category-unilateral','amber'],['Distrato Bilateral',snap?.bilateralCount,'category-bilateral','green'],['Acordo Jurídico',snap?.acordoCount,'category-legal','blue']] as const;
 const financial=[['Total Acordos Judiciais',f?.agreements,'finance-agreements','blue'],['Restituição Líquida (Distratos)',f?.refunds,'finance-refunds','green'],['IPTU administrativo calculado',f?.iptu,'finance-iptu','amber'],['IPTU retido em acordos',f?.withheld,null,'slate'],['Custas administrativas',f?.costs,null,'slate'],['Honorários registrados',f?.lawyer,null,'slate'],['Pagamento registrado pendente',f?.planned,null,'amber'],['Pagamento registrado com comprovação',f?.paid,null,'green']] as const;
 return <div className="fc-overview-bands">
 <article data-dashboard-window="ops-finance" className="ops-card fc-band"><h2>Categorias Obrigatórias de Processo &amp; Indicadores Financeiros</h2>
 <div className="fc-category-band">{categories.map(([label,value,id,tone])=><button type="button" key={id} disabled={!snap} onClick={()=>onFilter('category',label)} style={style(id)} data-indicator-tone={tone} className="fc-band-tile ft-indicator-card"><span>{label}</span><strong>{fmt(value)}</strong></button>)}</div>
 <div className="fc-finance-band">{financial.map(([label,value,id,tone])=><div key={label} data-indicator-tone={tone} style={id?style(id):undefined} className="fc-band-tile ft-indicator-card"><span>{label}</span><strong>{money(value)}</strong><small>{value?fmt(value.samples)+' registros válidos':'Base indisponível'}</small></div>)}<button type="button" disabled={paymentRisk===null} onClick={onPaymentRisk} className="fc-band-tile ft-indicator-card"><span>Processos com risco de pagamento</span><strong>{fmt(paymentRisk)}</strong></button></div>
 <p className="fc-note">Rubricas do histórico da seleção; não somar entre si nem interpretar como quitação.{f&&(f.unverified||f.invalidPayments)?' Registros sem fonte: '+f.unverified+' · Pagamentos inválidos/duplicados: '+f.invalidPayments+'.':''}</p>
 </article>
 <article data-dashboard-window="ops-base" className="ops-card fc-band"><div className="fc-status-heading"><h2>Indicadores de processos</h2><div className="fc-base-totals">{([['Total',snap?.totalTasks,'total'],['Ativos',snap?.activeCount,'active'],['Em etapa final',snap?.emEtapaFinalCount,'final']] as const).map(([label,value,kind])=><button key={kind} disabled={!snap} type="button" onClick={()=>onBase(kind)}>{label}: <strong>{fmt(value)}</strong></button>)}</div></div>
 <div className="fc-status-strip" tabIndex={0} aria-label="Indicadores de processos, faixa horizontal">{overviewStatusRows(snap).map(([label,value,type,filter,id,tone])=><button type="button" key={filter} disabled={!snap} onClick={()=>onFilter(type,filter)} style={id?style(id):undefined} data-indicator-tone={tone} className="fc-band-tile ft-indicator-card"><span>{label}</span><strong>{fmt(value)}</strong></button>)}</div><p className="fc-note">Recortes de navegação podem se sobrepor; Finalizados (aba) não equivale a etapa final.</p></article></div>;
}
