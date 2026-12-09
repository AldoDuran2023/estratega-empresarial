import { useEffect, useState } from 'react';

/** Las viñetas del agente vienen separadas por <br>: se convierten en lista o en párrafos. */
export function cellMd(raw: string): string {
  const lines = raw.split(/<br\s*\/?>/i).map((l) => l.trim()).filter(Boolean);
  if (lines.every((l) => /^([-*•]|\d+[.)])\s/.test(l))) return lines.map((l) => l.replace(/^•/, '-')).join('\n');
  return lines.join('\n\n');
}

type Q = { k: 'D' | 'A' | 'F' | 'O'; title: string; tag: string; icon: string };
/* Orden de la matriz: D arriba-izquierda, A arriba-derecha, F abajo-izquierda, O abajo-derecha. El cuadrante se dice con su letra y su título, no con color. */
/** Color de cada cuadrante: permite reconocer F, O, D y A de un vistazo (también en las demás secciones). */
const CQ: Record<Q['k'], string> = { F: 'var(--c-green)', O: 'var(--c-blue)', D: 'var(--c-amber)', A: 'var(--c-red)' };
const tint = (c: string, n = 16) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const QS: Q[] = [
  { k: 'D', title: 'Debilidades', tag: 'Origen interno · negativo', icon: 'M3 7l6 6 4-4 8 8M21 11v6h-6' },
  { k: 'A', title: 'Amenazas', tag: 'Origen externo · negativo', icon: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM12 9v4M12 16.5h.01' },
  { k: 'F', title: 'Fortalezas', tag: 'Origen interno · positivo', icon: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2.2 2.2L15.5 10' },
  { k: 'O', title: 'Oportunidades', tag: 'Origen externo · positivo', icon: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7' },
];

type It = { id: string; text: string; detail: string[]; tags: string[] };
const TAG = /[.;,]?\s*(prioridad(?:\s+preliminar)?\s*:?\s*(alta|media|baja)|peso\s*:?\s*[1-5])\.?/gi;
/** Cada factor empieza en una línea con su ID («F1. Título»); las viñetas siguientes (evidencia, prioridad, peso) pertenecen a ese factor. */
export const parseIt = (raw: string): It[] => {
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
        <h2 className="m-0 min-w-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Matriz FODA</h2>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por cuadrante">
          {QS.map((q) => (
            <button key={q.k} onClick={() => pick(q.k)} aria-pressed={act === q.k}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${act === q.k ? 'border-transparent bg-[var(--solid-bg)] text-[var(--solid-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel)] hover:bg-[var(--hover)]'}`}>
              <b className="grid size-4 place-items-center rounded font-mono text-[11px]" style={act === q.k ? undefined : { background: tint(CQ[q.k], 22), color: CQ[q.k] }}>{q.k}</b>{q.title} · {parseIt(cells[q.k] ?? '').length}
            </button>
          ))}
          {act && <button onClick={() => { setTour(false); setAct(''); }} className="btn ghost sm">Ver todo</button>}
          <button onClick={() => setTour((t) => { if (t) setAct(''); return !t; })} aria-pressed={tour} className="btn ghost sm">{tour ? 'Detener recorrido' : 'Recorrer'}</button>
        </div>
      </header>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {QS.map((q) => {
          const on = act === q.k, dim = !!act && !on;
          const items = parseIt(cells[q.k] ?? '');
          return (
            <article key={q.k} onMouseEnter={() => setHov(q.k)} onMouseLeave={() => setHov('')} aria-label={q.title}
              className={`relative rounded-2xl border bg-[var(--panel)] p-4 transition-all duration-300 ${on ? 'z-[35] border-[var(--accent)] shadow-[var(--shadow)] ring-2 ring-[var(--accent)]' : 'border-[var(--line)]'} ${dim ? 'opacity-45' : hov === q.k ? 'bg-[var(--panel-2)]' : ''}`}>
              <div className="flex items-center gap-3">
                <span className="grid size-9 flex-none place-items-center rounded-xl font-mono text-sm font-bold" style={{ background: tint(CQ[q.k], 20), color: CQ[q.k] }} aria-hidden="true">{q.k}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold leading-tight">{q.title}</h3>
                  <span className="text-xs text-[var(--muted)]">{q.tag}</span>
                </div>
                <button onClick={() => pick(q.k)} aria-expanded={on} className="btn ghost sm">{on ? 'Cerrar' : 'Detalle'}</button>
              </div>
              <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
                {items.length ? items.map((it, i) => (
                  <li key={i} className="flex gap-2.5 rounded-lg bg-[var(--panel-2)] px-2.5 py-2 text-[13.5px] leading-snug">
                    <span className="mt-px grid h-5 min-w-6 flex-none place-items-center rounded-md px-1 font-mono text-[11px] font-bold" style={{ background: tint(CQ[q.k], 16), color: CQ[q.k] }}>{it.id || i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className={on ? '' : 'line-clamp-2'}>{it.text}</span>
                      {on && it.detail.length > 0 && <span className="mt-1 block text-xs leading-snug text-[var(--muted)]">{it.detail.join(' ')}</span>}
                      {it.tags.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{it.tags.map((t) => <span key={t} data-lv={/alta|peso\s*:?\s*[45]/i.test(t) ? 'hi' : /media|peso\s*:?\s*3/i.test(t) ? 'mid' : 'lo'} className="ax-lv rounded-full bg-[var(--panel-3)] px-2 py-px text-[11px] font-semibold capitalize text-[var(--muted)]">{t}</span>)}</span>}
                    </span>
                  </li>
                )) : <li className="text-sm text-[var(--muted)]">Sin datos.</li>}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
