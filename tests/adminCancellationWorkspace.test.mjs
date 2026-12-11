import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const editor=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const workspace=readFileSync('src/components/AdminCancellationWorkspace.tsx','utf8');
const css=readFileSync('src/components/adminCancellationWorkspace.css','utf8');
for(const label of ['Visão integrada','Operacional','Financeiro','Consolidação'])assert.ok(workspace.includes(label));
for(const id of ['dados','vistoria','bloqueios','iptu','custas','receitas','restituicao','resumo'])assert.equal((editor.match(new RegExp("\\{id:'"+id+"',title:",'g'))||[]).length,1,'Um único módulo por origem de dados: '+id);
assert.equal((editor.match(/<RefundAllocation source=\{financialSummarySource\}/g)||[]).length,1);
assert.equal((editor.match(/<FinancialSummary source=\{financialSummarySource\}/g)||[]).length,1);
assert.equal((editor.match(/onClick=\{\(\)=>void handleSave\(\)\}/g)||[]).length,1);
assert.match(editor,/mode==='review' && \(/);
assert.match(editor,/mode==='admin'&&<div id=\{'admin-financial-sections-'\+task.id\}><AdminCancellationWorkspace/);
assert.match(editor,/isAdmin=\{commentEditorUser\?\.role==='Administrador'\}/);
assert.match(editor,/operationalPaymentStatus\(entry,now,task.category\)/);
assert.match(workspace,/const editable=isAdmin&&!locked/);
assert.match(workspace,/if\(!editable\)return/);
assert.match(workspace,/hidden=\{isCollapsed\}/);
assert.match(workspace,/localStorage.setItem/);
assert.match(workspace,/panelRefs.current\[target.id\]\?\.scrollIntoView/);
assert.match(css,/grid-auto-flow:row dense/);
console.log('ACC: quatro visualizações, módulos únicos, salvamento central, controle administrativo e navegação por origem.');

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(css,/\.ft-acc-save-header\s*\{position:static;top:auto;z-index:auto;/,'Cabeçalho acompanha a rolagem');
assert.doesNotMatch(css,/\.ft-acc-save-header\s*\{[^}]*position:sticky/);
assert.match(modal,/activeTab==='admin'&&canEditAdmin&&<div className="ft-acc-save-slot" ref=\{setAdminSaveToolbarTarget\}/);
assert.match(modal,/saveToolbarTarget=\{adminSaveToolbarTarget\}/);
assert.match(editor,/createPortal\(saveButton,saveToolbarTarget\)/);
assert.match(editor,/disabled=\{savingAdmin\}/);

assert.match(modal,/<div className="ft-acc-toolbar-row"[^>]*>\s*<div ref=\{fusionRef\} className="ft-fusion-bar">/);
assert.match(modal,/<\/section>\}\s*<\/div>\s*\{activeTab==='admin'&&canEditAdmin&&<div className="ft-acc-save-slot"/);
assert.doesNotMatch(modal,/className="ft-fusion-tools ft-fusion-aux"[^\n]*ft-acc-save-slot/);
assert.match(css,/\.ft-acc-toolbar-row\[data-has-save="true"\]\s*\{display:flex;/);

// O status real vem da etapa; não criar despacho fictício por padrão.
assert.doesNotMatch(editor,/Encaminhamento \/ Status do Despacho|setForwardingStatusText|PROCESSO ENCAMINHADO PARA CONFERENCIA E APROVACAO/);
assert.match(editor,/const data: AdministrativeCancellationData = \{\s*\.\.\.initial,/,'Preservar registros legados existentes sem edição');


// Acesso aos acordos judiciais, inclusive sem dados administrativos anteriores.
const adminTabStart=modal.indexOf("task.category === 'Distrato Unilateral' ||");
const adminTabEnd=modal.indexOf("label: 'Cancelamento administrativo'",adminTabStart);
assert.ok(adminTabStart>=0&&adminTabEnd>adminTabStart);
assert.match(modal.slice(adminTabStart,adminTabEnd),/task\.category === 'Acordo Jurídico' \|\|\s*task\.adminCancellationData/);
assert.match(editor,/const isJudicial=task.category==='Acordo Jurídico'/);
assert.match(editor,/Abrir Acordo Judicial/);
assert.match(editor,/onPaymentAllocationsChange=\{canEdit&&!isJudicial\?setPaymentAllocations:undefined\}/);
assert.match(editor,/\.\.\.\(!isJudicial\?\{paymentAllocations:scheduled,\.\.\.legacyProvisionedPayment\(scheduled\)\}:\{\}\)/);
assert.match(editor,/\.\.\.\(!isJudicial\?\{refundBaseAmount:/);
assert.match(modal,/const reconciledTask=!savedFromReview&&updatedTask.category!=='Acordo Jurídico'&&updatedTask.distratoData/);


// Responsive layout uses the width of the actual card, not the viewport.
assert.match(css,/container:acc-inspection \/ inline-size/);
assert.match(css,/@container acc-inspection \(min-width:316px\)/);
assert.match(css,/@container acc-inspection \(min-width:610px\)/);
assert.match(css,/\.ft-acc-construction \{grid-column:1\/-1/);
assert.match(css,/input\[type="date"\].*padding-inline:8px/);
assert.match(css,/\.ft-acc-blocks-grid \{grid-template-columns:repeat\(auto-fit/);
assert.match(editor,/className="ft-acc-inspection-grid grid gap-3"/);
assert.match(editor,/className="ft-acc-blocks-actions flex flex-wrap/);
assert.match(editor,/className="ft-acc-form-grid grid grid-cols-1 gap-3"/);

 // Os menus começam abertos; só os módulos permitidos podem ser recolhidos.
assert.match(workspace,/useState<AdminPanelId\[\]>\(\[\]\)/);
assert.match(workspace,/setPrefs\(readPrefs\(userId\)\);setLocked\(true\);setFocus\(null\);setCollapsed\(\[\]\)/);
assert.match(workspace,/const collapsibleIds=ids.filter\(id=>id!=='resumo'\)/);
assert.match(workspace,/const isCollapsed=canCollapse&&collapsed.includes\(id\)/);
assert.match(workspace,/setCollapsed\(\[\.\.\.collapsibleIds\]\)/);
assert.match(workspace,/\{canCollapse\?<button/);
assert.match(workspace,/className="ft-acc-menu-trigger" aria-expanded=\{!isCollapsed\} aria-controls=/);
assert.match(workspace,/hidden=\{isCollapsed\} id=\{menuId\+'-'\+id\}[^>]*>\{p.content\}/);
assert.match(workspace,/isCollapsed&&<div[^>]*>\{p.summary\}/);
assert.match(workspace,/setCollapsed\(old=>old.filter\(id=>id!==target.id\)\)/);
assert.match(workspace,/Expandir todos/);
assert.match(workspace,/Recolher todos/);
assert.doesNotMatch(workspace,/summaryOpen|commentOpen|sidebarOpen|Recolher painel lateral/);
assert.match(workspace,/<aside className="ft-acc-side space-y-3 min-w-0">/);
assert.match(workspace,/<h3 className="text-sm font-bold">Resumo financeiro<\/h3>/);
assert.match(workspace,/<h3 className="text-sm font-bold">Comentário oficial<\/h3>/);
assert.match(workspace,/<div id=\{menuId\+'-summary'\} className="min-w-0 mt-2">\{sidebar\}<\/div>/);
assert.match(workspace,/<div id=\{menuId\+'-comment'\} className="min-w-0 mt-2">\{comment\}<\/div>/);
assert.match(css,/\.ft-acc-body \{grid-template-columns:minmax\(0,1fr\) minmax\(310px,34%\)/);
assert.match(editor,/title:'Custas de IPTU & IPTU em Aberto Proporcional'/);
assert.match(css,/data-wide="true"\]\[data-collapsed="true"\]\{grid-column:span 1/);
