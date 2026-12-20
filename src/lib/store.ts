import { useSyncExternalStore } from 'react';
import { DEFAULT_SETTINGS, DEFAULT_URL } from './constants';
import { dbAll, dbDelete, dbGet, dbPut, requestPersistence } from './db';
import type { Chat, Estructura, Message, NewMessage, Settings, Stage, ThemePref, Work } from './types';
import { storage, uid } from './utils';
import { isAnalysis } from './workspace';

export interface Draft { text: string; files: File[]; urls: { main: string; extra: string[] } | null }
export interface Toast { id: string; msg: string; err: boolean }
export interface Progress { stages: Stage[]; t0: number; /** Solo el título: el detalle se ve en el panel de análisis. */ compact?: boolean }

export interface AppState {
  /** false mientras se carga el historial guardado. */
  ready: boolean;
  chats: Chat[];
  activeId: string | null;
  settings: Settings;
  theme: ThemePref;
  draft: Draft;
  sending: boolean;
  progress: Progress | null;
  /** Investigación o análisis en curso, para el panel central. */
  work: Work | null;
  /** id del informe que debe mostrarse con la aparición progresiva de pestañas. */
  reveal: string | null;
  /** En móvil, con el análisis activo: true muestra el chat en lugar del panel. */
  chatPane: boolean;
  /** Llegaron mensajes al chat mientras estaba oculto. */
  chatUnread: boolean;
  sidebarOpen: boolean;
  /** Barra lateral oculta en pantallas anchas (en móvil se usa sidebarOpen). */
  sidebarHidden: boolean;
  urlDialog: boolean;
  settingsDialog: boolean;
  /** id del chat pendiente de confirmar su eliminación. */
  confirmDelete: string | null;
  toasts: Toast[];
  /** Cambia cuando se pide enfocar el campo de texto. */
  focusTick: number;
}

const HISTORY_APP = 'estratega-empresarial';
const K_CHATS = 'estratega.chats.v2';
const K_SEEDED = 'estratega.seeded.v1';
const K_SETTINGS = 'estratega.settings.v2';
const K_THEME = 'estratega.theme';
const K_ACTIVE = 'estratega.active';
const K_SIDE = 'estratega.sidebarHidden';
const emptyDraft = (): Draft => ({ text: '', files: [], urls: null });

function initial(): AppState {
  const settings = { ...DEFAULT_SETTINGS, ...storage.get<Partial<Settings>>(K_SETTINGS, {}) };
  /* Migración desde instancias de n8n de pruebas: se vuelve a la URL de producción configurada. */
  if (/\/webhook-test\/|\/\/pruebaz\.app\.n8n\.cloud\//.test(settings.url)) settings.url = DEFAULT_URL;
  /* El análisis puede tardar hasta 17 min: un tiempo máximo guardado más corto lo cortaría antes de entregar. */
  if (settings.timeout < DEFAULT_SETTINGS.timeout) settings.timeout = DEFAULT_SETTINGS.timeout;
  return {
    ready: false, chats: [], activeId: null, settings, theme: storage.get<ThemePref>(K_THEME, 'system'),
    draft: emptyDraft(), sending: false, progress: null, work: null, reveal: null, chatPane: false, chatUnread: false, sidebarOpen: false, sidebarHidden: storage.get<boolean>(K_SIDE, false), urlDialog: false, settingsDialog: false, confirmDelete: null, toasts: [], focusTick: 0,
  };
}

let state = initial();
const listeners = new Set<() => void>();

/* ---------------------------------------------------------------- historial persistente */
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('estratega-chats') : null;
const pending = new Map<string, ReturnType<typeof setTimeout>>();
let dbFailed = false;

/** Si IndexedDB no está disponible, el historial se guarda en localStorage como respaldo. */
function saveFallback() { storage.set(K_CHATS, state.chats.filter((c) => c.messages.length)); }

function flushChat(id: string) {
  pending.delete(id);
  const c = state.chats.find((x) => x.id === id);
  if (!c || !c.messages.length) return;
  if (dbFailed) return saveFallback();
  dbPut(c).then(() => channel?.postMessage({ id })).catch(() => { dbFailed = true; saveFallback(); });
}
function persistChats(prev: Chat[], next: Chat[]) {
  const before = new Map(prev.map((c) => [c.id, c]));
  for (const c of next) {
    if (before.get(c.id) === c || !c.messages.length) continue;
    clearTimeout(pending.get(c.id));
    pending.set(c.id, setTimeout(() => flushChat(c.id), 200));
  }
  const ids = new Set(next.map((c) => c.id));
  for (const c of prev) {
    if (ids.has(c.id)) continue;
    clearTimeout(pending.get(c.id)); pending.delete(c.id);
    if (dbFailed) saveFallback(); else dbDelete(c.id).then(() => channel?.postMessage({ id: c.id, deleted: true })).catch(() => { dbFailed = true; saveFallback(); });
  }
}
/* Al cerrar o cambiar de pestaña se guardan de inmediato los cambios pendientes. */
const flushAll = () => [...pending.keys()].forEach(flushChat);
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushAll);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAll(); });
}

