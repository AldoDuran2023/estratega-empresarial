import { useMemo, useState } from 'react';
import type { StratCat, StratRank } from '../lib/quadrants';
import { download } from '../lib/utils';
import { Ico } from './PestelView';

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
type Lv = 'alta' | 'media' | 'baja';
const lvOf = (n: string): Lv => (/^alt/i.test(n) ? 'alta' : /^med/i.test(n) ? 'media' : 'baja');
/** El color indica el valor: prioridad alta = verde (hacer primero), media = ámbar, baja = apagado. */
const LV: Record<Lv, { name: string; color: string }> = { alta: { name: 'Alta', color: 'var(--c-green)' }, media: { name: 'Media', color: 'var(--c-amber)' }, baja: { name: 'Baja', color: 'var(--muted)' } };
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const Niv = ({ n }: { n: string }) => { const l = LV[lvOf(n)]; return <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide" style={{ background: tint(l.color, 16), color: l.color }}><i className="size-1.5 rounded-full" style={{ background: l.color }} />{n || '—'}</span>; };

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
const Id = ({ id, solid }: { id: string; solid?: boolean }) => { const c = Q[quadOf(id)]?.color ?? 'var(--muted)'; return <b className="inline-block flex-none rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold" style={solid ? { background: c, color: 'var(--accent-ink)' } : { background: tint(c, 20), color: c }}>{fmtId(id)}</b>; };
const factors = (t: string) => [...new Set(t.match(/\b[FDOA]\d\b/g) ?? [])];
const FCOL: Record<string, string> = { F: 'var(--c-green)', O: 'var(--c-blue)', D: 'var(--c-amber)', A: 'var(--c-red)' };
const Fx = ({ f }: { f: string }) => <span className="rounded px-1 font-mono text-[10.5px] font-bold" style={{ background: tint(FCOL[f[0]], 18), color: FCOL[f[0]] }}>{f}</span>;

type Row = { id: string; tipo: string; estrategia: string; comps: string; rank?: number; c1?: number; c2?: number; score?: number; val?: number; pos?: number; nivel?: string };

export function StrategyPortfolio({ catalog, ranking }: { catalog: StratCat[]; ranking: StratRank[] }) {
  const [view, setView] = useState<'catalog' | 'ranking' | 'matrix'>(ranking.length ? 'matrix' : 'catalog');
  const [q, setQ] = useState('');
  const [quad, setQuad] = useState<'' | K>('');
  const [lvl, setLvl] = useState<'' | Lv>('');
  const [sim, setSim] = useState(false);
  const [w1, setW1] = useState(60);
  const [drawer, setDrawer] = useState(false);
  const [selId, setSelId] = useState('');

  const byId = useMemo(() => Object.fromEntries(catalog.map((c) => [c.id, c])), [catalog]);
  const rank = useMemo(() => {
    const rows = ranking.map((r) => ({ ...r, estrategia: r.estrategia || byId[r.id]?.estrategia || '', val: sim ? (r.c1 * w1 + r.c2 * (100 - w1)) / 100 : r.score }));
    if (!sim) return rows.sort((a, b) => a.rank - b.rank).map((r) => ({ ...r, pos: r.rank, nivel: r.nivel }));
    return rows.sort((a, b) => b.val - a.val || b.c1 - a.c1 || a.id.localeCompare(b.id)).map((r, i) => ({ ...r, pos: i + 1, nivel: nivelOf(r.val) }));
  }, [ranking, byId, sim, w1]);
  const rankBy = useMemo(() => Object.fromEntries(rank.map((r) => [r.id, r])), [rank]);

  /* Una sola lista maestra: catálogo + ranking unidos por ID. */
  const rows: Row[] = useMemo(() => {
    const ids = catalog.length ? catalog.map((c) => c.id) : rank.map((r) => r.id);
    return ids.map((id) => { const c = byId[id], r = rankBy[id]; return { id, tipo: c?.tipo ?? '', estrategia: c?.estrategia || r?.estrategia || '', comps: c?.comps ?? '', ...(r ? { rank: r.rank, c1: r.c1, c2: r.c2, score: r.score, val: r.val, pos: r.pos, nivel: r.nivel } : {}) }; });
  }, [catalog, rank, byId, rankBy]);
  const total = rows.length;
  const count = (k: K) => rows.filter((x) => quadOf(x.id) === k).length;
  const high = rank.filter((r) => lvOf(r.nivel) === 'alta').length;
  const mid = rank.filter((r) => lvOf(r.nivel) === 'media').length;
  const low = rank.length - high - mid;
  const max = sim ? 5 : 25;
  const text = q.trim().toLowerCase();
  const ok = (r: Row) => (!quad || quadOf(r.id) === quad) && (!lvl || (r.nivel && lvOf(r.nivel) === lvl)) && (!text || [r.id, fmtId(r.id), r.tipo, r.estrategia, r.comps].join(' ').toLowerCase().includes(text));
  const shownRows = rows.filter(ok);
  const ordered = view === 'catalog' ? KS.flatMap((k) => shownRows.filter((r) => quadOf(r.id) === k)) : [...shownRows].sort((a, b) => (a.pos ?? 99) - (b.pos ?? 99));
  const cur = rows.find((r) => r.id === selId) ?? ordered[0];
  const at = cur ? ordered.findIndex((r) => r.id === cur.id) : -1;
  const filtered = !!q || !!quad || !!lvl;
  const clear = () => { setQ(''); setQuad(''); setLvl(''); };
  const go = (d: number) => { const n = ordered[at + d]; if (n) setSelId(n.id); };

  const exportMd = () => {
    const a = catalog.length ? `### Listado maestro\n\n| ID | Tipo | Estrategia | Componentes |\n|---|---|---|---|\n${catalog.map((c) => `| ${fmtId(c.id)} | ${c.tipo} | ${c.estrategia} | ${c.comps} |`).join('\n')}\n` : '';
    const b = ranking.length ? `\n### Priorización${sim ? ` (simulación C1 ${w1}% / C2 ${100 - w1}%)` : ''}\n\n| Rank | ID | C1 | C2 | Puntaje | Nivel |\n|---|---|---|---|---|---|\n${rank.map((r) => `| ${r.pos} | ${fmtId(r.id)} | ${r.c1} | ${r.c2} | ${sim ? r.val.toFixed(2) : r.score} | ${r.nivel} |`).join('\n')}\n` : '';
    download('estrategias-tows.md', `## Catálogo y ponderación de estrategias TOWS\n\n${a}${b}`);
  };
  const seg = (on: boolean) => `cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${on ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;
  const chip = (on: boolean) => `cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${on ? 'border-transparent bg-[var(--solid-bg)] text-[var(--solid-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--text)]'}`;

  /* Tarjeta de estrategia (listado y ranking). */
  const Card = ({ r }: { r: Row }) => {
    const on = cur?.id === r.id, c = Q[quadOf(r.id)]?.color ?? 'var(--muted)', [title, rest] = splitTitle(r.estrategia);
    return (
      <button type="button" onClick={() => setSelId(r.id)} aria-pressed={on}
        className={`flex h-full w-full cursor-pointer flex-col gap-2 rounded-2xl border p-3.5 text-left transition-all duration-150 ${on ? 'bg-[var(--panel)] shadow-[var(--shadow-sm)]' : 'bg-[var(--panel)] hover:-translate-y-0.5 hover:border-[var(--line-strong)]'}`}
        style={{ borderColor: on ? c : 'var(--line)', boxShadow: on ? `0 0 0 2px ${tint(c, 30)}` : undefined }}>
        <span className="flex items-center gap-2">
          {r.pos != null && view === 'ranking' && <span className="grid size-6 flex-none place-items-center rounded-full bg-[var(--panel-3)] text-[11px] font-bold tabular-nums">{r.pos}</span>}
          <Id id={r.id} />
          <span className="min-w-0 flex-1 truncate text-[11px] text-[var(--muted)]">{r.tipo || Q[quadOf(r.id)]?.kind}</span>
          {r.nivel && <Niv n={r.nivel} />}
        </span>
        <span className="block text-[14.5px] font-semibold leading-snug"><Hi text={title} q={q} /></span>
        {rest && <span className="line-clamp-2 text-[13px] leading-snug text-[var(--muted)]">{rest}</span>}
        <span className="mt-auto flex items-center gap-2 pt-1">
          <span className="flex flex-wrap gap-1">{factors(r.comps).map((f) => <Fx key={f} f={f} />)}</span>
          {r.score != null && (
            <span className="ml-auto flex w-24 flex-none items-center gap-1.5" title={`Puntaje ${sim ? r.val?.toFixed(2) : r.score}`}>
              <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--panel-3)]"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, ((r.val ?? 0) / max) * 100)}%`, background: LV[lvOf(r.nivel ?? '')].color }} /></span>
              <b className="w-6 text-right font-mono text-[11px] tabular-nums">{sim ? r.val?.toFixed(1) : r.score}</b>
            </span>
          )}
        </span>
      </button>
    );
  };

  /* Matriz impacto × viabilidad: cada estrategia cae en su celda (C2 en X, C1 en Y). */
  const Matrix = () => (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-sm font-bold">Matriz de priorización</h3><span className="text-xs text-[var(--muted)]">Arriba a la derecha: alto impacto y alta viabilidad. Pulsa una estrategia para ver su ficha.</span></div>
      <div className="mt-3 grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2">
        <span className="grid rotate-180 place-items-center text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)] [writing-mode:vertical-rl]">Impacto estratégico (C1)</span>
        <div className="grid grid-cols-5 gap-1.5">
          {[5, 4, 3, 2, 1].flatMap((c1) => [1, 2, 3, 4, 5].map((c2) => {
            const here = shownRows.filter((r) => r.c1 === c1 && r.c2 === c2), sc = c1 * c2, l: Lv = sc >= 15 ? 'alta' : sc >= 8 ? 'media' : 'baja';
            return (
              <div key={`${c1}-${c2}`} className="flex min-h-16 flex-wrap content-start gap-1 rounded-xl border p-1.5" style={{ background: tint(LV[l].color, l === 'baja' ? 6 : l === 'media' ? 10 : 16), borderColor: tint(LV[l].color, 30) }} aria-label={`Impacto ${c1}, viabilidad ${c2}: ${here.length} estrategias`}>
                {here.map((r) => { const on = cur?.id === r.id, c = Q[quadOf(r.id)]?.color ?? 'var(--muted)'; return (
                  <button key={r.id} type="button" onClick={() => setSelId(r.id)} title={r.estrategia} aria-pressed={on} className="cursor-pointer rounded-md px-1 py-0.5 font-mono text-[10.5px] font-bold transition-transform hover:scale-110" style={on ? { background: c, color: 'var(--accent-ink)' } : { background: tint(c, 24), color: c }}>{fmtId(r.id)}</button>); })}
              </div>
            );
          }))}
        </div>
        <span />
        <div className="mt-1.5 grid grid-cols-5 text-center text-[11px] font-semibold tabular-nums text-[var(--muted)]">{[1, 2, 3, 4, 5].map((n) => <span key={n}>{n}</span>)}</div>
        <span />
        <div className="text-center text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">Viabilidad y esfuerzo (C2)</div>
      </div>
    </div>
  );

  const sel = cur ? { r: cur, c: Q[quadOf(cur.id)]?.color ?? 'var(--muted)' } : null;
  return (
    <section id="sec-estrategias" className="tw-iso my-2 scroll-mt-4 space-y-4 text-[var(--text)]" aria-label="Catálogo y ponderación de estrategias TOWS">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Catálogo y ponderación</h2>
          <p className="m-0 mt-1 text-sm text-[var(--muted)]">{total} estrategias ponderadas por impacto (C1) y viabilidad (C2). Las de prioridad alta se hacen primero.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportMd} className="btn ghost sm"><Ico d={I.dl} size={14} />Exportar</button>
          {ranking.length > 0 && <button onClick={() => setDrawer((d) => !d)} aria-expanded={drawer} className="btn ghost sm"><Ico d={I.tune} size={14} />Simulador</button>}
        </div>
      </header>

      {ranking.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([['alta', high], ['media', mid], ['baja', low]] as const).map(([l, n]) => (
            <button key={l} type="button" onClick={() => setLvl(lvl === l ? '' : l)} aria-pressed={lvl === l} className="cursor-pointer rounded-2xl border p-3 text-left transition-colors" style={{ background: tint(LV[l].color, lvl === l ? 18 : 8), borderColor: lvl === l ? LV[l].color : tint(LV[l].color, 30) }}>
              <span className="block font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums leading-none" style={{ color: LV[l].color }}>{n}</span>
              <span className="mt-1 block text-xs font-semibold text-[var(--muted)]">Prioridad {LV[l].name.toLowerCase()}</span>
            </button>
          ))}
          {rank[0] && <button type="button" onClick={() => setSelId(rank[0].id)} className="cursor-pointer rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3 text-left hover:border-[var(--line-strong)]"><span className="block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">Primera en la lista</span><span className="mt-1 flex items-center gap-2"><Id id={rank[0].id} solid /><span className="line-clamp-2 text-[13px] font-semibold leading-snug">{splitTitle(rank[0].estrategia)[0]}</span></span></button>}
        </div>
      )}

      {drawer && ranking.length > 0 && (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <p className="m-0 text-sm text-[var(--muted)]">{sim ? 'Simulación activa: el ranking usa el promedio ponderado de C1 y C2 (escala 1–5).' : 'Mueve un control para probar otro peso. Hoy el puntaje es C1 × C2, como lo calculó el análisis.'}</p>
          <div className="mt-4 grid items-end gap-6 md:grid-cols-2">
            <label className="block text-sm font-semibold">C1 · Impacto estratégico <b className="ml-1 text-[var(--accent)]">{w1}%</b>
              <input type="range" min={10} max={90} step={5} value={w1} onChange={(e) => { setSim(true); setW1(+e.target.value); }} className="mt-2 w-full cursor-pointer accent-[var(--accent)]" /></label>
            <label className="block text-sm font-semibold">C2 · Viabilidad y esfuerzo <b className="ml-1 text-[var(--accent)]">{100 - w1}%</b>
              <input type="range" min={10} max={90} step={5} value={100 - w1} onChange={(e) => { setSim(true); setW1(100 - +e.target.value); }} className="mt-2 w-full cursor-pointer accent-[var(--accent)]" /></label>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--muted)]">
            <span className="font-mono text-xs">{sim ? `Score = C1 × ${(w1 / 100).toFixed(2)} + C2 × ${((100 - w1) / 100).toFixed(2)}` : 'Puntaje = C1 × C2'}</span>
            {sim && <button onClick={() => { setSim(false); setW1(60); }} className="btn ghost sm">Volver al original</button>}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="inline-flex gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vista">
          <button role="tab" aria-selected={view === 'matrix'} disabled={!ranking.length} onClick={() => setView('matrix')} className={seg(view === 'matrix')}>Matriz</button>
          <button role="tab" aria-selected={view === 'catalog'} disabled={!catalog.length} onClick={() => setView('catalog')} className={seg(view === 'catalog')}>Listado</button>
          <button role="tab" aria-selected={view === 'ranking'} disabled={!ranking.length} onClick={() => setView('ranking')} className={seg(view === 'ranking')}>Ranking</button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por cuadrante">
          <button onClick={() => setQuad('')} aria-pressed={!quad} className={chip(!quad)}>Todas</button>
          {KS.map((k) => <button key={k} onClick={() => setQuad(quad === k ? '' : k)} aria-pressed={quad === k} className={chip(quad === k)}><span className="font-mono" style={quad === k ? undefined : { color: Q[k].color }}>{k}</span> {count(k)}</button>)}
        </div>
        <div className="relative ml-auto min-w-[11rem] flex-[1_1_12rem] sm:max-w-xs">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--faint)]"><Ico d={I.search} size={15} /></span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar estrategia" aria-label="Buscar estrategias"
            className="block h-9 w-full rounded-full border border-[var(--line-strong)] bg-[var(--panel)] pl-9 pr-8 text-sm outline-none focus:border-[var(--accent)]" />
          {q && <button onClick={() => setQ('')} aria-label="Borrar búsqueda" className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[var(--faint)] hover:text-[var(--text)]"><Ico d={I.x} size={15} /></button>}
        </div>
        {filtered && <button onClick={clear} className="cursor-pointer text-xs font-semibold text-[var(--accent)] underline">Limpiar ({shownRows.length} de {total})</button>}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          {shownRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--line-strong)] p-10 text-center">
              <p className="m-0 text-sm text-[var(--muted)]">Ninguna estrategia cumple los filtros actuales.</p>
              <button onClick={clear} className="btn ghost sm mt-3">Limpiar filtros</button>
            </div>
          ) : view === 'matrix' ? <Matrix /> : view === 'catalog' ? (
            KS.filter((k) => shownRows.some((c) => quadOf(c.id) === k)).map((k) => (
              <div key={k}>
                <h3 className="m-0 mb-2 flex items-center gap-2 font-[family-name:var(--display)] text-sm font-bold">
                  <span className="rounded-md px-1.5 py-0.5 font-mono text-xs" style={{ background: tint(Q[k].color, 20), color: Q[k].color }}>{k}</span>{Q[k].kind}<span className="text-xs font-semibold text-[var(--muted)]">{shownRows.filter((c) => quadOf(c.id) === k).length}</span>
                </h3>
                <ul className="m-0 grid list-none gap-2.5 p-0 md:grid-cols-2">{shownRows.filter((c) => quadOf(c.id) === k).map((r) => <li key={r.id}><Card r={r} /></li>)}</ul>
              </div>
            ))
          ) : (
            <ol className="m-0 grid list-none gap-2.5 p-0 md:grid-cols-2">{ordered.map((r) => <li key={r.id}><Card r={r} /></li>)}</ol>
          )}
          {view !== 'catalog' && <p className="m-0 text-xs text-[var(--muted)]">Puntaje = C1 impacto × C2 viabilidad. Alta 15–25 · Media 8–14 · Baja 1–7.</p>}
        </div>

        {/* Ficha de la estrategia elegida */}
        {sel && (
          <aside className="min-w-0 rounded-2xl border bg-[var(--panel)] max-xl:order-first xl:sticky xl:top-0" style={{ borderColor: tint(sel.c, 45) }} aria-label="Ficha de la estrategia" aria-live="polite">
            <div className="rounded-t-2xl px-4 py-3" style={{ background: tint(sel.c, 12) }}>
              <span className="flex items-center gap-2"><Id id={sel.r.id} solid /><span className="text-xs font-semibold text-[var(--muted)]">{sel.r.tipo || Q[quadOf(sel.r.id)]?.kind}</span>{sel.r.nivel && <span className="ml-auto"><Niv n={sel.r.nivel} /></span>}</span>
            </div>
            <div className="grid gap-4 p-4" key={sel.r.id}>
              <h3 className="m-0 font-[family-name:var(--display)] text-base font-bold leading-snug">{splitTitle(sel.r.estrategia)[0] || fmtId(sel.r.id)}</h3>
              {splitTitle(sel.r.estrategia)[1] && <p className="m-0 text-[13.5px] leading-relaxed text-[var(--muted)]">{splitTitle(sel.r.estrategia)[1]}</p>}
              {sel.r.c1 != null && sel.r.c2 != null && (
                <div className="grid gap-2.5">
                  {([['Impacto (C1)', sel.r.c1], ['Viabilidad (C2)', sel.r.c2]] as const).map(([l, v]) => (
                    <div key={l}><div className="flex justify-between text-xs font-semibold"><span className="text-[var(--muted)]">{l}</span><span className="tabular-nums">{v} de 5</span></div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${(v / 5) * 100}%`, background: sel.c }} /></div></div>
                  ))}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="rounded-xl bg-[var(--panel-2)] p-2.5"><span className="block text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">{sim ? 'Score simulado' : 'Puntaje'}</span><b className="font-[family-name:var(--display)] text-xl tabular-nums">{sim ? sel.r.val?.toFixed(2) : sel.r.score}</b></div>
                    <div className="rounded-xl bg-[var(--panel-2)] p-2.5"><span className="block text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">Posición</span><b className="font-[family-name:var(--display)] text-xl tabular-nums">{sel.r.pos}<span className="text-sm font-semibold text-[var(--muted)]"> / {rank.length}</span></b></div>
                  </div>
                </div>
              )}
              {factors(sel.r.comps).length > 0 && <div><span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">Nace de</span><div className="flex flex-wrap items-center gap-1.5">{factors(sel.r.comps).map((f, i) => <span key={f} className="flex items-center gap-1.5">{i > 0 && <span className="text-[var(--faint)]">×</span>}<Fx f={f} /></span>)}</div>{sel.r.comps && !/^[FDOA]\d(\s*[×x+,y]\s*[FDOA]\d)*$/i.test(sel.r.comps.trim()) && <p className="m-0 mt-2 text-xs leading-snug text-[var(--muted)]">{sel.r.comps}</p>}</div>}
              <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                <button type="button" className="btn ghost sm" disabled={at <= 0} onClick={() => go(-1)}>← Anterior</button>
                <span className="text-xs font-semibold tabular-nums text-[var(--muted)]">{at + 1} de {ordered.length}</span>
                <button type="button" className="btn ghost sm" disabled={at < 0 || at >= ordered.length - 1} onClick={() => go(1)}>Siguiente →</button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
