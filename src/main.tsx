import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from './lib/i18n';
import { AuthProvider } from './lib/auth';
import { MarketProvider } from './lib/market';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode><LanguageProvider><AuthProvider><MarketProvider><App /></MarketProvider></AuthProvider></LanguageProvider></StrictMode>
);
