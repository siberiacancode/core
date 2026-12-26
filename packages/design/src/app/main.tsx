import { createRoot } from 'react-dom/client';

import { App } from './App';

import '@fontsource-variable/geist/index.css';
import '@fontsource-variable/geist-mono/index.css';
import './styles/globals.css';

createRoot(document.getElementById('root')!).render(<App />);
