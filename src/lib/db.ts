import type { Chat } from './types';

/* Historial de conversaciones en IndexedDB: más espacio que localStorage y un registro por chat. */
const NAME = 'estratega';
const STORE = 'chats';
let opened: Promise<IDBDatabase> | null = null;

const open = () => (opened ??= new Promise<IDBDatabase>((res, rej) => {
  if (typeof indexedDB === 'undefined') return rej(new Error('IndexedDB no disponible'));
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
  r.onblocked = () => rej(new Error('IndexedDB bloqueada'));
}).catch((e) => { opened = null; throw e; }));

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode);
    const rq = fn(t.objectStore(STORE));
    t.oncomplete = () => res(rq.result);
    t.onerror = t.onabort = () => rej(t.error);
  }));
}

export const dbAll = () => run<Chat[]>('readonly', (s) => s.getAll());
export const dbGet = (id: string) => run<Chat | undefined>('readonly', (s) => s.get(id));
export const dbPut = (c: Chat) => run('readwrite', (s) => s.put(c));
export const dbDelete = (id: string) => run('readwrite', (s) => s.delete(id));

/** Pide al navegador que no borre estos datos al liberar espacio. */
export async function requestPersistence() {
  try { await navigator.storage?.persist?.(); } catch { /* opcional */ }
}
