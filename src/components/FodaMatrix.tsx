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
const TAG = /[.;,]?\s*(prioridad\s*:?\s*(alta|media|baja)|peso\s*:?\s*[1-5])\.?/gi;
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
    const all = g.lines.join(' ');
    const tags = [all.match(/prioridad\s*:?\s*(alta|media|baja)/i)?.[0], all.match(/peso\s*:?\s*[1-5]/i)?.[0]].filter((x): x is string => !!x);
    const clean = g.lines.map((l) => l.replace(TAG, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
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
    <section id="sec-foda" className="tw-iso my-6 scroll-mt-4 text-[var(--text)]" aria-label="Matriz FODA">
      <header>
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-[family-name:var(--display)] text-3xl sm:text-4xl font-bold tracking-tight">Matriz FODA</h2>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-emerald-700">Diagnóstico estratégico</span>
        </div>
        <p className="mt-1 text-sm text-stone-600">Factores internos (fortalezas y debilidades) y externos (oportunidades y amenazas) de la empresa.</p>
        <div className="sticky top-[var(--step-h,0px)] z-[45] -mx-1 flex flex-wrap items-center gap-2 bg-[var(--bg)]/90 px-1 py-3 backdrop-blur">
          {QS.map((q) => (
            <button key={q.k} onClick={() => pick(q.k)} aria-pressed={act === q.k}
              className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-all ${act === q.k ? 'text-white shadow-md' : 'border-stone-200 bg-[var(--panel)] text-stone-700 hover:-translate-y-px'}`}
              style={act === q.k ? { background: q.ink, borderColor: q.ink } : undefined}>
              <span className="grid size-5 place-items-center rounded-full text-[11px] font-black text-white" style={{ background: q.ink }}>{q.k}</span>{q.title}
            </button>
          ))}
          <button onClick={() => { setTour(false); setAct(''); }} disabled={!act}
            className="cursor-pointer rounded-full border border-stone-300 px-3 py-1.5 text-[13px] font-semibold text-stone-600 hover:bg-[var(--panel-2)] disabled:cursor-default disabled:opacity-40">Restablecer</button>
        </div>
      </header>

      <div className="relative mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
        {QS.map((q) => {
          const on = act === q.k, dim = !!act && !on, lift = !on && !dim && hov === q.k;
          const items = parseIt(cells[q.k] ?? '');
          return (
            <article key={q.k} onMouseEnter={() => setHov(q.k)} onMouseLeave={() => setHov('')}
              className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br p-6 sm:p-8 ${q.pad} text-white transition-all duration-500 ${q.grad} ${q.round} ${on ? 'z-[35] scale-[1.03] shadow-2xl' : dim ? 'scale-[.975] opacity-40 blur-[2px]' : lift ? 'scale-[1.015] shadow-xl' : 'shadow-lg'} [text-shadow:0_1px_2px_rgba(0,0,0,.22)]`}>
              <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-white/25 blur-2xl" />
              <span className="pointer-events-none absolute -bottom-6 right-3 select-none font-[family-name:var(--display)] text-[9rem] font-bold leading-none text-white/10" aria-hidden="true">{q.n}</span>
              <div className="relative">
                <div className="flex items-center gap-3.5">
                  <span className={`grid size-14 flex-none place-items-center rounded-2xl bg-white/20 backdrop-blur-md ${on ? 'animate-[dynamicWiggle_1.2s_ease-in-out_infinite]' : ''}`}><Ico d={q.icon} size={28} c="#fff" /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-[family-name:var(--display)] text-2xl font-bold leading-tight text-white">{q.title}</h3>
                    <span className="mt-1 inline-block rounded-full bg-black/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white/90">{q.tag}</span>
                  </div>
                  <span className="grid size-9 flex-none place-items-center rounded-full bg-white font-[family-name:var(--display)] text-base font-bold" style={{ color: q.ink }}>{q.k}</span>
                </div>
                <ul className="m-0 mt-5 grid list-none gap-3 p-0">
                  {items.length ? items.map((it, i) => (
                    <li key={i} className="flex gap-3 rounded-xl bg-black/15 p-3.5 text-[15px] leading-relaxed text-white">
                      <span className="mt-0.5 grid h-6 min-w-6 flex-none place-items-center rounded-md bg-white px-1.5 font-mono text-[11px] font-bold" style={{ color: q.ink }}>{it.id || i + 1}</span>
                      <span className="min-w-0 flex-1">{it.text}{it.detail.length > 0 && <span className="mt-1 block text-[13px] leading-snug text-white/85">{it.detail.join(' ')}</span>}{it.tags.length > 0 && <span className="mt-1.5 flex flex-wrap gap-1.5">{it.tags.map((t) => <span key={t} className="rounded-full bg-white/25 px-2 py-0.5 text-[11px] font-bold capitalize">{t}</span>)}</span>}</span>
                    </li>
                  )) : <li className="text-[15px]">Sin datos.</li>}
                </ul>
                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-full bg-white/20 px-2.5 py-1">{items.length} puntos</span>
                  <span className="rounded-full bg-black/20 px-2.5 py-1">{q.k === 'F' || q.k === 'O' ? 'Potenciar' : 'Mitigar'}</span>
                  <button onClick={() => pick(q.k)} className="ml-auto cursor-pointer text-white hover:underline">{on ? 'Cerrar ✕' : 'Examinar →'}</button>
                </div>
              </div>
            </article>
          );
        })}

        <div className="pointer-events-none absolute left-1/2 top-1/2 z-40 hidden -translate-x-1/2 -translate-y-1/2 md:block" aria-hidden="true">
          <div className="size-36 rounded-full bg-white p-2 shadow-2xl">
            <div className="relative grid size-full grid-cols-2 overflow-hidden rounded-full border border-stone-200">
              {QS.map((q) => (
                <span key={q.k} className="grid place-items-center border border-stone-100 font-[family-name:var(--display)] text-xl font-bold transition-transform duration-300" style={{ background: q.tint, color: q.ink, transform: act === q.k ? 'scale(1.2)' : undefined }}>{q.k}</span>
              ))}
              <span className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-slate-700 shadow-md">
                <Ico size={22} d="M12 12h.01M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
              </span>
            </div>
          </div>
        </div>
      </div>

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-[var(--panel)] px-4 py-3 text-[13px] text-stone-600">
        <span>Toca «Examinar» o una letra para enfocar un cuadrante; los demás se atenúan. Pasa el cursor para resaltar.</span>
        <button onClick={() => setTour((t) => { if (t) setAct(''); return !t; })}
          className="cursor-pointer rounded-lg bg-[var(--solid-bg)] px-4 py-2 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] active:scale-[.98]">
          {tour ? '■ Detener presentación' : '▶ Modo presentación'}
        </button>
      </footer>
    </section>
  );
}
