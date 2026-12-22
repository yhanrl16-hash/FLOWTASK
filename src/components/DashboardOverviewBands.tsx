import {SlaSpeedometer} from './SlaSpeedometer';
import React from 'react';
import type {dashboardSnapshot} from '../utils/dashboardSnapshot';
import {formatBRL} from '../utils/processCalculations';
import {rotateIndicators} from '../utils/dashboardWindowLayout';
import type {DashboardCardId} from '../utils/dashboardCardColors';
type Snapshot=ReturnType<typeof dashboardSnapshot>;
type Props={snap:Snapshot|null;clockReady:boolean;rotation:number;onSlaDetails:()=>void;paymentRisk:number|null;onPaymentRisk:()=>void;onFilter:(type:string,value:string)=>void;onBase:(kind:'total'|'active'|'final')=>void;style:(id:DashboardCardId)=>React.CSSProperties|undefined};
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
export function DashboardOverviewBands({snap,clockReady,rotation,onSlaDetails,paymentRisk,onPaymentRisk,onFilter,onBase,style}:Props){
 const f=snap?.finance;
 const categories=[['Distrato Unilateral',snap?.unilateralCount,'category-unilateral','amber'],['Distrato Bilateral',snap?.bilateralCount,'category-bilateral','green'],['Acordo Jurídico',snap?.acordoCount,'category-legal','blue']] as const;
 const financial=[['Total Acordos Judiciais',f?.agreements,'finance-agreements','blue','Acordos judiciais'],['Restituição Líquida (Distratos)',f?.refunds,'finance-refunds','green','Restituição líquida'],['IPTU administrativo calculado',f?.iptu,'finance-iptu','amber','IPTU adm. calculado'],['IPTU retido em acordos',f?.withheld,null,'orange','IPTU retido (acordos)'],['Custas administrativas',f?.costs,null,'purple','Custas administrativas'],['Honorários registrados',f?.lawyer,null,'indigo','Honorários registrados'],['Pagamento registrado pendente',f?.planned,null,'gold','Pagamento pendente'],['Pagamento registrado com comprovação',f?.paid,null,'teal','Pgto. comprovado']] as const;
 return <div className="fc-overview-bands">
 <article data-dashboard-window="ops-finance" data-dashboard-fixed="true" className="ops-card fc-band"><h2>Categorias Obrigatórias de Processo &amp; Indicadores Financeiros</h2>
 <div className="fc-category-band">{rotateIndicators(categories,rotation).map(([label,value,id,tone])=><button type="button" key={id} data-indicator-key={id} disabled={!snap} onClick={()=>onFilter('category',label)} style={style(id)} data-indicator-tone={tone} className="fc-band-tile"><span>{label}</span><strong>{fmt(value)}</strong></button>)}</div>
 <div className="fc-finance-band">{rotateIndicators([...financial.map(([label,value,id,tone,shortLabel])=>({key:label,element:<div key={label} data-indicator-key={label} title={label} data-indicator-tone={tone} style={id?style(id):undefined} className="fc-band-tile"><span>{shortLabel}</span><strong>{money(value)}</strong><small>{value?fmt(value.samples)+' registros válidos':'Base indisponível'}</small></div>})),{key:'payment-risk',element:<button key="payment-risk" data-indicator-key="payment-risk" title="Processos com risco de pagamento" aria-label={"Processos com risco de pagamento: "+fmt(paymentRisk)} data-indicator-tone="red" type="button" disabled={paymentRisk===null} onClick={onPaymentRisk} className="fc-band-tile"><span>Risco de pagamento</span><strong>{fmt(paymentRisk)}</strong></button>}],rotation).map(item=>item.element)}</div>
 <p className="fc-note">Valores atuais vinculados à aprovação (judicial) ou cálculo (administrativo); pagamentos pendentes pela previsão, pagos pela baixa. Não representam saldo histórico e não devem ser somados entre si.{f&&(f.unverified||f.invalidPayments)?' Base da categoria — registros sem fonte: '+f.unverified+' · Pagamentos inválidos/duplicados: '+f.invalidPayments+'.':''}{f?.undatedFinancialItems?' Rubricas/lançamentos excluídos por falta de data válida: '+f.undatedFinancialItems+'.':''}</p>
 </article>
 <article data-dashboard-window="ops-base" data-dashboard-fixed="true" className="ops-card fc-band"><div className="fc-status-heading"><h2>Indicadores de processos</h2><div className="fc-base-totals">{rotateIndicators([['Cadastrados',snap?.totalTasks,'total'],['Ativos',snap?.activeCount,'active'],['Em etapa final',snap?.emEtapaFinalCount,'final']] as const,rotation).map(([label,value,kind])=><button key={kind} data-indicator-key={kind} disabled={!snap} type="button" onClick={()=>onBase(kind)}>{label}: <strong>{fmt(value)}</strong></button>)}</div></div>
 <div className="fc-status-strip" tabIndex={0} aria-label="Indicadores de processos, faixa horizontal">{rotateIndicators(overviewStatusRows(snap),rotation).map(([label,value,type,filter,id,tone])=><button type="button" key={filter} data-indicator-key={filter} disabled={!snap} onClick={()=>onFilter(type,filter)} style={id?style(id):undefined} data-indicator-tone={tone} className="fc-band-tile"><span>{label}</span><strong>{fmt(value)}</strong></button>)}</div><p className="fc-note">Cadastrados: data de abertura. Ativos e etapas: situação atual no recorte. As abas podem se sobrepor; Finalizados (aba) não equivale a etapa final.</p></article><DashboardSlaBand snap={clockReady?snap:null} rotation={rotation} onFilter={onFilter} style={style} onDetails={onSlaDetails}/></div>;
}

