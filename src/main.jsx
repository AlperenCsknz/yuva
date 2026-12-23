import { createRoot } from 'react-dom/client';
import '@fontsource-variable/familjen-grotesk';
import '@fontsource-variable/hanken-grotesk';
import './stil.css';
import { App } from './App.jsx';
import { sesiHazirla } from './lib/ses.js';
import { guncellemeyiIzle } from './lib/uygulama.js';

sesiHazirla();
guncellemeyiIzle();
createRoot(document.getElementById('kok')).render(<App />);
