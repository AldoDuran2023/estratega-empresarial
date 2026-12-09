import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './tailwind.css';
import './annex.css';
import './redesign.css';
import './glass.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

/* marca el contenedor mientras se desplaza (y ~0,9 s después) para mostrar su barra fina */
const scrollTimers = new WeakMap<Element, number>();
document.addEventListener('scroll', (e) => {
  const el = e.target instanceof Element ? e.target : null;
  if (!el) return;
  el.setAttribute('data-scrolling', '');
  window.clearTimeout(scrollTimers.get(el));
  scrollTimers.set(el, window.setTimeout(() => el.removeAttribute('data-scrolling'), 900));
}, { capture: true, passive: true });