export function overviewSlaRows(s:Snapshot|null){
 return [
 ['No prazo (≥12h)',s?.dentroDoPrazo,'dentro_do_prazo','sla-on-time','green'],
 ['Atenção (4–12h)',s?.proximoVencimento,'proximo_do_vencimento','sla-near','amber'],
 ['Vencendo (<4h)',s?.vencendo,'vencendo','sla-due','orange'],
 ['Vencidos',s?.vencidos,'prazo_vencido','sla-overdue','red'],
 ['Atraso ≥24h',s?.vencidos24h,'vencidos_24h','sla-plus24','crimson'],
 ['Atraso ≥48h',s?.vencidos48h,'vencidos_48h','sla-plus48','burgundy'],
 ['Pausados',s?.pausedCount,'pausado',null,'slate']
 ] as const;
}
function DashboardSlaBand({snap,rotation,onFilter,style,onDetails}:{snap:Snapshot|null;rotation:number;onFilter:Props['onFilter'];style:Props['style'];onDetails:()=>void}){
 const percent=snap&&snap.slaCount?100*(snap.slaCount-snap.vencidos)/snap.slaCount:null;
 return <article data-dashboard-window="ops-gauge" data-dashboard-fixed="true" className="ops-card fc-band"><div className="fc-status-heading"><h2>Controle de SLA (48 Horas por Etapa)</h2><div className="fc-base-totals"><button type="button" disabled={!snap} onClick={onDetails}>Detalhes ↗</button></div></div>
 <div className="fc-sla-overview"><div className="fc-sla-speedometer"><SlaSpeedometer percent={percent} className="fc-sla-meter"/></div><div className="fc-sla-strip" tabIndex={0} aria-label="Indicadores de SLA, faixa horizontal">{rotateIndicators(overviewSlaRows(snap),rotation).map(([label,value,filter,id,tone])=><button key={filter} data-indicator-key={filter} type="button" disabled={!snap} onClick={()=>onFilter('sla',filter)} style={id?style(id):undefined} data-indicator-tone={tone} className="fc-band-tile"><span>{label}</span><strong>{fmt(value)}</strong></button>)}</div></div><p className="fc-note">48 horas de expediente por etapa. Atrasos de 24h e 48h são subconjuntos dos vencidos.{!snap?' Aguardando base e expediente confirmados.':''}</p></article>;
}