/* Cambios hechos en otra pestaña: se recargan ese chat desde la base de datos, sin volver a guardarlo. */
channel?.addEventListener('message', async (e: MessageEvent<{ id: string; deleted?: boolean }>) => {
  const { id, deleted } = e.data;
  if (!state.ready) return;
  if (deleted) { setState((s) => ({ chats: s.chats.filter((c) => c.id !== id), activeId: s.activeId === id ? null : s.activeId }), { persist: false }); return; }
  const c = await dbGet(id).catch(() => undefined);
  if (!c) return;
  setState((s) => ({ chats: s.chats.some((x) => x.id === id) ? s.chats.map((x) => (x.id === id ? c : x)) : [c, ...s.chats] }), { persist: false });
});

/** Historial incluido en la app: se carga una sola vez, cuando el dispositivo aún no tiene conversaciones. */
async function seedDefaultHistory(): Promise<Chat[]> {
  if (storage.get<boolean>(K_SEEDED, false)) return [];
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}historial-estratega.json`);
    if (!res.ok) return [];
    const data = await res.json() as { app?: string; chats?: Chat[] };
    if (data.app !== HISTORY_APP || !Array.isArray(data.chats)) return [];
    const chats = data.chats.filter((c) => c?.id && Array.isArray(c.messages) && c.messages.length).map((c) => ({ ...c, flow: c.flow ?? {} }));
    if (!chats.length) return [];
    for (const c of chats) {
      if (dbFailed) break;
      await dbPut(c).catch(() => { dbFailed = true; });
    }
    if (dbFailed) storage.set(K_CHATS, chats);
    storage.set(K_SEEDED, true);
    return chats;
  } catch { return []; }
}

async function hydrate() {
  let chats: Chat[] = [];
  try {
    chats = await dbAll();
    /* Migración única desde el historial anterior en localStorage. */
    const old = storage.get<Chat[]>(K_CHATS, []);
    const known = new Set(chats.map((c) => c.id));
    for (const c of old.filter((x) => x.messages?.length && !known.has(x.id))) { await dbPut(c); chats.push(c); }
    if (old.length) { try { localStorage.removeItem(K_CHATS); } catch { /* sin almacenamiento */ } }
  } catch {
    dbFailed = true;
    chats = storage.get<Chat[]>(K_CHATS, []);
  }
  /* Dispositivo nuevo (sin historial): se carga el historial por defecto incluido en la app. */
  let seeded = false;
  if (!chats.length) {
    const s = await seedDefaultHistory();
    if (s.length) { chats = s; seeded = true; }
  }
  chats = chats.filter((c) => c.messages?.length).map((c) => ({ ...c, flow: c.flow ?? {} })).sort((a, b) => b.updated - a.updated);
  /* Primera apertura (sesión del navegador nueva): chat limpio. Al recargar se recupera la conversación activa. */
  let reload = false;
  try { reload = sessionStorage.getItem('estratega.session') === '1'; sessionStorage.setItem('estratega.session', '1'); } catch { /* sin almacenamiento */ }
  const last = reload ? storage.get<string | null>(K_ACTIVE, null) : null;
  const activeId = chats.some((c) => c.id === last) ? last : seeded ? chats[0]?.id ?? null : null;
  setState({ chats, activeId, ready: true }, { persist: false });
  requestPersistence();
}
hydrate();

export const getState = () => state;
export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>), opts: { persist?: boolean } = {}) {
  const prev = state;
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  if (state.ready && opts.persist !== false && state.chats !== prev.chats) persistChats(prev.chats, state.chats);
  if (state.settings !== prev.settings) storage.set(K_SETTINGS, state.settings);
  if (state.theme !== prev.theme) storage.set(K_THEME, state.theme);
  if (state.activeId !== prev.activeId && state.ready) storage.set(K_ACTIVE, state.activeId);
  if (state.sidebarHidden !== prev.sidebarHidden) storage.set(K_SIDE, state.sidebarHidden);
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state), () => sel(state));
}

/* ---------------------------------------------------------------- acciones sobre chats */
export const activeChat = (s: AppState = state) => s.chats.find((c) => c.id === s.activeId);
const mapChat = (id: string, fn: (c: Chat) => Chat) => setState((s) => ({ chats: s.chats.map((c) => (c.id === id ? fn(c) : c)) }));

export function resetDraft() { setState({ draft: emptyDraft() }); }
export function setDraft(p: Partial<Draft>) { setState((s) => ({ draft: { ...s.draft, ...p } })); }
export function requestFocus() { setState((s) => ({ focusTick: s.focusTick + 1 })); }

export function newChat() {
  const cur = activeChat();
  if (cur && !cur.messages.length) { resetDraft(); setState({ sidebarOpen: false }); requestFocus(); return; }
  const c: Chat = { id: uid(), sessionId: uid(), title: 'Nuevo análisis', created: Date.now(), updated: Date.now(), messages: [], flow: {} };
  setState((s) => ({ chats: [c, ...s.chats], activeId: c.id, draft: emptyDraft(), sidebarOpen: false }));
  requestFocus();
}
export function ensureChat(): Chat {
  let c = activeChat();
  if (!c) { newChat(); c = activeChat()!; }
  return c;
}
export function openChat(id: string) { setState({ activeId: id, sidebarOpen: false, chatPane: false, chatUnread: false }); }
export function deleteChat(id: string) {
  setState((s) => {
    const chats = s.chats.filter((c) => c.id !== id);
    return { chats, activeId: s.activeId === id ? chats[0]?.id ?? null : s.activeId };
  });
}

export function addMsg(chatId: string, m: NewMessage): Message {
  const msg = { ...m, id: uid(), ts: Date.now() } as Message;
  mapChat(chatId, (c) => ({
    ...c, updated: Date.now(), messages: [...c.messages, msg],
    title: c.title === 'Nuevo análisis' && msg.role === 'user' ? msg.text.replace(/\s+/g, ' ').slice(0, 48) || c.title : c.title,
  }));
  if (!state.chatPane && state.activeId === chatId && isAnalysis(getChat(chatId))) setState({ chatUnread: true });
  return msg;
}
export function patchMsg(chatId: string, msgId: string, patch: Record<string, unknown>) {
  mapChat(chatId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === msgId ? ({ ...m, ...patch } as Message) : m)) }));
}
export function patchMsgData(chatId: string, msgId: string, patch: Record<string, unknown>) {
  mapChat(chatId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === msgId && 'data' in m ? ({ ...m, data: { ...m.data, ...patch } } as Message) : m)) }));
}
export function patchChat(chatId: string, patch: Partial<Chat>) { mapChat(chatId, (c) => ({ ...c, ...patch })); }
export function patchFlow(chatId: string, patch: Partial<Chat['flow']>) { mapChat(chatId, (c) => ({ ...c, flow: { ...c.flow, ...patch } })); }
export function truncateBefore(chatId: string, msgId: string) {
  mapChat(chatId, (c) => { const i = c.messages.findIndex((m) => m.id === msgId); return i < 0 ? c : { ...c, messages: c.messages.slice(0, i) }; });
}
export const getChat = (id: string) => state.chats.find((c) => c.id === id);

/* ---------------------------------------------------------------- avisos y tema */
export function toast(msg: string, err = false, ms = 4200) {
  const t: Toast = { id: uid(), msg, err };
  setState((s) => ({ toasts: [...s.toasts, t] }));
  setTimeout(() => setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) })), ms);
}
export function saveSettings(settings: Settings) { setState({ settings }); }
export function setTheme(theme: ThemePref) { setState({ theme }); }

/* ---------------------------------------------------------------- historial en archivo JSON */

/** Archivo .json con todas las conversaciones, para respaldarlas o llevarlas a otro equipo. */
export function historyJson(): string {
  const chats = state.chats.filter((c) => c.messages.length);
  return JSON.stringify({ app: HISTORY_APP, version: 1, exportado: new Date().toISOString(), chats }, null, 2);
}

/** Crea una conversación con el informe ya hecho (p. ej. generado por una skill fuera del flujo n8n). */
function importReport(estructura: Estructura, informe?: string, empresa?: string): number {
  const now = Date.now();
  const nombre = (empresa || 'Informe importado').slice(0, 48);
  const md = informe ?? [
    ...estructura.documentos.map((d) => `## ${d.titulo}\n\n${d.secciones.map((s) => s.markdown).join('\n\n')}`),
    ...(estructura.analisis ?? []).map((a) => `## ${a.titulo}\n\n${a.markdown}`),
  ].join('\n\n');
  const c: Chat = {
    id: uid(), sessionId: uid(), title: nombre, created: now, updated: now + 1,
    messages: [
      { id: uid(), ts: now, role: 'user', text: nombre },
      { id: uid(), ts: now + 1, role: 'agent', text: md, meta: { run: { via: 'ruc', nombre, tools: ['completo'] }, estructura } },
    ],
    flow: { entrada: nombre, analysis: true },
  };
  setState((s) => ({ chats: [c, ...s.chats], activeId: c.id }));
  return 1;
}

