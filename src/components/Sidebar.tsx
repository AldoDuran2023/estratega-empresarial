import { useMemo, useState } from 'react';
import { HIDE_SETTINGS } from '../lib/constants';
import { newChat, openChat, setState, useStore } from '../lib/store';
import type { Chat } from '../lib/types';
import { Icon } from './Icon';
import { ThemeSwitch } from './ThemeToggle';

const DAY = 86400000;
const GROUPS = ['Hoy', 'Ayer', 'Últimos 7 días', 'Anteriores'] as const;

export function Sidebar() {
  const chats = useStore((s) => s.chats);
  const activeId = useStore((s) => s.activeId);
  const open = useStore((s) => s.sidebarOpen);
  const url = useStore((s) => s.settings.url);
  const [q, setQ] = useState('');

  const withMsgs = chats.filter((c) => c.messages.length);
  const grouped = useMemo(() => {
    const now = Date.now();
    const g: Record<(typeof GROUPS)[number], Chat[]> = { Hoy: [], Ayer: [], 'Últimos 7 días': [], Anteriores: [] };
    withMsgs
      .filter((c) => !q.trim() || c.title.toLowerCase().includes(q.trim().toLowerCase()))
      .sort((a, b) => b.updated - a.updated)
      .forEach((c) => { const d = now - c.updated; g[d < DAY ? 'Hoy' : d < 2 * DAY ? 'Ayer' : d < 7 * DAY ? 'Últimos 7 días' : 'Anteriores'].push(c); });
    return g;
  }, [withMsgs, q]);
  const any = GROUPS.some((k) => grouped[k].length);

  return (
    <>
      <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Historial">
        <div className="side-head">
          <div className="brand"><span className="logo" aria-hidden="true">E</span><span>Estratega</span></div>
          <button className="icon-btn only-mobile" onClick={() => setState({ sidebarOpen: false })} aria-label="Cerrar menú"><Icon name="close" /></button>
        </div>
        <button className="side-item primary" onClick={newChat}><Icon name="plus" />Nuevo análisis</button>
        {(withMsgs.length >= 6 || q) && (
          <label className="side-search"><Icon name="search" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar conversaciones" autoComplete="off" /></label>
        )}
        <nav className="side-list" aria-label="Conversaciones">
          {!any && <p className="empty-list">{q ? 'Sin resultados.' : 'Aún no hay conversaciones.'}</p>}
          {GROUPS.filter((k) => grouped[k].length).map((k) => (
            <div key={k}>
              <div className="label">{k}</div>
              {grouped[k].map((c) => (
                <div className={`chat-item${c.id === activeId ? ' active' : ''}`} key={c.id}>
                  <button className="open" onClick={() => openChat(c.id)} title={c.title}>{c.title}</button>
                  <button className="del" onClick={() => setState({ confirmDelete: c.id })} aria-label="Borrar conversación" title="Borrar"><Icon name="trash" /></button>
                </div>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <ThemeSwitch />
          {!HIDE_SETTINGS && <button className="side-item" onClick={() => setState({ sidebarOpen: false, settingsDialog: true })}><Icon name="sliders" />Conexión y ajustes</button>}
          <div className={`conn${url ? ' live' : ''}`}><span className="dot" /><span>{url ? 'Conectado a tu webhook' : 'Modo demo (sin webhook)'}</span></div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setState({ sidebarOpen: false })} />}
    </>
  );
}
