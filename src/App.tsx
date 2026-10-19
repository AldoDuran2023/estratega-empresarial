import { useEffect, useState } from 'react';
import { Composer } from './components/Composer';
import { ConfirmDeleteDialog, SettingsDialog, UrlDialog } from './components/Dialogs';
import { DropZone, Toasts } from './components/Overlays';
import { Sidebar } from './components/Sidebar';
import { Thread } from './components/Thread';
import { Topbar } from './components/Topbar';
import { setState, useStore } from './lib/store';

/** Resuelve el tema (claro/oscuro/auto) y lo aplica en <html>. */
function useTheme() {
  const pref = useStore((s) => s.theme);
  const [sysDark, setSysDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSysDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const dark = pref === 'dark' || (pref === 'system' && sysDark);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark]);
  return dark;
}

export default function App() {
  const dark = useTheme();
  const ready = useStore((s) => s.ready);
  const hidden = useStore((s) => s.sidebarHidden);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setState({ sidebarOpen: false }); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, []);
  if (!ready) return null;
  return (
    <>
      <div className={`app${hidden ? ' side-hidden' : ''}`}>
        <Sidebar />
        <main className="main">
          <Topbar dark={dark} />
          <Thread />
          <Composer />
        </main>
      </div>
      <UrlDialog />
      <SettingsDialog />
      <ConfirmDeleteDialog />
      <DropZone />
      <Toasts />
    </>
  );
}
