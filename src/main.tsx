import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { se } from './utils/sound';
import './index.css';

// iOS Safari はユーザー操作の中で AudioContext を解錠しないと音が出ない
window.addEventListener('pointerdown', () => se.unlock(), { passive: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
