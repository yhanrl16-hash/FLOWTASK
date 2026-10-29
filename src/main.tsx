import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

import {startFaviconAnimation} from './utils/faviconAnimation';
const stopFaviconAnimation = startFaviconAnimation();
if (import.meta.hot) import.meta.hot.dispose(stopFaviconAnimation);
