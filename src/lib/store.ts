import { useSyncExternalStore } from 'react';
import { DEFAULT_SETTINGS, DEFAULT_URL } from './constants';
import type { Chat, Message, NewMessage, Settings, Stage, ThemePref } from './types';
import { storage, uid } from './utils';

export interface Draft { text: string; files: File[]; urls: { main: string; extra: string[] } | null }
export interface Toast { id: string; msg: string; err: boolean }
export interface Progress { stages: Stage[]; t0: number }

export interface AppState {
  chats: Chat[];
  activeId: string | null;
  settings: Settings;
  theme: ThemePref;
  draft: Draft;
  sending: boolean;
  progress: Progress | null;
  sidebarOpen: boolean;
  urlDialog: boolean;
  settingsDialog: boolean;
  toasts: Toast[];
  /** Cambia cuando se pide enfocar el campo de texto. */
  focusTick: number;
}

const K_CHATS = 'estratega.chats.v2';
const K_SETTINGS = 'estratega.settings.v2';
const K_THEME = 'estratega.theme';
const emptyDraft = (): Draft => ({ text: '', files: [], urls: null });

function initial(): AppState {
  const chats = storage.get<Chat[]>(K_CHATS, []).filter((c) => c.messages?.length).map((c) => ({ ...c, flow: c.flow ?? {} }));
  const settings = { ...DEFAULT_SETTINGS, ...storage.get<Partial<Settings>>(K_SETTINGS, {}) };
  /* Migración desde instancias de n8n de pruebas: se vuelve a la URL de producción configurada. */
  if (/\/webhook-test\/|\/\/pruebaz\.app\.n8n\.cloud\//.test(settings.url)) settings.url = DEFAULT_URL;
  return {
    chats, activeId: chats[0]?.id ?? null, settings, theme: storage.get<ThemePref>(K_THEME, 'system'),
    draft: emptyDraft(), sending: false, progress: null, sidebarOpen: false, urlDialog: false, settingsDialog: false, toasts: [], focusTick: 0,
  };
}

let state = initial();
const listeners = new Set<() => void>();

export const getState = () => state;
export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const prev = state;
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  if (state.chats !== prev.chats) storage.set(K_CHATS, state.chats.filter((c) => c.messages.length).slice(0, 40));
  if (state.settings !== prev.settings) storage.set(K_SETTINGS, state.settings);
  if (state.theme !== prev.theme) storage.set(K_THEME, state.theme);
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
export function openChat(id: string) { setState({ activeId: id, sidebarOpen: false }); }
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
