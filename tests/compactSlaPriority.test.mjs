import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const start=modal.indexOf('data-testid="process-sla-priority"');
const end=modal.indexOf('ft-stage-sla-actions',start);
assert.ok(start>=0&&end>start,'Prioridade deve continuar dentro do controle global de SLA');
const section=modal.slice(start,end);
assert.match(section,/\{priorityBadge\.label\}/,
 'A etiqueta colorida deve mostrar a classificação efetiva');
assert.match(section,/\{canEditAdmin && <ChevronDown/,
 'A própria etiqueta de prioridade deve oferecer indicador de seleção');
assert.match(section,/data-testid="process-priority-select"/,
 'O seletor de prioridade deve continuar operante');
assert.match(section,/className="absolute inset-0 h-full w-full cursor-pointer opacity-0/,
 'A seleção deve acontecer sobre a etiqueta, sem caixa separada');
assert.match(section,/value=\{task\.priorityOverride\|\|'automatic'\}/,
 'Valor manual deve persistir e permitir retorno ao automático');
assert.match(section,/onChange=\{event=>handlePriorityOverrideChange\(event\.target\.value\)\}/,
 'A alteração permanece vinculada ao salvamento oficial');
assert.match(section,/disabled=\{!canEditAdmin\}/,
 'Sem permissão de edição a prioridade deve ficar bloqueada');
for(const level of ['automatic','urgente','alta','normal','baixa'])
 assert.ok(section.includes(`<option value="${level}">`),
  'Todas as classificações e o retorno ao automático devem estar disponíveis');
assert.doesNotMatch(section,/Automática sugerida:|Manual •|<p className=/,
 'Não mostrar explicações textuais de prazos nem instruções de prioridade');
assert.ok(!modal.includes('priorityExplanation'),
 'A tela não precisa montar instruções extras para a prioridade');
assert.match(modal,/ft-stage-sla-metrics flex flex-wrap items-start gap-x-3 gap-y-2/,
 'Os indicadores do SLA devem alinhar pelo topo, sem espaçamento vazio vertical');
assert.match(modal,/ft-stage-sla-content p-3 shrink-0/,
 'O espaçamento geral do painel deve ser compacto');
assert.ok(!modal.includes('process-priority-header'),
 'Não duplicar a prioridade no cabeçalho do processo');

const timing=modal.slice(modal.indexOf('ft-sla-metric ft-sla-timing'),start);
assert.ok(timing.includes('sla.statusLabel')&&timing.includes('sla.formattedRemaining'),'Status e tempo juntos');
assert.doesNotMatch(timing,/sla\.formattedDelay|animate-pulse/,'Não repetir atraso ou animar a caixa');
const styles=readFileSync('src/index.css','utf8');
assert.match(styles,/\.ft-stage-sla-metrics\s*\{display:grid;grid-template-columns:/);
console.log('Prioridade compacta: etiqueta seletora, sem instruções visíveis, permissões e SLA alinhados OK.');

const progress=readFileSync('src/components/ProcessPriorityProgress.tsx','utf8');
assert.ok(progress.includes('role="tooltip"')&&progress.includes('aria-describedby={tooltipId}'));
assert.ok(progress.includes('onMouseEnter=')&&progress.includes('onFocus=')&&progress.includes('onKeyDown='));
assert.ok(progress.includes('showTooltip?"ft-sla-priority-tooltip":"sr-only"'));
assert.ok(!progress.includes('font-medium break-words">Critério:'));
assert.match(styles,/@container \(max-width:850px\)/);
assert.match(styles,/@container \(max-width:560px\)/);
assert.ok(modal.includes('ft-sla-header'));

const identity=readFileSync('src/components/ProcessIdentityMarquee.tsx','utf8');
assert.match(modal,/<ProcessIdentityMarquee identity=\{taskIdentity\}\/>/);
assert.match(modal,/aria-label="Copiar identificação completa da tarefa"/);
assert.match(identity,/text\.getBoundingClientRect\(\)\.width-viewport\.clientWidth/);
assert.match(identity,/data-overflow=\{overflow>0\}/);
assert.match(identity,/ResizeObserver/);
assert.match(styles,/width:var\(--ft-identity-preferred-width,clamp\(210px,32%,420px\)\);max-width:min\(60%,calc\(100% - 350px\)\)/);
assert.match(styles,/\.ft-process-identity-marquee\[data-overflow=true\] \.ft-process-identity-marquee-text/);
assert.match(styles,/animation:ftIdentityMarquee/);
assert.match(styles,/animation-play-state:paused/);
assert.match(styles,/@media\(prefers-reduced-motion:reduce\)/);
console.log('Identificação limitada, texto longo em movimento e cópia completa preservada.');

const resizeHandle=readFileSync('src/components/ProcessHeaderResizeHandle.tsx','utf8');
assert.match(modal,/<ProcessHeaderResizeHandle width=\{adjustedIdentityWidth\} onChange=\{setHeaderIdentityWidth\}\/>/);
assert.match(modal,/useSessionDraftState<number\|null>\(currentUser.id,'process-header-layout','identityWidth',null\)/);
assert.match(resizeHandle,/role="separator"/);
assert.match(resizeHandle,/setPointerCapture\(event.pointerId\)/);
assert.match(resizeHandle,/current.startWidth\+event.clientX-current.startX/);
assert.match(resizeHandle,/onDoubleClick=\{\(\)=>onChange\(null\)\}/);
assert.match(resizeHandle,/case 'ArrowLeft'/);
assert.match(resizeHandle,/case 'ArrowRight'/);
assert.match(styles,/cursor:col-resize;touch-action:none/);
assert.match(styles,/\.ft-process-header-resize-handle\{display:none;\}/);
console.log('Divisor ajustável entre identificação e SLA, com limites, teclado e preferência de sessão.');
