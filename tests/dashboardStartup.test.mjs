import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync('src/App.tsx','utf8');
// Estado exclusivamente em memória: uma montagem nova ignora rotas legadas no sessionStorage.
assert.match(app,/const \[currentView,\s*setCurrentView\]\s*=\s*useState<NavView>\('dashboard'\)/);
assert.match(app,/const \[dashboardTab,setDashboardTab\]=useState<[^>]+>\('overview'\)/);
assert.doesNotMatch(app,/useSessionDraftState[^\n]*'app-navigation','(?:currentView|dashboardTab)'/);
assert.match(app,/if\(view==='reports'\)\{setDashboardTab\('reports'\);setCurrentView\('dashboard'\);return;\}/);
assert.match(app,/if\(view==='dashboard'\)setDashboardTab\('overview'\)/);
assert.match(app,/setCurrentView\(view\)/,'A navegação continua disponível depois da entrada');
assert.match(app,/useSessionDraftState<boolean>\(currentUser.id,'dashboard-layout','showMoveControls',true\)/,'Preservar controles e preferências');
assert.match(app,/useSessionDraftState<CorrectionTab>/,'Preservar as demais subguias');
assert.match(app,/<AccessGate><App key="authenticated-workspace"\/><\/AccessGate>/,'Login permanece protegido');
console.log('Dashboard: abertura e recarga iniciam na visão geral, sem eliminar rascunhos ou atalhos.');
