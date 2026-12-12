import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { migrateLegacyRoute } from './lib/router.js';
import './index.css';
import { applyAccent } from './lib/appearance.js';

try {
  applyAccent(localStorage.getItem('giapha.accent'));
  const size = localStorage.getItem('giapha.textSize');
  document.documentElement.style.fontSize = ({ large: '18px', largest: '20px' })[size] || '16px';
} catch {}

migrateLegacyRoute();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
