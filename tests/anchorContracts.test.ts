import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=(path:string)=>readFileSync(path,'utf8');
const navbar=source('src/components/Navbar.tsx');
const css=source('src/index.css');
const about=source('src/components/AboutAppView.tsx');
const agents=source('AGENTS.md');
const anchorDoc=source('docs/MODO_ANCORA.md');

// Âncora UI-NOTIF-CONTRAST: painel claro não pode herdar texto branco.
assert.match(navbar,/ft-notification-panel/,'O painel precisa de classe própria de contraste');
assert.match(navbar,/ft-notification-title/);
assert.match(navbar,/ft-notification-heading/);
assert.match(navbar,/ft-notification-message/);
assert.match(navbar,/ft-notification-read/);
assert.match(navbar,/ft-notification-link/);
assert.doesNotMatch(navbar,/bg-white opacity-80/,'Itens lidos não podem ficar esmaecidos');
assert.match(css,/\.ft-notification-panel\s*\{[\s\S]*?background:#ffffff !important;[\s\S]*?color:#111827 !important;/);
for(const [klass,color] of [
 ['ft-notification-heading','#111827'],
 ['ft-notification-message','#334155'],
 ['ft-notification-read','#475569'],
 ['ft-notification-link','#3730a3'],
] as const){
 assert.match(css,new RegExp('\\.ft-notification-panel \\.[a-z-]*'+klass+'.*','i').test('')?/$a/:new RegExp('\\.ft-notification-panel[\\s\\S]*?\\.'+klass+'[\\s\\S]*?color:'+color.replace('#','\\#')+' !important;'),'Cor legível para '+klass);
}
// Governança: usuário consegue consultar ambos os modos na aba Sobre.
assert.match(about,/Modo Castelo de Cartas/);
assert.match(about,/Modo Âncora/);
assert.match(about,/solicitar confirmação explícita/);
assert.match(about,/não constituem bloqueio automático/i);
assert.match(agents,/MODO ÂNCORA/);
assert.match(agents,/docs\/MODO_ANCORA\.md/);
assert.match(anchorDoc,/UI-NOTIF-CONTRAST/);
assert.match(anchorDoc,/confirmação explícita/);
assert.match(anchorDoc,/PROCESS-SLA-APPROVAL/);
console.log('Âncoras de notificações e informações institucionais: OK.');