/** Restaura conversaciones desde un archivo exportado; las que ya existen se conservan salvo que el archivo traiga una versión más reciente. */
export async function importHistory(file: File): Promise<number> {
  const data = JSON.parse(await file.text()) as { app?: string; chats?: Chat[]; estructura?: Estructura; documentos?: unknown; informe?: string; empresa?: string };
  /* Informe suelto (salida de la skill): { empresa, informe?, estructura } o directamente la estructura. */
  const est = data.estructura ?? (Array.isArray(data.documentos) ? (data as unknown as Estructura) : null);
  if (est && Array.isArray(est.documentos)) return importReport(est, data.informe, data.empresa);
  if (data.app !== HISTORY_APP || !Array.isArray(data.chats)) throw new Error('El archivo no es un historial de Estratega.');
  const incoming = data.chats.filter((c) => c?.id && Array.isArray(c.messages) && c.messages.length).map((c) => ({ ...c, flow: c.flow ?? {} }));
  let added = 0;
  setState((s) => {
    const byId = new Map(s.chats.map((c) => [c.id, c]));
    for (const c of incoming) {
      const cur = byId.get(c.id);
      if (!cur || c.updated > cur.updated) { byId.set(c.id, c); added++; }
    }
    return { chats: [...byId.values()].sort((a, b) => b.updated - a.updated) };
  });
  return added;
}
