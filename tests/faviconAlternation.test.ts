import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FAVICON_ALTERNATION_MS} from '../src/utils/faviconAnimation';

const sidebar=readFileSync('src/components/Sidebar.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
const loading=readFileSync('src/components/FlowtaskLoading.tsx','utf8');
const icon=readFileSync('public/favicon-cube.svg','utf8');
const favicon=readFileSync('src/utils/faviconAnimation.ts','utf8');

assert.equal(FAVICON_ALTERNATION_MS,6000);
assert.ok(!sidebar.includes('ft-sidebar-cube-corner'),'Cubo fixo não deve aparecer na lateral');
assert.ok(!sidebar.includes('<FlowtaskLoading />'),'Carregamento não deve estar preso à lateral');
assert.ok(!css.includes('.ft-sidebar-cube-corner'),'Não deixar estilo morto para o cubo');
assert.ok(loading.includes('<HoloGlobe size={224}'),'Usar o globo holográfico durante o carregamento e manter identidade da tela de login');
assert.ok(icon.includes('viewBox="0 0 64 64"'),'Ícone do cubo deve possuir viewport');
assert.ok(favicon.includes("prefers-reduced-motion: reduce"),'Respeitar movimento reduzido');
assert.ok(favicon.includes("visibilitychange"),'Pausar alternância em aba oculta');
assert.ok(favicon.includes("BRAND_IMAGE_CHANGED"),'Atualizar após troca do ícone personalizado');
assert.ok(favicon.includes("setInterval(toggle, FAVICON_ALTERNATION_MS)"));
console.log('Cubo fixo removido; favicon alterna entre logo e cubo com preferências respeitadas.');
