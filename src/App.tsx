import { useEffect, useState } from 'react';
import { Companion } from './components/Companion';
import { Composer } from './components/Composer';
import { ConfirmDeleteDialog, SettingsDialog, UrlDialog } from './components/Dialogs';
import { DropZone, Toasts } from './components/Overlays';
import { Sidebar } from './components/Sidebar';
import { Thread } from './components/Thread';
import { Topbar } from './components/Topbar';
import { Workspace } from './components/Workspace';
import { activeChat, newChat, requestFocus, setState, useStore } from './lib/store';
import { isAnalysis } from './lib/workspace';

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
  const analysis = useStore((s) => isAnalysis(activeChat(s)));
  const chatPane = useStore((s) => s.chatPane);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setState({ sidebarOpen: false, chatPane: false }); return; }
      const mod = e.ctrlKey || e.metaKey;
      const typing = e.target instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable);
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); newChat(); requestFocus(); }
      else if (mod && e.key.toLowerCase() === 'b') { e.preventDefault(); setState((st) => ({ sidebarHidden: !st.sidebarHidden, sidebarOpen: false })); }
      else if (e.key === '/' && !mod && !typing) { e.preventDefault(); requestFocus(); }
    };
    document.addEventListener('keydown', keys);
    return () => document.removeEventListener('keydown', keys);
  }, []);
  if (!ready) return null;
  return (
    <>
      <a className="skip-link" href="#main">Saltar al contenido</a>
      <div className={`app${hidden ? ' side-hidden' : ''}${analysis ? ' analysis' : ''}${analysis && chatPane ? ' show-chat' : ''}`}>
        <Sidebar />
        {analysis && <Workspace />}
        {analysis && chatPane && <div className="chat-scrim" onClick={() => setState({ chatPane: false })} />}
        <main className="main" id="main" tabIndex={-1}>
          <Topbar dark={dark} />
          <Thread />
          <Composer />
        </main>
      </div>
      <UrlDialog />
      <SettingsDialog />
      <ConfirmDeleteDialog />
      <Companion />
      <DropZone />
      <Toasts />
    </>
  );
}
