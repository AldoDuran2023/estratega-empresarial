import { useMemo, useRef, useState } from 'react';
import { HIDE_SETTINGS } from '../lib/constants';
import { addFiles } from '../lib/flow';
import { historyJson, importHistory, newChat, openChat, setState, toast, useStore } from '../lib/store';
import { download } from '../lib/utils';
import type { Chat } from '../lib/types';
import { Icon } from './Icon';
import { ThemeSwitch } from './ThemeToggle';

const DAY = 86400000;
const GROUPS = ['Hoy', 'Ayer', 'Últimos 7 días', 'Anteriores'] as const;

/** Tiempo relativo corto para el historial. */
function rel(ms: number) {
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'ayer' : d < 7 ? `hace ${d} días` : new Date(ms).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

const Pentagon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 21 9.5 17.5 20h-11L3 9.5 12 3Z" /></svg>;

export function Sidebar() {
  const chats = useStore((s) => s.chats);
  const activeId = useStore((s) => s.activeId);
  const open = useStore((s) => s.sidebarOpen);
  const url = useStore((s) => s.settings.url);
  const collapsed = useStore((s) => s.sidebarHidden);
  const nFiles = useStore((s) => s.draft.files.length);
  const attach = useRef<HTMLInputElement>(null);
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
      <aside className={`sidebar${open ? ' open' : ''}${collapsed ? ' collapsed' : ''}`} aria-label="Historial">
        <div className="side-head">
          <div className="brand"><span className="logo" aria-hidden="true"><Pentagon /></span><span className="brand-t"><b>Estratega</b><small>Análisis estratégico</small></span></div>
          <button className="icon-btn side-collapse" onClick={() => setState({ sidebarOpen: false, sidebarHidden: !collapsed })} aria-label={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'} aria-expanded={!collapsed} title={`${collapsed ? 'Expandir' : 'Colapsar'} barra lateral (Ctrl B)`}><Icon name="panel-close" /></button>
        </div>
        <button className="side-item primary" onClick={newChat} aria-keyshortcuts="Control+K" title="Analizar empresa nueva (Ctrl+K)"><Icon name="plus" /><span className="grow">Analizar empresa nueva</span><kbd>Ctrl K</kbd></button>
        <button className="side-item" onClick={() => attach.current?.click()} title="Adjuntar documentos (PDF con texto, TXT, CSV, MD o JSON) para un análisis privado"><Icon name="paperclip" /><span className="grow">Adjuntar documentos</span>{nFiles > 0 && <em className="side-badge">{nFiles}</em>}</button>
        <input ref={attach} type="file" multiple hidden accept=".pdf,.txt,.md,.csv,.json" onChange={(e) => { if (e.target.files?.length) { addFiles(e.target.files); toast('Documentos adjuntos: se usarán al analizar la empresa.'); } e.target.value = ''; }} />
        {(withMsgs.length >= 1 || q) && (
          <label className="side-search"><Icon name="search" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar conversaciones" aria-label="Buscar conversaciones" autoComplete="off" />{q && <button type="button" className="side-clear" onClick={() => setQ('')} aria-label="Borrar búsqueda"><Icon name="close" /></button>}</label>
        )}
        <nav className="side-list" aria-label="Conversaciones" onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          const items = [...e.currentTarget.querySelectorAll<HTMLElement>('button.open')];
          const i = items.indexOf(document.activeElement as HTMLElement);
          if (i < 0) return;
          e.preventDefault();
          items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
        }}>
          {!any && <p className="empty-list">{q ? 'Sin resultados.' : 'Aún no hay conversaciones.'}</p>}
          {GROUPS.filter((k) => grouped[k].length).map((k) => (
            <div key={k}>
              <div className="label">{k}<em>{grouped[k].length}</em></div>
              {grouped[k].map((c, i) => (
                <div className={`chat-item${c.id === activeId ? ' active' : ''}`} key={c.id} style={{ ['--i' as string]: i }}>
                  <button className="open" onClick={() => openChat(c.id)} title={c.title} aria-current={c.id === activeId ? 'true' : undefined}><Icon name="building" /><span className="ci"><span className="ci-t">{c.title}</span><small className="ci-m">{rel(c.updated)}{c.flow.empresa?.ruc ? ` · RUC ${c.flow.empresa.ruc}` : ''}</small></span></button>
                  <button className="del" onClick={() => setState({ confirmDelete: c.id })} aria-label="Borrar conversación" title="Borrar"><Icon name="trash" /></button>
                </div>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <div className="hist-btns" role="group" aria-label="Historial en archivo">
            <button className="side-item" onClick={saveHistory} title="Guardar todas las conversaciones en un archivo .json"><Icon name="download" />Guardar</button>
            <button className="side-item" onClick={() => importer.current?.click()} title="Restaurar conversaciones desde un archivo .json"><Icon name="upload" />Cargar</button>
            <input ref={importer} type="file" accept=".json,application/json" hidden onChange={(e) => { loadHistory(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <ThemeSwitch />
          {!HIDE_SETTINGS && <button className="side-item" onClick={() => setState({ sidebarOpen: false, settingsDialog: true })}><Icon name="sliders" />Conexión y ajustes</button>}
          <div className={`conn${url ? ' live' : ''}`} role="status"><span className="dot" /><span>{url ? 'Conectado a tu webhook' : 'Modo demo (sin webhook)'}</span></div>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setState({ sidebarOpen: false })} />}
    </>
  );
}
