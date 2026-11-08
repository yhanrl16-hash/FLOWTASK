import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {startGlobalContrastGuard} from './utils/globalContrastGuard';

createRoot(document.getElementById('root')!).render(<App />);

// Modo Corrente: corrige apenas contraste comprovadamente ilegível em controles visíveis.
const stopContrastGuard=startGlobalContrastGuard();
if(import.meta.hot)import.meta.hot.dispose(stopContrastGuard);

import {startFaviconAnimation} from './utils/faviconAnimation';
const stopFaviconAnimation = startFaviconAnimation();
if (import.meta.hot) import.meta.hot.dispose(stopFaviconAnimation);
