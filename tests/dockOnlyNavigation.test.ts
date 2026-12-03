import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {visibleParameterSections} from '../src/components/ConfigurationParametersView';
const app=readFileSync('src/App.tsx','utf8'),navbar=readFileSync('src/components/Navbar.tsx','utf8'),dock=readFileSync('src/components/Sidebar.tsx','utf8'),account=readFileSync('src/components/AccountSessionPanel.tsx','utf8'),studio=readFileSync('src/components/NavigationStudio.tsx','utf8'),css=readFileSync('src/index.css','utf8');
assert.doesNotMatch(navbar,/<header className="flowtask-topbar/);
assert.match(navbar,/className="ft-isolated-notifications"/);
assert.match(navbar,/notifications.length>0\|\|!!exportFile/);
assert.match(navbar,/searchOpen&&<div className="ft-dock-search-overlay"/);
assert.match(navbar,/onSearchOpenChange\(true\)/);
assert.match(dock,/className="ft-dock-center"[\s\S]*?canCreate&&onOpenNewTask/);
assert.match(dock,/ft-dock-search-trigger/);
assert.match(app,/<Sidebar canCreate=\{authorizeProcessAction\(currentUser,'create'\)\}/);
assert.match(app,/onOpenSearch=\{\(\)=>setGlobalSearchOpen\(true\)\}/);
assert.match(app,/visible=\{currentView==='advanced_settings'&&effectiveSettingsTab==='session'\}/);
assert.equal(visibleParameterSections(false).some(s=>s.id==='session'),true);
assert.match(account,/exitAccount\(\)/);
assert.match(account,/<OnlineUsersPanel/);
assert.match(account,/<UsernamePasswordModal/);
assert.doesNotMatch(studio,/\['topbar','Barra superior'\]/);
assert.match(css,/\.ft-isolated-notifications\{position:fixed;right:16px;top:12px/);
console.log('Navegação inferior: criação autorizada central, busca, sino isolado, conta, presença e ausência de barra superior.');

// Compact centered dock without enclosing card.
const dockStrip=css.match(/\.flowtask-app \.ft-operational-dock\{([^}]+)\}/)?.[1]||'';
assert.match(css,/grid-template-columns:minmax\(max-content,1fr\) auto minmax\(max-content,1fr\)/);
assert.match(dockStrip,/width:max-content/);
assert.match(dockStrip,/border:0;border-radius:0;background:transparent/);
assert.match(dockStrip,/box-shadow:none/);
assert.match(dockStrip,/overflow-x:auto/);
assert.match(css,/\.ft-operational-dock-slot\{[^}]*justify-content:center/);
assert.match(dock,/className="ft-dock-group ft-dock-left"[^\n]*\.slice\(0,4\)/);
assert.match(dock,/className="ft-dock-group ft-dock-right"[\s\S]*\.slice\(4\)[\s\S]*ft-dock-search-trigger/);
assert.match(dock,/data-dock-id=\{item.id\}/);
const ids=['dashboard','calendar','all_tasks','approvals','payments','archive','advanced_settings','search'];
const colors=ids.map(id=>css.match(new RegExp('data-dock-id="'+id+'"\\]\\{--ft-dock-tab-color:(#[0-9a-f]{6});\\}'))?.[1]);
assert.ok(colors.every(Boolean));
assert.equal(new Set(colors).size,ids.length);
assert.match(css,/\.ft-dock-item\[data-dock-id\] \.ft-dock-icon\{color:var\(--ft-dock-tab-color\)/);
assert.match(dockStrip,/max-width:100%/);
assert.doesNotMatch(css,/--ft-assistant-launcher-width/);
assert.doesNotMatch(app,/<ProcessAssistant\b|import .*ProcessAssistant/);
assert.match(app,/\?handleBulkApprovalDecision:undefined/);
assert.match(css,/\.ft-operational-dock \.ft-dock-item\{\s*border:1px solid/);
console.log('Dock centralizado: sem cápsula, cores individuais, criação central sem reserva do assistente.');


// Main and Dock must share one wallpaper, instead of revealing the solid
// root canvas at the bottom of the screen.
const sharedCanvas=css.match(/\.flowtask-app\[data-nav-sidebar="dock"\] \.ft-nav-shell \{([^}]+)\}/)?.[1]||'';
assert.match(sharedCanvas,/background-image:linear-gradient/);
assert.match(sharedCanvas,/var\(--ft-wallpaper,/);
assert.match(sharedCanvas,/background-size:cover,cover/);
assert.match(css,/\.ft-nav-shell > main\.ft-unified-main \{\s*background:transparent !important/);
assert.match(css,/\.ft-nav-shell > \.ft-operational-dock-slot,\s*\.flowtask-app\[data-nav-sidebar="dock"\] \.ft-operational-dock-slot > \.ft-operational-dock \{\s*background:transparent !important/);
console.log('Cenário contínuo: fundo único atrás do conteúdo e do Dock, sem faixa opaca.');


// The individual buttons retain their frames, but the surrounding navigation does not.
const tabFrame=css.match(/\.ft-dock-item\[data-dock-id\]\{([^}]+)\}/)?.[1]||'';
assert.match(tabFrame,/border:1px solid color-mix\(in srgb,var\(--ft-dock-tab-color\)/);
assert.match(tabFrame,/border-radius:10px/);
assert.match(css,/\.ft-dock-item\[data-dock-id\]:is\(:hover,:focus-visible,\[aria-current="page"\]\)\{border-color:var\(--ft-dock-tab-color\)/);
console.log('Contornos individuais preservados; o Dock continua sem moldura externa.');


// Floating Dock does not participate in page sizing. Its transparent outer
// wrapper must not intercept clicks outside the compact navigation.
const floatingSlot=css.match(/\.flowtask-app\[data-nav-sidebar="dock"\] \.ft-operational-dock-slot\{([^}]+)\}/)?.[1]||'';
assert.match(floatingSlot,/position:fixed/);
assert.match(floatingSlot,/pointer-events:none/);
assert.doesNotMatch(floatingSlot,/flex:0 0 auto|position:relative/);
assert.match(dockStrip,/pointer-events:auto/);
const pageRule=css.match(/\.flowtask-app\[data-nav-sidebar="dock"\] \.ft-nav-shell>main\.ft-unified-main\{([^}]+)\}/)?.[1]||'';
assert.match(pageRule,/flex:1 1 0%/);
assert.match(pageRule,/overflow-y:auto/);
assert.match(pageRule,/padding-bottom:calc\(88px/);
assert.match(pageRule,/scroll-padding-bottom:calc\(88px/);
assert.match(css,/\.ft-app-hologram-background\{left:0!important;bottom:0;\}/);
console.log('Página integral: Dock flutuante, espaço transparente clicável e últimos controles alcançáveis pela rolagem.');
