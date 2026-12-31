import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AppErrorBoundary} from './components/AppErrorBoundary';
import './index.css';
import './mobileDock.css';
import './components/ProcessNotesLayout.css';
import {startGlobalContrastGuard} from './utils/globalContrastGuard';

createRoot(document.getElementById('root')!).render(<AppErrorBoundary><App /></AppErrorBoundary>);

// Modo Corrente: corrige apenas contraste comprovadamente ilegível em controles visíveis.
const stopContrastGuard=startGlobalContrastGuard();
if(import.meta.hot)import.meta.hot.dispose(stopContrastGuard);

import {syncBrandFavicon} from './utils/faviconAnimation';
const stopBrandFavicon = syncBrandFavicon();
if (import.meta.hot) import.meta.hot.dispose(stopBrandFavicon);
