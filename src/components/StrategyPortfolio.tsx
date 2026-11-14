import { useMemo, useState } from 'react';
import type { StratCat, StratRank } from '../lib/quadrants';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';

type K = 'FO' | 'FA' | 'DO' | 'DA';
const Q: Record<K, { kind: string; label: string; color: string; tint: string }> = {
  FO: { kind: 'Ofensivas', label: 'FO', color: 'var(--c-green)', tint: 'color-mix(in srgb, var(--c-green) 12%, transparent)' },
  FA: { kind: 'Defensivas', label: 'FA', color: 'var(--c-blue)', tint: 'color-mix(in srgb, var(--c-blue) 12%, transparent)' },
  DO: { kind: 'Adaptativas', label: 'DO', color: 'var(--c-amber)', tint: 'color-mix(in srgb, var(--c-amber) 14%, transparent)' },
  DA: { kind: 'Supervivencia', label: 'DA', color: 'var(--c-red)', tint: 'color-mix(in srgb, var(--c-red) 10%, transparent)' },
};
const KS = Object.keys(Q) as K[];
const quadOf = (id: string) => id.slice(0, 2) as K;
const fmtId = (id: string) => `${id.slice(0, 2)}-${id.slice(2)}`;

const I = {
  dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14', tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5',
  x: 'M6 6l12 12M18 6 6 18', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z', empty: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5M9 9l4 4M13 9l-4 4',
};

/** Con nivel del backend (Alta/Media/Baja); en simulación se deriva del puntaje ponderado (escala 1–5). */
const nivelOf = (sc: number) => (sc >= 3 ? 'Alta' : sc >= 1.6 ? 'Media' : 'Baja');
const NIV: Record<string, string> = { alta: 'var(--danger)', media: 'var(--warn)', baja: 'var(--ok)' };
const nivColor = (n: string) => NIV[n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, 5)] ?? 'var(--muted)';
/** Prioridad como punto de estado + texto: sin píldoras de color ni negritas. */
const Niv = ({ n }: { n: string }) => <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]"><i className="size-1.5 rounded-full" style={{ background: nivColor(n) }} />{n || '—'}</span>;

/** Separa «Título: descripción» (o «Título. Descripción») para dar jerarquía al texto de la estrategia. */
function splitTitle(t: string): [string, string] {
  const m = t.match(/^(.{6,110}?)(?::\s+|\s[—–-]\s|\.\s+(?=[A-ZÁÉÍÓÚ]))([\s\S]+)$/);
  return m ? [m[1].trim(), m[2].trim()] : [t, ''];
}
function Hi({ text, q }: { text: string; q: string }) {
  const k = q.trim();
  if (!k) return <>{text}</>;
  const i = text.toLowerCase().indexOf(k.toLowerCase());
  return i < 0 ? <>{text}</> : <>{text.slice(0, i)}<mark className="rounded bg-[var(--warn)]/30 px-0.5 text-inherit">{text.slice(i, i + k.length)}</mark>{text.slice(i + k.length)}</>;
}

const Id = ({ id }: { id: string }) => <span className="w-11 flex-none font-mono text-xs font-semibold" style={{ color: Q[quadOf(id)]?.color ?? 'var(--muted)' }}>{fmtId(id)}</span>;
const comps = (t: string) => [...new Set(t.match(/\b[FDOA]\d\b/g) ?? [])].join(' × ') || t;

