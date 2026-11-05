import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const navbar=readFileSync('src/components/Navbar.tsx','utf8');
const styles=readFileSync('src/index.css','utf8');
const start=navbar.indexOf('ft-quick-search-panel');
const finish=navbar.indexOf('filteredQuickTasks.length === 0',start);
assert.ok(start>=0&&finish>start,'A busca instantânea deve usar o painel próprio');
const header=navbar.slice(start,finish);
assert.ok(!header.includes('bg-white'),'A lista de pesquisa não pode voltar ao fundo branco');
assert.ok(!header.includes('bg-slate-50'),'O cabeçalho da busca não pode voltar ao fundo claro');
for(const name of ['panel','header','close','results','task','process-id','taskname','meta','assignee','empty']){
  assert.ok(navbar.includes('ft-quick-search-'+name),'Classe da busca ausente: '+name);
  assert.ok(styles.includes('.ft-quick-search-'+name),'Regra CSS de contraste ausente: '+name);
}
assert.match(styles,/\.flowtask-app header\.flowtask-topbar \.ft-quick-search-panel\s*\{\s*background:/);
assert.match(styles,/\.ft-quick-search-task:hover,/);
assert.match(styles,/\.ft-quick-search-task:focus-visible/);
assert.match(styles,/\.ft-quick-search-meta\s*\{\s*color:#c6d5eb !important/);
assert.match(navbar,/aria-label="Resultados da pesquisa instantânea"/);
assert.match(navbar,/setShowSearchDropdown\(false\)/);
console.log('Busca instantânea: painel escuro, contraste legível, estados de hover/foco e ações preservadas OK.');
