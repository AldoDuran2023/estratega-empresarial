import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { stepStore } from '../lib/stepStore';
import { Ico } from './PestelView';

export interface StepPanel { key: string; title: string; icon: string; color: string; node: ReactNode }

/**
 * Muestra una sola sección interna a la vez: barra de pasos fija arriba, transición de salida y entrada según la dirección
 * y botones «Anterior / Siguiente». Las secciones no visibles no se montan, así que cada una arranca limpia.
 */
export function SectionStepper({ panels }: { panels: StepPanel[] }) {
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const [dir, setDir] = useState<1 | -1>(1);
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  const top = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const n = panels.length;

  const go = (i: number) => {
    const t = Math.min(n - 1, Math.max(0, i));
    if (t === shown || phase === 'out') return;
    setDir(t > shown ? 1 : -1);
    setPhase('out');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setShown(t); setPhase('in'); setSeen((s) => new Set(s).add(t));
      top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 170);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /* Publica las secciones para que el índice lateral las muestre y reciba sus clics. */
  const key = panels.map((p) => p.key).join('|');
  useEffect(() => { stepStore.publish(panels.map(({ key: k, title, icon, color }) => ({ key: k, title, icon, color })), shown, [...seen]); }, [key, shown, seen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stepStore.clear(), []);
  const req = useSyncExternalStore(stepStore.subscribe, () => stepStore.get().req);
  useEffect(() => { if (req) go(req.i); }, [req?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur = panels[shown];
  const prev = panels[shown - 1], next = panels[shown + 1];
  const anim = phase === 'out' ? (dir === 1 ? 'step-out-l' : 'step-out-r') : (dir === 1 ? 'step-in-r' : 'step-in-l');

  return (
    <div ref={top} className="scroll-mt-2">
      <div className="step-mini mb-1 flex items-center gap-3 rounded-xl border border-stone-200 bg-[var(--panel)] px-3 py-1.5 text-[13px]">
        <span className="font-bold text-stone-500">Paso {shown + 1} de {n}</span>
        <span className="flex min-w-0 flex-1 items-center gap-1" aria-hidden="true">{panels.map((p, i) => <i key={p.key} className="h-1.5 flex-1 rounded-full transition-colors" style={{ background: i <= shown ? cur.color : 'var(--panel-3)' }} />)}</span>
        <b className="hidden truncate sm:block" style={{ color: cur.color }}>{cur.title}</b>
      </div>

      <div key={cur.key} className={`${anim} pt-1`} role="tabpanel" aria-label={cur.title}>{cur.node}</div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-3">
        {prev ? <button onClick={() => go(shown - 1)} className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 px-3 py-1.5 font-[family-name:var(--display)] text-[13px] font-semibold hover:bg-[var(--panel-2)]"><span className="rotate-180"><Ico d="M5 12h14m0 0-6-6m6 6-6 6" size={16} /></span>{prev.title}</button> : <span />}
        <span className="text-xs font-semibold text-stone-500">{shown + 1} de {n}</span>
        {next ? <button onClick={() => go(shown + 1)} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--accent-ink)] transition-all hover:brightness-110 active:scale-[.98]" style={{ background: next.color }}>Siguiente: {next.title}<Ico d="M5 12h14m0 0-6-6m6 6-6 6" size={16} c="var(--accent-ink)" /></button> : <span />}
      </div>
    </div>
  );
}
