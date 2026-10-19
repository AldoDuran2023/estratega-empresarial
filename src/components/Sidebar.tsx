import { useMemo, useRef, useState } from 'react';
import { HIDE_SETTINGS } from '../lib/constants';
import { historyJson, importHistory, newChat, openChat, setState, toast, useStore } from '../lib/store';
import { download } from '../lib/utils';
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
  const importer = useRef<HTMLInputElement>(null);
  const saveHistory = () => {
    if (!withMsgs.length) return toast('Aún no hay conversaciones que guardar.', true);
    download(`historial-estratega-${new Date().toISOString().slice(0, 10)}.json`, historyJson(), 'application/json');
    toast('Historial guardado en un archivo .json.');
  };
  const loadHistory = async (f?: File) => {
    if (!f) return;
    try { const n = await importHistory(f); toast(n ? `Se restauraron ${n} conversaciones.` : 'No había conversaciones nuevas en el archivo.'); } catch (e) { toast((e as Error).message || 'No se pudo leer el archivo.', true); }
  };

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
          <button className="icon-btn" onClick={() => setState({ sidebarOpen: false, sidebarHidden: true })} aria-label="Ocultar barra lateral" title="Ocultar barra lateral"><Icon name="panel-close" /></button>
        </div>
        <button className="side-item primary" onClick={newChat}><Icon name="plus" />Analizar empresa nueva</button>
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
                  <button className="open" onClick={() => openChat(c.id)} title={c.title}><Icon name="building" /><span>{c.title}</span></button>
                  <button className="del" onClick={() => setState({ confirmDelete: c.id })} aria-label="Borrar conversación" title="Borrar"><Icon name="trash" /></button>
                </div>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <div className="hist-btns" role="group" aria-label="Historial en archivo">
            <button className="side-item" onClick={saveHistory} title="Guardar todas las conversaciones en un archivo .json"><Icon name="download" />Guardar historial</button>
            <button className="side-item" onClick={() => importer.current?.click()} title="Restaurar conversaciones desde un archivo .json"><Icon name="upload" />Cargar historial</button>
            <input ref={importer} type="file" accept=".json,application/json" hidden onChange={(e) => { loadHistory(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <ThemeSwitch />
          {!HIDE_SETTINGS && <button className="side-item" onClick={() => setState({ sidebarOpen: false, settingsDialog: true })}><Icon name="sliders" />Conexión y ajustes</button>}
          <div className={`conn${url ? ' live' : ''}`}><span className="dot" /><span>{url ? 'Conectado a tu webhook' : 'Modo demo (sin webhook)'}</span></div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setState({ sidebarOpen: false })} />}
    </>
  );
}
