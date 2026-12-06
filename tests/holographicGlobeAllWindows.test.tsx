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
assert.match(prominent,/<canvas/,'Globo detalhado é renderizado primeiro');
assert.doesNotMatch(prominent,/<video/,'Não decodificar vídeo junto com Canvas');
const fallback=readFileSync('src/components/holograms/HoloGlobe.tsx','utf8');
assert.match(fallback,/modelUnavailable && !videoUnavailable && <video/);
assert.match(fallback,/flowtask-globo-rede-neural-loop\.webm/);
assert.match(fallback,/flowtask-globo-rede-neural-loop\.mp4/);
assert.match(fallback,/autoPlay[\s\S]*?loop[\s\S]*?muted[\s\S]*?playsInline/);

const multiple=renderToStaticMarkup(<><HoloGlobe svgOnly size={80}/><HoloGlobe svgOnly size={80}/></>);
const gradients=Array.from(multiple.matchAll(/<radialGradient id="([^"]+-globeAtmosphere)"/g),m=>m[1]);
assert.equal(gradients.length,2,'Dois globos renderizados em simultâneo');
assert.notEqual(gradients[0],gradients[1],'SVGs não podem compartilhar IDs de gradientes');
for(const gradient of gradients)assert.ok(multiple.includes('url(#'+gradient+')'),'Cada globo referencia seu gradiente');
assert.ok(readFileSync('src/components/holograms/HoloGlobe.tsx','utf8').includes('useId()'));

const windows=[
 ['src/components/NewProcessModal.tsx','ft-new-process-modal ft-globe-shell','<WindowGlobe/>'],
 ['src/components/EditProcessModal.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/StageChangeModal.tsx','ft-stage-change-modal ft-globe-shell','<WindowGlobe/>'],
 ['src/components/TransferModal.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/StageManagerModal.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/GoogleSheetsModal.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/FlowtaskBrandSettings.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/ContextualSettingsDrawer.tsx','ft-globe-shell','<WindowGlobe/>'],
 ['src/components/NavigationPageHeader.tsx','ft-page-location-header',"view!=='dashboard'&&<WindowGlobe/>"],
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
const tabbar=detail.indexOf('role="tablist" aria-label="Abas do processo"');
const header=detail.slice(fromHeader,tabbar);
assert.doesNotMatch(header,/<WindowGlobe/,'Globo removido exclusivamente do cabeçalho do processo');
assert.equal((detail.match(/<WindowGlobe/g)||[]).length,2,'Globos de exclusão e arquivamento preservados');
assert.ok(!detail.includes('<WindowGlobe prominent/>'),'Não exibir globo em destaque nesta visualização');
assert.match(detail,/ft-process-ambient-globe pointer-events-none absolute inset-0/,'Visualização tem o globo grande na mesma posição do Workspace');
assert.ok(detail.indexOf('ft-process-ambient-globe')<detail.indexOf('ft-process-window-shell'),'Globo central do processo fica atrás de todos os painéis');
assert.ok(detail.includes('<HoloGlobe size={620}/>'),'Globo do processo conserva o mesmo tamanho do Workspace');
const app=readFileSync('src/App.tsx','utf8');
assert.ok(app.includes('ft-app-hologram-background pointer-events-none fixed'),'Restaurar globo central grande atrás das janelas, sem interceptar campos');
assert.ok(app.includes('<HoloGlobe size={layoutColors.globeSize??620}/>'),'A posição original utiliza o globo animado de 620px');
assert.ok(app.indexOf('ft-app-hologram-background')<app.indexOf('ft-app-foreground'),'Plano de fundo precede todas as janelas');
assert.ok(app.includes('<NavigationPageHeader'),'Cabeçalho global é mantido, sem globo pequeno na Dashboard');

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

const occlusion=css.slice(css.indexOf('/* Ambient globe stays in its original central screen position'));
assert.ok(occlusion.length>0,'Regras de ocultação sobre janelas devem existir');
assert.match(occlusion,/\.ft-process-ambient-globe[\s\S]*?z-index:\s*0;/,'A animação é camada de fundo');
assert.match(occlusion,/\.ft-process-window-shell\s*\{[\s\S]*?z-index:\s*1;/,'O processo permanece à frente do globo');
assert.match(occlusion,/\.ft-app-foreground\s*\{[\s\S]*?z-index:\s*1;/,'O Workspace permanece à frente do globo');
assert.match(occlusion,/rgba\(15,23,42,\.97\)/,'Painéis do processo não exibem globo sobre seus textos');
assert.match(occlusion,/\.ft-dashboard-color-card\[data-customized="true"\]\s*\{[\s\S]*?background:\s*var\(--ft-dashboard-card-bg\) !important;/,
 'Preservar as cores personalizadas da Dashboard sem transparência do globo');
assert.match(occlusion,/\.ft-process-tabs\s*\{[\s\S]*?rgba\(10,18,35,\.98\)/,'Abas protegidas contra a animação');
assert.match(occlusion,/pointer-events:\s*none !important;/,'A animação não captura cliques');
console.log('Globo holográfico central restaurado em todas as telas, janelas opacas, eventos protegidos e SVG isolado: OK.');
