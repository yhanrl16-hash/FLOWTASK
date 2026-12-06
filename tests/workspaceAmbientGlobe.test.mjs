import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync('src/App.tsx','utf8');
const nav=readFileSync('src/components/NavigationPageHeader.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
const globe=readFileSync('src/components/holograms/HoloGlobe.tsx','utf8');
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const start=app.indexOf('<main className={`ft-unified-main');
const fg=app.indexOf('ft-app-foreground',start);
const end=app.indexOf('</main>',fg);
assert.ok(start>=0&&fg>start&&end>fg,'Conteúdo das páginas permanece na camada principal');
assert.ok(app.includes('ft-app-hologram-background pointer-events-none fixed'),
 'Globo central permanece atrás das janelas, sem cobrir o conteúdo');
assert.ok(app.includes('<HoloGlobe size={layoutColors.globeSize??620} rgb={'),'Globo grande do fundo global continua ativo');
assert.ok(nav.includes("view!=='dashboard'&&<WindowGlobe/>"),
 'Somente o cabeçalho da Dashboard esconde o globo pequeno');
assert.ok(nav.indexOf("view!=='dashboard'&&<WindowGlobe/>")>nav.indexOf('<header className='),
 'As demais páginas mantêm o globo no cabeçalho');
const detailHeader=detail.slice(detail.indexOf('<header className='),detail.indexOf('</header>'));
assert.doesNotMatch(detailHeader,/<WindowGlobe/,'Cabeçalho do processo não exibe globo');
assert.equal((detail.match(/<WindowGlobe\/>/g)||[]).length,2,'Globos dos demais diálogos internos continuam ativos');
assert.doesNotMatch(detail,/<HoloGlobe\b/,'Detalhe reutiliza o mesmo plano de fundo do App, sem segundo player');
assert.match(css,/\.ft-window-globe\s*\{[\s\S]*?position:\s*relative;/,'Globo acompanha o layout');
assert.match(css,/flex:\s*0 0 64px;/,'Área física reservada no cabeçalho');
assert.match(css,/pointer-events:\s*none !important;/,'Globo não captura cliques');
assert.match(css,/background:\s*radial-gradient/,'Globo não desaparece sobre cabeçalhos claros');
assert.ok(!css.includes('.ft-globe-shell > .ft-window-globe'),'Remover o antigo z-index de sobreposição');
assert.match(globe,/flowtask-globo-rede-neural-loop\.webm/,'Preservar o globo animado original');
assert.match(globe,/autoPlay[\s\S]*?loop[\s\S]*?muted[\s\S]*?playsInline/,'Rotação silenciosa preservada');
assert.match(globe,/useId\(\)/,'Instâncias de globo usam filtros SVG independentes');
console.log('Globo de ambiente: visível no cabeçalho, sem sobreposição de janelas e com SVG exclusivo OK.');

assert.ok(!app.includes('{!selectedTask&&<div className="ft-app-hologram-background'),'Globo permanece montado durante a visualização de processo');
