import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {WindowGlobe} from '../src/components/holograms/WindowGlobe';
import {HoloGlobe} from '../src/components/holograms/HoloGlobe';

const compact=renderToStaticMarkup(<WindowGlobe/>);
const prominent=renderToStaticMarkup(<WindowGlobe prominent/>);
const svg=renderToStaticMarkup(<HoloGlobe svgOnly size={180}/>);
assert.match(compact,/aria-hidden="true"/,'Globo decorativo permanece invisível ao leitor de tela');
assert.match(compact,/ft-window-globe pointer-events-none select-none/,'Não captura cliques ou seleção');
assert.match(compact,/<svg/,'Janelas pequenas usam globo SVG');
assert.doesNotMatch(compact,/<video/,'Janelas pequenas não iniciam vídeo paralelo');
assert.doesNotMatch(svg,/<video/,'Modo SVG puro mantém efeito sem vídeo');
assert.match(prominent,/ft-window-globe-prominent/,'Processo usa globo principal');
assert.match(prominent,/<video/,'Globo principal preserva a animação existente no processo');
assert.match(prominent,/flowtask-globo-rede-neural-loop\.webm/);
assert.match(prominent,/flowtask-globo-rede-neural-loop\.mp4/);
assert.match(prominent,/muted=""/);
assert.match(prominent,/loop=""/);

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
] as const;
for(const [path,shell,globe] of windows){
 const content=readFileSync(path,'utf8');
 assert.ok(content.includes("from './holograms/WindowGlobe'"),path+' reutiliza o mesmo globo');
 assert.ok(content.includes(shell),path+' permite fundo holográfico com isolamento');
 assert.ok(content.includes(globe),path+' exibe globo no interior da janela');
 assert.ok(content.indexOf(globe)>content.indexOf(shell),path+' coloca globo no shell sem alterar os controles');
}
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.ok(detail.indexOf('<WindowGlobe prominent/>')<detail.indexOf('<CollaborativeProcessScope'),'Globo aparece em todas as abas de visualização de processo');
assert.equal((detail.match(/<WindowGlobe/g)||[]).length,3,'Processo, exclusão e arquivamento têm globos próprios');
const app=readFileSync('src/App.tsx','utf8');
assert.ok(app.includes('ft-app-hologram-background'),'Fundo holográfico global das páginas permanece ativo');
assert.ok(app.includes('<HoloGlobe size={620}/>'),'Não retirar globo original das páginas');
const css=readFileSync('src/index.css','utf8');
assert.match(css,/\.ft-globe-shell\s*\{/);
assert.match(css,/\.ft-globe-shell > \.ft-window-globe\s*\{/);
assert.match(css,/pointer-events: none !important/,'Globo não bloqueia qualquer controle');
assert.match(css,/\.flowtask-app \.flowtask-process > \.ft-process-window-shell > \.ft-window-globe-prominent/,'Destaque específico da janela de processo');
assert.match(css,/\.ft-globe-shell > :not\(\.ft-window-globe\)/,'Conteúdo real mantém camada separada');
assert.match(css,/mask-image: radial-gradient/,'Bordas do vídeo se dissolvem sem quadrado opaco');
assert.match(css,/@media\(max-width:640px\)/,'Globo adaptado a janelas pequenas');
console.log('Globo holográfico: páginas, processo, diálogos, animações e interações preservados: OK.');
