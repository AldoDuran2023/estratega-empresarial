import { useEffect, useState } from 'react';
import { Ico } from './PestelView';

/** Las viñetas del agente vienen separadas por <br>: se convierten en lista o en párrafos. */
export function cellMd(raw: string): string {
  const lines = raw.split(/<br\s*\/?>/i).map((l) => l.trim()).filter(Boolean);
  if (lines.every((l) => /^([-*•]|\d+[.)])\s/.test(l))) return lines.map((l) => l.replace(/^•/, '-')).join('\n');
  return lines.join('\n\n');
}

type Q = { pad: string; k: 'D' | 'A' | 'F' | 'O'; n: string; title: string; tag: string; grad: string; round: string; tint: string; ink: string; icon: string };
/* Orden de la matriz: D arriba-izquierda, A arriba-derecha, F abajo-izquierda, O abajo-derecha. */
const QS: Q[] = [
  { pad: 'md:pb-16 md:pr-16', k: 'D', n: '01', title: 'Debilidades', tag: 'Origen interno • Foco negativo', grad: 'from-[#f97316] via-[#ea580c] to-[#c2410c]', round: 'md:rounded-tl-[4.5rem]', tint: '#fff7ed', ink: '#ea580c', icon: 'M3 7l6 6 4-4 8 8M21 11v6h-6' },
  { pad: 'md:pb-16 md:pl-16', k: 'A', n: '02', title: 'Amenazas', tag: 'Origen externo • Foco negativo', grad: 'from-[#f43f5e] via-[#ef4444] to-[#dc2626]', round: 'md:rounded-tr-[4.5rem]', tint: '#fef2f2', ink: '#dc2626', icon: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM12 9v4M12 16.5h.01' },
  { pad: 'md:pt-16 md:pr-16', k: 'F', n: '03', title: 'Fortalezas', tag: 'Origen interno • Foco positivo', grad: 'from-[#84cc16] via-[#65a30d] to-[#4d7c0f]', round: 'md:rounded-bl-[4.5rem]', tint: '#f7fee7', ink: '#4d7c0f', icon: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2.2 2.2L15.5 10' },
  { pad: 'md:pt-16 md:pl-16', k: 'O', n: '04', title: 'Oportunidades', tag: 'Origen externo • Foco positivo', grad: 'from-[#0284c7] via-[#0284c7] to-[#0369a1]', round: 'md:rounded-br-[4.5rem]', tint: '#f0f9ff', ink: '#0369a1', icon: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7' },
];

type It = { id: string; text: string; detail: string[]; tags: string[] };
const TAG = /[.;,]?\s*(prioridad(?:\s+preliminar)?\s*:?\s*(alta|media|baja)|peso\s*:?\s*[1-5])\.?/gi;
/** Cada factor empieza en una línea con su ID («F1. Título»); las viñetas siguientes (evidencia, prioridad, peso) pertenecen a ese factor. */
const parseIt = (raw: string): It[] => {
  const ls = raw.split(/<br\s*\/?>/i).map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').replace(/[*_`]/g, '').trim()).filter(Boolean);
  const idRe = /^([FDOA]\d)\s*[:.)–—-]?\s*/;
  const groups: { id: string; lines: string[] }[] = [];
  ls.forEach((l) => {
    const m = l.match(idRe);
    if (m || !groups.length || !ls.some((x) => idRe.test(x))) groups.push({ id: m?.[1] ?? '', lines: [m ? l.slice(m[0].length) : l] });
    else groups[groups.length - 1].lines.push(l);
  });
  return groups.map((g) => {
    /* Formato «F1 (peso 5; prioridad preliminar alta). Texto»: los metadatos van entre paréntesis tras el ID. */
    const lines = [...g.lines];
    const meta = lines[0]?.match(/^\(([^)]*(?:peso|prioridad)[^)]*)\)\s*[.:;,]?\s*/i);
    if (meta) lines[0] = lines[0].slice(meta[0].length);
    const all = (meta ? meta[1] + ' ' : '') + lines.join(' ');
    const tags = [all.match(/prioridad(?:\s+preliminar)?\s*:?\s*(alta|media|baja)/i)?.[0].replace(/\s+preliminar/i, ''), all.match(/peso\s*:?\s*[1-5]/i)?.[0]].filter((x): x is string => !!x);
    const clean = lines.map((l) => l.replace(TAG, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    return { id: g.id, text: clean[0] ?? '', detail: clean.slice(1), tags };
  });
};

export function FodaMatrix({ cells }: { cells: Record<string, string> }) {
  const [act, setAct] = useState<string>('');
  const [hov, setHov] = useState('');
  const [tour, setTour] = useState(false);

  /* Modo presentación: recorre D → A → F → O cada pocos segundos. */
  useEffect(() => {
    if (!tour) return;
    let i = 0;
    setAct(QS[0].k);
    const t = setInterval(() => { i = (i + 1) % QS.length; setAct(QS[i].k); }, 4000);
    return () => clearInterval(t);
  }, [tour]);
  const pick = (k: string) => { setTour(false); setAct((a) => (a === k ? '' : k)); };

  return (
    <section id="sec-foda" className="tw-iso my-2 scroll-mt-4 text-[var(--text)]" aria-label="Matriz FODA">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-[.1em] text-emerald-700">Diagnóstico estratégico</span>
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Matriz FODA</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {QS.map((q) => (
            <button key={q.k} onClick={() => pick(q.k)} aria-pressed={act === q.k}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${act === q.k ? 'text-white shadow-md' : 'border-stone-200 bg-[var(--panel)] text-stone-700 hover:-translate-y-px'}`}
              style={act === q.k ? { background: q.ink, borderColor: q.ink } : undefined}>
              <span className="grid size-4 place-items-center rounded-full text-[10px] font-black text-white" style={{ background: q.ink }}>{q.k}</span>{q.title} · {parseIt(cells[q.k] ?? '').length}
            </button>
          ))}
          {act && <button onClick={() => { setTour(false); setAct(''); }} className="cursor-pointer rounded-full border border-stone-300 px-2.5 py-1 text-xs font-semibold text-stone-600 hover:bg-[var(--panel-2)]">Ver todo</button>}
          <button onClick={() => setTour((t) => { if (t) setAct(''); return !t; })} className="cursor-pointer rounded-full bg-[var(--solid-bg)] px-3 py-1 text-xs font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]">{tour ? '■ Detener' : '▶ Presentar'}</button>
        </div>
      </header>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {QS.map((q) => {
          const on = act === q.k, dim = !!act && !on;
          const items = parseIt(cells[q.k] ?? '');
          return (
            <article key={q.k} onMouseEnter={() => setHov(q.k)} onMouseLeave={() => setHov('')}
              className={`relative overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white transition-all duration-300 ${q.grad} ${on ? 'z-[35] shadow-2xl ring-2 ring-white/60' : dim ? 'opacity-40' : hov === q.k ? 'shadow-xl' : 'shadow-md'} [text-shadow:0_1px_2px_rgba(0,0,0,.22)]`}>
              <div className="relative">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 flex-none place-items-center rounded-xl bg-white/20"><Ico d={q.icon} size={20} c="#fff" /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold leading-tight text-white">{q.title}</h3>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/85">{q.tag}</span>
                  </div>
                  <button onClick={() => pick(q.k)} className="cursor-pointer rounded-full bg-white/20 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/30">{on ? 'Cerrar ✕' : 'Detalle'}</button>
                </div>
                <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
                  {items.length ? items.map((it, i) => (
                    <li key={i} className="flex gap-2.5 rounded-lg bg-black/15 px-2.5 py-2 text-[13.5px] leading-snug text-white">
                      <span className="mt-px grid h-5 min-w-5 flex-none place-items-center rounded-md bg-white px-1 font-mono text-[10.5px] font-bold" style={{ color: q.ink }}>{it.id || i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className={on ? '' : 'line-clamp-2'}>{it.text}</span>
                        {on && it.detail.length > 0 && <span className="mt-1 block text-xs leading-snug text-white/85">{it.detail.join(' ')}</span>}
                        {it.tags.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{it.tags.map((t) => <span key={t} className="rounded-full bg-white/25 px-1.5 py-px text-[10.5px] font-bold capitalize">{t}</span>)}</span>}
                      </span>
                    </li>
                  )) : <li className="text-sm">Sin datos.</li>}
                </ul>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
