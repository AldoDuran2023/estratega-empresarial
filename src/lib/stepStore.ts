/** Estado compartido entre las secciones por pasos (informe) y el índice lateral del panel, que hace de navegación. */
export interface StepMeta { key: string; title: string; icon: string; color: string }
interface StepState { metas: StepMeta[]; shown: number; seen: number[]; req: { i: number; n: number } | null }

let state: StepState = { metas: [], shown: 0, seen: [], req: null };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const stepStore = {
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  get: () => state,
  publish: (metas: StepMeta[], shown: number, seen: number[]) => { state = { ...state, metas, shown, seen }; emit(); },
  clear: () => { state = { metas: [], shown: 0, seen: [], req: null }; emit(); },
  /** Petición de cambio de sección desde fuera del componente (índice lateral). */
  go: (i: number) => { state = { ...state, req: { i, n: (state.req?.n ?? 0) + 1 } }; emit(); },
};
