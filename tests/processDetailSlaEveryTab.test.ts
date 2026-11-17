import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const tablist=src.indexOf('role="tablist" aria-label="Abas do processo"');
const globalPanel=src.indexOf('className="ft-process-global-sla');
const summary=src.indexOf("visibleTab === 'resumo' && (");
const payment=src.indexOf("activeTab === 'pagamento' && (");
assert.ok(tablist>=0&&globalPanel>tablist&&summary>globalPanel,
 'SLA precisa aparecer após a navegação e antes das abas condicionais');
assert.ok(payment>summary,'Aba Pagamento preservada');
assert.equal((src.match(/ft-stage-sla-panel/g)||[]).length,1,
 'Não criar cópias do SLA em cada aba');
assert.equal((src.match(/CONTROLE DE SLA \(48 HORAS POR ETAPA\)/g)||[]).length,1,
 'Título único e compartilhado');
assert.ok(src.includes('aria-label="Controle de SLA disponível em todas as abas do processo"'));
assert.doesNotMatch(src,/if\(group==='sla'\)return/,
 'SLA não pode depender exclusivamente de um grupo da aba Resumo');

const shared=src.slice(globalPanel,summary);
for(const marker of [
  'ft-stage-sla-panel','CONTROLE DE SLA (48 HORAS POR ETAPA)',
  'ETAPA ATUAL','RESPONSÁVEL','INÍCIO DA ETAPA',
  'STATUS DO SLA','TEMPO RESTANTE','PRAZO FINAL (48H)',
  'sla.formattedRemaining','sla.formattedDelay','sla.statusLabel',
  'onOpenStageChange(task)','onOpenTransfer(task)',
  'downloadProcessDiagnosticLog(task,stages)','toggleSlaPause',
  'setActiveTab(\'aprovacao\')','setActiveTab(\'pagamento\')',
]){
 assert.ok(shared.includes(marker),'Painel global preserva '+marker);
}
assert.match(src,/const sla = calculateProcessSLA\(task, stages, now\)/,
 'Um único cálculo de SLA deve alimentar todas as abas');
assert.match(src,/const summaryOrder=\[\.\.\.summaryGroupOrder\.filter\(group=>\['client','custom','overview'\]/,
 'Somente grupos internos ao resumo podem ser reordenados');
assert.ok(src.includes("'summaryGroupOrder',['client','custom','overview']"));
for(const tabId of [
 'maintenance','resumo','distrato','admin','revisao','etapas',
 'comentarios','pendencias','documentos','aprovacao','pagamento'
]){
 assert.ok(src.includes("id: '"+tabId+"'"),'Aba preservada: '+tabId);
}
assert.match(src,/className="ft-process-tabs sticky top-0/,
 'Navegação do processo preservada');
assert.match(src,/<details open className="ft-stage-sla-panel/,
 'SLA compartilhado inicia visível, podendo ser recolhido');
assert.ok(src.indexOf('className="ft-stage-sla-panel')<src.indexOf("visibleTab === 'resumo' &&"),
 'SLA está fora da aba Resumo');

console.log('SLA 48h: painel único, visível em todas as abas, com ações e cálculos originais preservados OK.');
