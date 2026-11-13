import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const newProcess=readFileSync('src/components/NewProcessModal.tsx','utf8');
const header=newProcess.slice(newProcess.indexOf('{/* Top Header */}'),newProcess.indexOf('<form noValidate'));
assert.ok(header.includes('Nome da Tarefa / Processo'),'Nome da tarefa deve estar no cabeçalho do cadastro');
assert.ok(header.includes("{taskName || 'Preencha os dados do cliente"),'Cabeçalho acompanha a identificação automática');
assert.equal(newProcess.split('Nome da Tarefa / Processo').length-1,1,'Nome não deve ser duplicado no formulário');
assert.ok(newProcess.includes('customFields:{Venda:saleNumber}'),'Venda registrada deve fazer parte do nome padrão');
assert.ok(newProcess.includes('taskName: taskName.trim()'),'Cadastro grava o mesmo nome exibido');
const neonCss=readFileSync('src/index.css','utf8');
const expectedNeonStages=['import','identity','category','client','distrato','retention','agreement','admin','workflow'];
for(const stage of expectedNeonStages){
 assert.ok(newProcess.includes(`data-neon-stage="${stage}"`),`Painel de ${stage} mantém a identificação visual`);
 assert.ok(neonCss.includes(`data-neon-stage="${stage}"`),`Painel de ${stage} possui borda neon própria`);
}
assert.ok(neonCss.includes('border-color:var(--ft-stage-neon) !important;'),'Borda deve prevalecer sobre tema Glassy');
assert.ok(neonCss.includes('prefers-reduced-motion:reduce'),'Efeito deve respeitar redução de movimento');
assert.ok(!newProcess.includes('style={{borderColor:') ,'Não espalhar estilos locais que afetem edição ou validação');
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const report=readFileSync('src/utils/processPdfExport.ts','utf8');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
const sidebar=readFileSync('src/components/Sidebar.tsx','utf8');
const login=readFileSync('src/components/AccessGate.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const mark=readFileSync('src/components/FlowtaskBrandMark.tsx','utf8');

assert.ok(detail.includes('Nome da tarefa: ${taskNameWithSale(task)') && detail.includes('>{taskNameWithSale(task)}</h1>'),
 'The task name must remain visible in the collapsed process panel');
assert.ok(report.includes("...(taskName ? [`Nome da tarefa: ${taskName}`] : [])"),
 'The task name must appear in the PDF heading only when informed');
assert.ok(report.includes("task.taskName?.trim() ? taskNameWithSale(task)"),
 'The task name must be trimmed before printing');
assert.ok(!report.includes("'Nome da tarefa:', task.taskName?.trim() || ''"),
 'Do not duplicate the task name in the identification table');
assert.ok(!report.includes("'Identificador (Processo):', task.processNumber"),
 'Do not print the process number twice in the report header and ID table');
assert.ok(list.includes('{taskNameWithSale(task)}'), 'Nome da tarefa na lista inclui Venda cadastrada');
assert.ok(detail.includes('taskNameWithSale(task)'), 'Detalhe usa a identificação com Venda');
assert.ok(report.includes('taskNameWithSale(task)'), 'Relatório PDF mostra Venda junto à tarefa');
assert.ok(sidebar.includes('FlowtaskBrandMark') && login.includes('FlowtaskBrandMark'),
 'Login and authenticated sidebar must share the brand mark');
assert.ok(mark.includes('flowtask-brand-animated'), 'Custom and default marks share animations');
assert.ok(app.includes('onEditBrandImage={()=>setShowBrandSettings(true)}'),
 'Clicking the sidebar icon must open the local file picker');
console.log('Nome da tarefa no cabeçalho do PDF/painel, identificação sem duplicação e ícone editável/animado OK.');
