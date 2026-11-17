import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {WindowGlobe} from '../src/components/holograms/WindowGlobe';
import {HoloGlobe} from '../src/components/holograms/HoloGlobe';

const compact=renderToStaticMarkup(<WindowGlobe/>);
const prominent=renderToStaticMarkup(<WindowGlobe prominent/>);
assert.match(compact,/aria-hidden="true"/,'Globo decorativo não é anunciado aos leitores de tela');
assert.match(compact,/class="ft-window-globe /,'O globo usa espaço próprio no layout');
assert.match(compact,/<svg/,'Janelas comuns usam globo SVG');
assert.doesNotMatch(compact,/<video/,'Não carregar vídeo por janela');
assert.match(prominent,/ft-window-globe-prominent/,'Processo possui globo em destaque');
assert.match(prominent,/<video/,'Animação original é mantida na visualização');
assert.match(prominent,/flowtask-globo-rede-neural-loop\.webm/);
assert.match(prominent,/flowtask-globo-rede-neural-loop\.mp4/);
assert.match(prominent,/muted=""/);
assert.match(prominent,/loop=""/);

const multiple=renderToStaticMarkup(<><HoloGlobe svgOnly size={80}/><HoloGlobe svgOnly size={80}/></>);
const gradients=Array.from(multiple.matchAll(/<radialGradient id="([^"]+-globeAtmosphere)"/g),m=>m[1]);
assert.equal(gradients.length,2,'Dois globos renderizados em simultâneo');
assert.notEqual(gradients[0],gradients[1],'SVGs não podem compartilhar IDs de gradientes');
for(const gradient of gradients)assert.ok(multiple.includes('url(#'+gradient+')'),'Cada globo referencia seu gradiente');
assert.ok(readFileSync('src/components/holograms/HoloGlobe.tsx','utf8').includes('useId()'));

const windows=[
 ['src/components/ProcessDetailModal.tsx','ft-process-window-shell','<WindowGlobe prominent/>'],
 ['src/components/NewProcessModal.tsx','ft-new-process-modal ft-globe-shell','<WindowGlobe/>'],
 ['src/components/EditProcessModal.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/StageChangeModal.tsx','ft-stage-change-modal ft-globe-shell','<WindowGlobe/>'],
 ['src/components/TransferModal.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/StageManagerModal.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/GoogleSheetsModal.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/FlowtaskBrandSettings.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/ContextualSettingsDrawer.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/NavigationPageHeader.tsx','ft-page-location-header','<WindowGlobe/>'],
] as const;
for(const [path,shell,globe] of windows){
 const source=readFileSync(path,'utf8');
 assert.ok(source.includes("from './holograms/WindowGlobe'"),path+' reutiliza o mesmo globo');
 assert.ok(source.includes(shell),path+' preserva o contêiner existente');
 assert.ok(source.includes(globe),path+' apresenta o globo');
 // A decoração está DENTRO do cabeçalho, sem posicionamento absoluto que
 // atravesse formulários, cartões, abas ou tabelas.
 const first=source.indexOf(globe);
 assert.ok(first>source.indexOf(shell),path+' globo aparece no conteúdo');
}
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const fromHeader=detail.indexOf('<header className="shrink-0');
const processGlobe=detail.indexOf('<WindowGlobe prominent/>');
const tabbar=detail.indexOf('role="tablist" aria-label="Abas do processo"');
assert.ok(processGlobe>fromHeader&&processGlobe<tabbar,'Globo da visualização fica no cabeçalho antes das abas');
assert.equal((detail.match(/<WindowGlobe/g)||[]).length,3,'Visualização, exclusão e arquivamento incluem globos');
assert.ok(!detail.includes('        <WindowGlobe prominent/>\n        <CollaborativeProcessScope'),'Globo não flutua mais sobre as abas');
const app=readFileSync('src/App.tsx','utf8');
assert.ok(!app.includes('ft-app-hologram-background pointer-events-none fixed'),'Remover globo gigante atrás dos campos');
assert.ok(app.includes('<NavigationPageHeader'),'Cada página usa cabeçalho com globo visível');

const css=readFileSync('src/index.css','utf8');
const definitions=css.slice(css.indexOf('/* In every window the hologram'));
assert.match(definitions,/\.ft-window-globe\s*\{/);
assert.match(definitions,/position:\s*relative;/,'Globo participa do layout');
assert.match(definitions,/flex:\s*0 0 64px;/,'Globo tem espaço exclusivo');
assert.match(definitions,/pointer-events:\s*none !important;/,'Não bloqueia cliques');
assert.match(definitions,/background:\s*radial-gradient/,'Visibilidade em cabeçalhos claros e escuros');
assert.match(definitions,/@media\(max-width:640px\)/,'Tamanho adaptado à tela');
assert.doesNotMatch(definitions,/\.ft-globe-shell > \.ft-window-globe/,'Proibir o seletor de camada sobreposta');
assert.doesNotMatch(definitions,/\.ft-window-globe\s*\{[^}]*position:\s*(?:absolute|fixed)/,'Globo não flutua por cima de formulários');
console.log('Globo holográfico em todas as páginas e janelas: cabeçalho reservado, sem sobreposição, SVG com IDs isolados e animação original OK.');