export function StrategyPortfolio({ catalog, ranking }: { catalog: StratCat[]; ranking: StratRank[] }) {
  const [view, setView] = useState<'catalog' | 'ranking'>(catalog.length ? 'catalog' : 'ranking');
  const [q, setQ] = useState('');
  const [quad, setQuad] = useState<'' | K>('');
  const [sim, setSim] = useState(false);
  const [w1, setW1] = useState(60);
  const [drawer, setDrawer] = useState(false);
  const [prev, setPrev] = useState('');

  const byId = useMemo(() => Object.fromEntries(catalog.map((c) => [c.id, c])), [catalog]);
  const rank = useMemo(() => {
    const rows = ranking.map((r) => ({ ...r, estrategia: r.estrategia || byId[r.id]?.estrategia || '', val: sim ? (r.c1 * w1 + r.c2 * (100 - w1)) / 100 : r.score }));
    if (!sim) return rows.sort((a, b) => a.rank - b.rank).map((r) => ({ ...r, pos: r.rank, nivel: r.nivel }));
    return rows.sort((a, b) => b.val - a.val || b.c1 - a.c1 || a.id.localeCompare(b.id)).map((r, i) => ({ ...r, pos: i + 1, nivel: nivelOf(r.val) }));
  }, [ranking, byId, sim, w1]);

  const all = catalog.length ? catalog : ranking.map((r) => ({ id: r.id, tipo: '', estrategia: r.estrategia, comps: '' }));
  const total = all.length;
  const count = (k: K) => all.filter((x) => quadOf(x.id) === k).length;
  const match = (id: string, ...txt: string[]) => (!quad || quadOf(id) === quad) && (!q.trim() || [id, fmtId(id), ...txt].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  const cat = catalog.filter((c) => match(c.id, c.tipo, c.estrategia, c.comps));
  const rk = rank.filter((r) => match(r.id, r.estrategia));
  const shown = view === 'catalog' ? cat.length : rk.length;
  const high = rank.filter((r) => /^alta/i.test(r.nivel)).length;
  const max = sim ? 5 : 25;
  const filtered = !!q || !!quad;
  const clear = () => { setQ(''); setQuad(''); };
  const posOf = (id: string) => rank.find((x) => x.id === id);

  const exportMd = () => {
    const a = catalog.length ? `### Listado maestro\n\n| ID | Tipo | Estrategia | Componentes |\n|---|---|---|---|\n${catalog.map((c) => `| ${fmtId(c.id)} | ${c.tipo} | ${c.estrategia} | ${c.comps} |`).join('\n')}\n` : '';
    const b = ranking.length ? `\n### Priorización${sim ? ` (simulación C1 ${w1}% / C2 ${100 - w1}%)` : ''}\n\n| Rank | ID | C1 | C2 | Puntaje | Nivel |\n|---|---|---|---|---|---|\n${rank.map((r) => `| ${r.pos} | ${fmtId(r.id)} | ${r.c1} | ${r.c2} | ${sim ? r.val.toFixed(2) : r.score} | ${r.nivel} |`).join('\n')}\n` : '';
    download('estrategias-tows.md', `## Catálogo y ponderación de estrategias TOWS\n\n${a}${b}`);
  };
  const open = prev && (rank.find((r) => r.id === prev) ?? null);
  const openCat = prev ? byId[prev] : undefined;
  const seg = (on: boolean) => `cursor-pointer rounded-md px-3 py-1.5 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${on ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;

  return (
    <section id="sec-estrategias" className="tw-iso my-2 scroll-mt-4 space-y-5 text-[var(--text)]" aria-label="Catálogo y ponderación de estrategias TOWS">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-semibold tracking-tight">Catálogo y ponderación</h2>
          <p className="m-0 mt-1 text-sm text-[var(--muted)]">{total} estrategias{ranking.length > 0 ? `, ${high} de prioridad alta` : ''}. Toca una para ver el detalle.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportMd} className="btn ghost sm"><Ico d={I.dl} size={14} />Exportar</button>
          {ranking.length > 0 && <button onClick={() => setDrawer((d) => !d)} aria-expanded={drawer} className="btn ghost sm"><Ico d={I.tune} size={14} />Simulador</button>}
        </div>
      </header>

      {drawer && ranking.length > 0 && (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <p className="m-0 text-sm text-[var(--muted)]">{sim ? 'Simulación activa: el ranking usa el promedio ponderado de C1 y C2 (escala 1–5).' : 'Mueve un control para probar otro peso. Hoy el puntaje es C1 × C2, como lo calculó el análisis.'}</p>
          <div className="mt-4 grid items-end gap-6 md:grid-cols-2">
            <label className="block text-sm">C1 · Impacto estratégico <span className="ml-1 text-[var(--muted)]">{w1}%</span>
              <input type="range" min={10} max={90} step={5} value={w1} onChange={(e) => { setSim(true); setW1(+e.target.value); }} className="mt-2 w-full cursor-pointer accent-[var(--accent)]" /></label>
            <label className="block text-sm">C2 · Viabilidad y esfuerzo <span className="ml-1 text-[var(--muted)]">{100 - w1}%</span>
              <input type="range" min={10} max={90} step={5} value={100 - w1} onChange={(e) => { setSim(true); setW1(100 - +e.target.value); }} className="mt-2 w-full cursor-pointer accent-[var(--accent)]" /></label>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--muted)]">
            <span className="font-mono text-xs">{sim ? `Score = C1 × ${(w1 / 100).toFixed(2)} + C2 × ${((100 - w1) / 100).toFixed(2)}` : 'Puntaje = C1 × C2'}</span>
            {sim && <button onClick={() => { setSim(false); setW1(60); }} className="btn ghost sm">Volver al original</button>}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="inline-flex gap-0.5 rounded-lg bg-[var(--panel-3)] p-0.5" role="tablist">
          <button role="tab" aria-selected={view === 'catalog'} disabled={!catalog.length} onClick={() => setView('catalog')} className={seg(view === 'catalog')}>Listado</button>
          <button role="tab" aria-selected={view === 'ranking'} disabled={!ranking.length} onClick={() => setView('ranking')} className={seg(view === 'ranking')}>Ranking</button>
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrar por cuadrante">
          {(['', ...KS] as const).map((k) => (
            <button key={k || 'all'} onClick={() => setQuad(k)} aria-pressed={quad === k}
              className={`cursor-pointer rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${quad === k ? 'bg-[var(--panel-3)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>
              {k ? <><span className="font-mono text-xs" style={{ color: Q[k].color }}>{k}</span> <span className="text-xs">{count(k)}</span></> : 'Todas'}
            </button>
          ))}
        </div>
        <div className="relative ml-auto min-w-[11rem] flex-[1_1_12rem] sm:max-w-xs">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--faint)]"><Ico d={I.search} size={15} /></span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar estrategias"
            className="block w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] py-1.5 pl-8 pr-8 text-sm outline-none focus:border-[var(--accent)]" />
          {q && <button onClick={() => setQ('')} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-[var(--faint)] hover:text-[var(--text)]"><Ico d={I.x} size={15} /></button>}
        </div>
        {filtered && <button onClick={clear} className="cursor-pointer text-xs text-[var(--accent)] underline">Limpiar ({shown} de {view === 'catalog' ? catalog.length : ranking.length})</button>}
      </div>

      {shown === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--line)] p-10 text-center">
          <p className="m-0 text-sm text-[var(--muted)]">Ninguna estrategia cumple los filtros actuales.</p>
          <button onClick={clear} className="btn ghost sm mt-3">Limpiar filtros</button>
        </div>
      ) : view === 'catalog' ? (
        <div className="space-y-6">
          {KS.filter((k) => cat.some((c) => quadOf(c.id) === k)).map((k) => (
            <div key={k}>
              <h3 className="m-0 flex items-baseline gap-2 border-b border-[var(--line)] pb-2 font-[family-name:var(--display)] text-sm font-medium text-[var(--muted)]">
                <span className="font-mono text-xs font-semibold" style={{ color: Q[k].color }}>{k}</span>{Q[k].kind}<span className="text-xs text-[var(--faint)]">{cat.filter((c) => quadOf(c.id) === k).length}</span>
              </h3>
              <ul className="m-0 list-none divide-y divide-[var(--line)] p-0">
                {cat.filter((c) => quadOf(c.id) === k).map((c) => {
                  const r = posOf(c.id);
                  return (
                    <li key={c.id}>
                      <button onClick={() => setPrev(c.id)} className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-1 py-3 text-left transition-colors hover:bg-[var(--panel-2)]">
                        <Id id={c.id} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] leading-snug"><Hi text={splitTitle(c.estrategia)[0]} q={q} /></span>
                          {c.comps && <span className="mt-0.5 block text-xs text-[var(--muted)]">Nace de {comps(c.comps)}</span>}
                        </span>
                        {r && <span className="flex-none pt-0.5 text-right"><Niv n={r.nivel} /></span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <ol className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
          {rk.map((r) => (
            <li key={r.id}>
              <button onClick={() => setPrev(r.id)} className="grid w-full cursor-pointer grid-cols-[2rem_2.75rem_1fr] items-start gap-x-3 gap-y-2 px-1 py-3 text-left transition-colors hover:bg-[var(--panel-2)] sm:grid-cols-[2rem_2.75rem_1fr_9rem_5rem]">
                <span className="pt-0.5 text-sm text-[var(--faint)]">{r.pos}</span>
                <Id id={r.id} />
                <span className="min-w-0 text-[15px] leading-snug">{r.estrategia || '—'}</span>
                <span className="col-start-3 flex items-center gap-2 sm:col-start-auto">
                  <span className="block h-1 flex-1 overflow-hidden rounded-full bg-[var(--panel-3)]"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, (r.val / max) * 100)}%`, background: Q[quadOf(r.id)]?.color }} /></span>
                  <span className="w-8 text-right font-mono text-xs text-[var(--muted)]">{sim ? r.val.toFixed(1) : r.score}</span>
                </span>
                <span className="hidden text-right sm:block"><Niv n={r.nivel} /></span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {view === 'ranking' && <p className="m-0 text-xs text-[var(--muted)]">Puntaje = C1 impacto × C2 viabilidad. Alta 15–25 · Media 8–14 · Baja 1–7.</p>}

      {prev && (
        <DialogBox label="Vista rápida de la estrategia" width="40rem" onClose={() => setPrev('')}>
          <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="m-0 text-sm text-[var(--muted)]"><span className="font-mono text-xs font-semibold" style={{ color: Q[quadOf(prev)]?.color }}>{fmtId(prev)}</span> · {openCat?.tipo || Q[quadOf(prev)]?.kind}</p>
                <h3 className="m-0 mt-2 font-[family-name:var(--display)] text-lg font-medium leading-snug">{openCat?.estrategia || (open && open.estrategia) || fmtId(prev)}</h3>
              </div>
              <button onClick={() => setPrev('')} aria-label="Cerrar" className="cursor-pointer text-[var(--muted)] hover:text-[var(--text)]"><Ico d={I.x} size={20} /></button>
            </div>
            {open && (
              <dl className="m-0 mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-[var(--line)] pt-4 text-sm">
                {([['Impacto (C1)', `${open.c1} de 5`], ['Viabilidad (C2)', `${open.c2} de 5`], [sim ? 'Score simulado' : 'Puntaje', sim ? open.val.toFixed(2) : String(open.score)], ['Posición', `${open.pos} de ${rank.length}`]] as const).map(([l, v]) => (
                  <div key={l}><dt className="text-xs text-[var(--muted)]">{l}</dt><dd className="m-0 mt-0.5">{v}</dd></div>
                ))}
                <div className="col-span-2"><dt className="text-xs text-[var(--muted)]">Prioridad</dt><dd className="m-0 mt-0.5"><Niv n={open.nivel} /></dd></div>
              </dl>
            )}
            {openCat?.comps && <p className="m-0 mt-5 border-t border-[var(--line)] pt-4 text-sm leading-relaxed text-[var(--muted)]">Nace de {openCat.comps}</p>}
          </div>
        </DialogBox>
      )}
    </section>
  );
}
