import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=(path)=>readFileSync('src/'+path,'utf8');
const app=src('App.tsx'),css=src('index.css');
const sidebar=src('components/Sidebar.tsx');
const simulation=src('components/SimulationView.tsx');
const preferences=src('components/SystemPreferencesView.tsx');
const details=src('components/ProcessDetailModal.tsx');
const edit=src('components/EditProcessModal.tsx');
const admin=src('components/CancelamentoAdminTab.tsx');
const listing=src('components/ProcessListView.tsx');
const comments=src('components/CommentGeneratorView.tsx');
const newProcess=src('components/NewProcessModal.tsx');
const dashboard=src('components/DashboardView.tsx');

const shouldContain=(source,expressions,context)=>{
 for(const pattern of expressions)assert.match(source,pattern,context+': '+pattern);
};

shouldContain(sidebar,[/ft-navigation-tab/,/aria-current=\{isActive \? 'page' : undefined\}/], 'Menu principal');
shouldContain(app,[
 /aria-current=\{selected\?'page':undefined\}/,
 /aria-current=\{settingsTab === tab \? 'page' : undefined\}/,
 /ft-navigation-tab rounded-lg px-5 py-2\.5/,
 /ft-navigation-tab rounded-lg px-4 py-2/,
], 'Calendário/Notas e Central de Configurações');
shouldContain(simulation,[
 /role="tablist"/,
 /role="tab" aria-selected=\{tab===item\.id\}/,
 /className=\{'ft-navigation-tab /,
], 'Simulação e suas subabas');
shouldContain(preferences,[
 /role="tab" aria-selected=\{selected===g\.name\}/,
 /ft-preference-tab ft-navigation-tab/,
], 'Preferências administrativas');

for(const [name,source] of [['Detalhes',details],['Editar processo',edit]]){
 shouldContain(source,[
  /role="tablist" aria-label=/,
  /role="tab"/,
  /aria-selected=\{isActive\}/,
  /ft-navigation-tab (?:flex items-center|inline-flex)/,
 ],name);
}
shouldContain(admin,[/role="tablist" aria-label="Seções do cancelamento administrativo"/], 'Cancelamento ADM');
for(const value of ['vistoria_cartorio','iptu_calculos','comentario','todos']){
 assert.ok(admin.includes("aria-selected={activeSubTab === '"+value+"'}"), 'Subaba '+value+' precisa marcar seleção');
}
assert.equal((admin.match(/aria-selected=\{activeSubTab ===/g)||[]).length,4);
assert.ok((admin.match(/ft-navigation-tab flex items-center/g)||[]).length>=4);
assert.doesNotMatch(admin,/aria-selected=\{activeSubTab === 'conferencia'\}/,
 'A conferência não pode permanecer como subaba duplicada de Cancelamento ADM');
shouldContain(details,[
 /id: 'revisao',\s*label: 'Revisão',\s*icon: ShieldCheck/,
 /activeTab === 'revisao'/,
 /mode="review"/,
], 'Roteiro movido para a aba Revisão dos detalhes');
shouldContain(admin,[
 /mode==='review' && \(/,
 /onUpdateAdminCancellation\(\{\.\.\.\(task\.adminCancellationData \|\| initial\),conferenceData\},undefined,true\)/,
 /mode==='admin'&&<FinancialSummary/,
], 'Revisão salva apenas conferenceData, mantendo finanças na aba original');
shouldContain(listing,[
 /role="group" aria-label="Modo de visualização dos processos"/,
 /aria-pressed=\{viewMode === 'table'\}/,
 /aria-pressed=\{viewMode === 'kanban'\}/,
], 'Tabela/Kanban');
assert.ok((listing.match(/ft-navigation-tab flex items-center/g)||[]).length>=2);
shouldContain(comments,[
 /value=\{model\}/,
 /onChange=\{event=>\{setModel\(event\.target\.value\)/,
 /financialCommentValues\(selected\)/,
], 'Seleção de modelo e fonte única de dados do Gerador de Comentários');
assert.doesNotMatch(comments,/calculationMode=|setCalculationMode\(/,
 'Gerador não deve ter segunda simulação de parcelas paralela ao processo');
assert.match(newProcess,/aria-pressed=\{isSelected\}/,'Seleção de categoria permanece preservada');
assert.match(dashboard,/aria-pressed=\{period===p\}/,'Seleção de período permanece preservada');

shouldContain(css,[
 /Identidade visual consistente: abas principais, subabas e seletores de modo/,
 /button\.ft-navigation-tab:is\(/,
 /\[aria-selected="true"\]/,
 /\[aria-pressed="true"\]/,
 /\[aria-current="page"\]/,
 /background:var\(--ft-primary,#2563eb\) !important/,
 /border-bottom-width:3px !important/,
 /ft-navigation-tab:focus-visible/,
 /ft-navigation-tab:disabled/,
 /\[role="tablist"\] button\[role="tab"\]\[aria-selected="true"\]/,
 /prefers-reduced-motion:reduce/,
], 'Destaque global em modo escuro');
assert.ok(css.indexOf('Identidade visual consistente: abas principais')>css.indexOf('ft-preference-tab[aria-selected="true"]'),'Estilo global deve vir depois das regras existentes para evitar conflitos');
console.log('Destaque de abas: sidebar, configurações, calendário, simulação, detalhes/edição, subabas ADM, preferências, Tabela/Kanban e seletores; CSS ativo, foco e tema: OK.');
