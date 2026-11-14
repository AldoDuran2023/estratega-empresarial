import { useMemo, useState } from 'react';
import type { StratCat, StratRank } from '../lib/quadrants';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';

type K = 'FO' | 'FA' | 'DO' | 'DA';
const Q: Record<K, { kind: string; label: string; color: string; tint: string }> = {
  FO: { kind: 'Ofensivas', label: 'FO', color: 'var(--accent)', tint: 'color-mix(in srgb, var(--accent) 12%, transparent)' },
  FA: { kind: 'Defensivas', label: 'FA', color: 'var(--accent)', tint: 'color-mix(in srgb, var(--accent) 12%, transparent)' },
  DO: { kind: 'Adaptativas', label: 'DO', color: 'var(--accent)', tint: 'color-mix(in srgb, var(--accent) 14%, transparent)' },
  DA: { kind: 'Supervivencia', label: 'DA', color: 'var(--accent)', tint: 'color-mix(in srgb, var(--accent) 10%, transparent)' },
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
const NIV: Record<string, { c: string; bg: string; pulse?: boolean }> = {
  alta: { c: 'var(--danger)', bg: 'color-mix(in srgb, var(--danger) 12%, transparent)', pulse: true }, media: { c: 'var(--warn)', bg: 'color-mix(in srgb, var(--warn) 15%, transparent)' }, baja: { c: 'var(--ok)', bg: 'color-mix(in srgb, var(--ok) 12%, transparent)' },
};
const nivStyle = (n: string) => NIV[n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, 5)] ?? NIV[n.toLowerCase().slice(0, 5)] ?? { c: 'var(--muted)', bg: 'color-mix(in srgb, var(--faint) 12%, transparent)' };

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

function Comps({ text }: { text: string }) {
  const toks = [...new Set(text.match(/\b[FDOA]\d\b/g) ?? [])];
  if (!toks.length) return <span className="text-sm text-stone-600">{text}</span>;
  const int = toks.filter((t) => /^[FD]/.test(t)), ext = toks.filter((t) => /^[OA]/.test(t));
  const chip = (t: string) => <span key={t} className="rounded-full border border-stone-300 bg-[var(--panel)] px-2 py-0.5 text-xs font-bold text-stone-700">{t}</span>;
  return <span className="flex flex-wrap items-center gap-1.5">{int.map(chip)}{int.length > 0 && ext.length > 0 && <b className="text-stone-500">×</b>}{ext.map(chip)}</span>;
}
const IdBadge = ({ id }: { id: string }) => { const q = Q[quadOf(id)]; return <span className="inline-block rounded-md px-2 py-1 font-mono text-xs font-bold text-white" style={{ background: q?.color ?? 'var(--muted)' }}>{fmtId(id)}</span>; };
const Bar = ({ v, max, c }: { v: number; max: number; c: string }) => <span className="block h-1.5 w-full overflow-hidden rounded-full bg-[var(--panel-3)]"><span className="block h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (v / max) * 100)}%`, background: c }} /></span>;
const Medal = ({ n }: { n: number }) => {
  const c = n === 1 ? 'var(--warn)' : n === 2 ? 'var(--faint)' : n === 3 ? 'var(--warn)' : '';
  return c ? <span className="grid size-8 place-items-center rounded-full font-[family-name:var(--display)] text-sm font-bold text-white shadow-sm" style={{ background: c }}>{n}</span> : <span className="grid size-8 place-items-center font-[family-name:var(--display)] text-sm font-bold text-stone-500">#{n}</span>;
};


function StratCard({ c, r, q, onOpen }: { c: StratCat; r?: { pos: number; val: number; score: number; nivel: string }; q: string; onOpen: () => void }) {
  const [title] = splitTitle(c.estrategia), n = r ? nivStyle(r.nivel) : null;
  return (
    <article tabIndex={0} role="button" onClick={onOpen} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())} title="Ver detalle"
      className="group flex cursor-pointer flex-col gap-1.5 rounded-xl border border-stone-200 bg-[var(--panel)] px-3 py-2.5 shadow-sm outline-none transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
      <div className="flex items-center gap-2">
        <IdBadge id={c.id} />
        {r && n && <span className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-px text-[11px] font-bold" style={{ background: n.bg, color: n.c }}><i className={`size-1.5 rounded-full ${n.pulse ? 'animate-pulse' : ''}`} style={{ background: n.c }} />#{r.pos} · {r.nivel}</span>}
      </div>
      <h4 className="m-0 line-clamp-3 font-[family-name:var(--display)] text-[13.5px] font-bold leading-snug group-hover:text-[var(--accent)]"><Hi text={title} q={q} /></h4>
      <Comps text={c.comps} />
    </article>
  );
}

export function StrategyPortfolio({ catalog, ranking }: { catalog: StratCat[]; ranking: StratRank[] }) {
  const [view, setView] = useState<'catalog' | 'ranking'>(catalog.length ? 'catalog' : 'ranking');
  const [q, setQ] = useState('');
  const [quad, setQuad] = useState<'' | K>('');
  const [sim, setSim] = useState(false);
  const [w1, setW1] = useState(60);
  const [drawer, setDrawer] = useState(false);
  const [prev, setPrev] = useState('');
  const [mode, setMode] = useState<'cards' | 'table'>('cards');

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
  const avg = rank.length ? rank.reduce((s, r) => s + r.val, 0) / rank.length : 0;
  const max = sim ? 5 : 25;
  const filtered = !!q || !!quad;
  const clear = () => { setQ(''); setQuad(''); };

  const exportMd = () => {
    const a = catalog.length ? `### Listado maestro\n\n| ID | Tipo | Estrategia | Componentes |\n|---|---|---|---|\n${catalog.map((c) => `| ${fmtId(c.id)} | ${c.tipo} | ${c.estrategia} | ${c.comps} |`).join('\n')}\n` : '';
    const b = ranking.length ? `\n### Priorización${sim ? ` (simulación C1 ${w1}% / C2 ${100 - w1}%)` : ''}\n\n| Rank | ID | C1 | C2 | Puntaje | Nivel |\n|---|---|---|---|---|---|\n${rank.map((r) => `| ${r.pos} | ${fmtId(r.id)} | ${r.c1} | ${r.c2} | ${sim ? r.val.toFixed(2) : r.score} | ${r.nivel} |`).join('\n')}\n` : '';
    download('estrategias-tows.md', `## Catálogo y ponderación de estrategias TOWS\n\n${a}${b}`);
  };
  const open = prev && (rank.find((r) => r.id === prev) ?? null);
  const openCat = prev ? byId[prev] : undefined;


  return (
    <section id="sec-estrategias" className="tw-iso my-2 scroll-mt-4 space-y-3 text-[var(--text)]" aria-label="Catálogo y ponderación de estrategias TOWS">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-[.1em] text-[var(--accent)]">Portafolio TOWS · priorizado por impacto (C1) y viabilidad (C2)</span>
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Catálogo y ponderación de estrategias</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1">{total} estrategias</span>
          {KS.map((k) => <span key={k} className="rounded-full px-2 py-1 font-bold" style={{ background: Q[k].tint, color: Q[k].color }}>{count(k)} {k}</span>)}
          {ranking.length > 0 && <span className="rounded-full bg-[var(--danger)]/15 px-2.5 py-1 text-[var(--danger)]">{high} de prioridad alta</span>}
          {ranking.length > 0 && <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1">Promedio {avg.toFixed(1)} / {max}</span>}
          <button onClick={exportMd} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]"><Ico d={I.dl} size={14} />Exportar</button>
          {ranking.length > 0 && <button onClick={() => setDrawer((d) => !d)} aria-expanded={drawer} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--solid-bg)] px-3 py-1 text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"><Ico d={I.tune} size={14} />Simulador</button>}
        </div>
      </header>

      {drawer && ranking.length > 0 && (
        <div className="rounded-2xl border border-stone-200 bg-[var(--panel)] p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold">Simulador multicriterio</h3><p className="m-0 mt-1 text-sm text-stone-600">{sim ? 'Simulación activa: el ranking usa el promedio ponderado de C1 y C2 (escala 1–5).' : 'Mueve un control para probar otro peso. Hoy el puntaje es C1 × C2, como lo calculó el análisis.'}</p></div>
            <button onClick={() => { setSim(false); setW1(60); }} disabled={!sim} className="cursor-pointer rounded-lg border border-stone-300 px-3 py-1.5 text-[13px] font-semibold hover:bg-[var(--panel-2)] disabled:cursor-default disabled:opacity-40">Volver al puntaje original</button>
          </div>
          <div className="grid items-center gap-6 md:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm font-semibold">C1 · Impacto estratégico <b className="ml-1 text-[var(--accent)]">{w1}%</b>
              <input type="range" min={10} max={90} step={5} value={w1} onChange={(e) => { setSim(true); setW1(+e.target.value); }} className="mt-2 w-full cursor-pointer accent-[var(--accent)]" /></label>
            <label className="block text-sm font-semibold">C2 · Viabilidad y esfuerzo <b className="ml-1 text-[var(--accent)]">{100 - w1}%</b>
              <input type="range" min={10} max={90} step={5} value={100 - w1} onChange={(e) => { setSim(true); setW1(100 - +e.target.value); }} className="mt-2 w-full cursor-pointer accent-[var(--ok)]" /></label>
            <div className="rounded-xl bg-[var(--head-bg)] p-4 font-mono text-sm text-[var(--head-ink)]"><span className="text-[var(--head-ink)]/70">{sim ? 'Score' : 'Puntaje'} =</span><br />{sim ? `(C1 × ${(w1 / 100).toFixed(2)}) + (C2 × ${((100 - w1) / 100).toFixed(2)})` : 'C1 × C2'}</div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist">
          {([['catalog', 'Listado', total, I.list], ['ranking', 'Ranking', ranking.length ? `Top ${ranking.length}` : '', I.star]] as const).map(([k, l, b, ic]) => (
            <button key={k} role="tab" aria-selected={view === k} disabled={k === 'catalog' ? !catalog.length : !ranking.length} onClick={() => setView(k)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-[family-name:var(--display)] text-[13px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-40 ${view === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500 hover:text-[var(--text)]'}`}>
              <Ico d={ic} size={15} />{l}{b !== '' && <span className="rounded-full bg-[var(--panel-3)] px-1.5 text-[11px]">{b}</span>}
            </button>
          ))}
        </div>
        {(['', ...KS] as const).map((k) => (
          <button key={k || 'all'} onClick={() => setQuad(k)} aria-pressed={quad === k}
            className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${quad === k ? 'border-transparent text-white shadow-md' : 'border-stone-200 bg-[var(--panel)] text-stone-700 hover:-translate-y-px'}`}
            style={quad === k ? { background: k ? Q[k].color : 'var(--text)' } : undefined}>{k ? `${k} (${count(k)})` : 'Todos'}</button>
        ))}
        <div className="relative ml-auto min-w-[12rem] flex-[1_1_14rem] sm:max-w-xs">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400"><Ico d={I.search} size={15} /></span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar estrategia" aria-label="Buscar estrategias"
            className="block w-full rounded-lg border border-stone-300 bg-[var(--panel)] py-1.5 pl-8 pr-8 text-sm outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent)]/15" />
          {q && <button onClick={() => setQ('')} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-stone-400 hover:text-[var(--text)]"><Ico d={I.x} size={15} /></button>}
        </div>
        {filtered && <button onClick={clear} className="cursor-pointer text-xs font-semibold text-[var(--accent)] underline">Limpiar ({shown} de {view === 'catalog' ? catalog.length : ranking.length})</button>}
      </div>

      {shown === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-stone-300 p-10 text-center">
          <span className="text-stone-400"><Ico d={I.empty} size={40} /></span>
          <b className="mt-2 font-[family-name:var(--display)] text-lg">Sin coincidencias</b>
          <p className="m-0 mt-1 text-sm text-stone-600">Ninguna estrategia cumple los filtros actuales.</p>
          <button onClick={clear} className="mt-3 cursor-pointer rounded-lg bg-[var(--solid-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--solid-ink)]">Limpiar filtros</button>
        </div>
      ) : view === 'catalog' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-stone-600">Toca una estrategia para ver su detalle.</span>
            <div className="inline-flex gap-0.5 rounded-lg bg-[var(--panel-3)] p-0.5" role="group" aria-label="Forma de visualización">
              {([['cards', 'Tarjetas'], ['table', 'Tabla']] as const).map(([m, l]) => <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={`cursor-pointer rounded-md px-2.5 py-0.5 text-xs font-semibold ${mode === m ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500'}`}>{l}</button>)}
            </div>
          </div>
          {mode === 'cards' ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {KS.filter((k) => cat.some((c) => quadOf(c.id) === k)).map((k) => (
                <div key={k} className="min-w-0">
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="h-5 w-1 rounded-full" style={{ background: Q[k].color }} />
                    <h3 className="m-0 font-[family-name:var(--display)] text-sm font-bold">{k} · {Q[k].kind}</h3>
                    <span className="rounded-full px-1.5 text-xs font-bold" style={{ background: Q[k].tint, color: Q[k].color }}>{cat.filter((c) => quadOf(c.id) === k).length}</span>
                  </div>
                  <div className="grid gap-2">
                    {cat.filter((c) => quadOf(c.id) === k).map((c) => <StratCard key={c.id} c={c} q={q} r={rank.find((x) => x.id === c.id)} onOpen={() => setPrev(c.id)} />)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm">
              <table className="w-full table-fixed border-collapse text-[13px]">
                <thead><tr className="bg-[var(--panel-2)] text-left">{['ID', 'Estrategia', 'Componentes que la motivan', ''].map((h) => <th key={h} className="sticky top-0 px-3 py-2 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">{h}</th>)}</tr></thead>
                <tbody>{cat.map((c) => {
                  const [title, desc] = splitTitle(c.estrategia);
                  return (
                    <tr key={c.id} onClick={() => setPrev(c.id)} className="group cursor-pointer border-t border-stone-200 align-top transition-colors hover:bg-[var(--panel-2)]">
                      <td className="px-3 py-2"><IdBadge id={c.id} /><span className="mt-1.5 block text-xs font-semibold" style={{ color: Q[quadOf(c.id)]?.color }}>{c.tipo || Q[quadOf(c.id)]?.kind}</span></td>
                      <td className="px-3 py-2"><b className="block font-[family-name:var(--display)] text-sm leading-snug group-hover:text-[var(--accent)]"><Hi text={title} q={q} /></b>{desc && <span className="mt-1 block text-sm leading-relaxed text-stone-600"><Hi text={desc} q={q} /></span>}</td>
                      <td className="px-3 py-2"><Comps text={c.comps} /></td>
                      <td className="px-3 py-2 text-right"><span className="inline-grid size-9 place-items-center rounded-lg border border-stone-200 group-hover:bg-[var(--panel-3)]" title="Vista rápida"><Ico d={I.eye} size={18} /></span></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-[var(--panel)] shadow-sm">
          <table className="w-full table-fixed border-collapse text-[13px]">
            <thead><tr className="bg-[var(--panel-2)] text-left">{['Rank', 'ID', 'Estrategia TOWS', 'C1 · Impacto', 'C2 · Viabilidad', sim ? 'Score' : 'Puntaje', 'Prioridad', ''].map((h) => <th key={h} className="px-3 py-2 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">{h}</th>)}</tr></thead>
            <tbody>{rk.map((r) => {
              const n = nivStyle(r.nivel), c = Q[quadOf(r.id)]?.color ?? 'var(--muted)';
              return (
                <tr key={r.id} className="border-t border-stone-200 transition-colors hover:bg-[var(--panel-2)]">
                  <td className="px-3 py-2"><Medal n={r.pos} /></td>
                  <td className="px-3 py-2"><IdBadge id={r.id} /></td>
                  <td className="px-3 py-2 text-[13px] font-semibold leading-snug">{r.estrategia || '—'}</td>
                  <td className="px-3 py-2"><b className="font-[family-name:var(--display)]">{r.c1}</b><span className="text-xs text-stone-500"> / 5</span><Bar v={r.c1} max={5} c="var(--accent)" /></td>
                  <td className="px-3 py-2"><b className="font-[family-name:var(--display)]">{r.c2}</b><span className="text-xs text-stone-500"> / 5</span><Bar v={r.c2} max={5} c="var(--ok)" /></td>
                  <td className="px-3 py-2"><span className="inline-block rounded-lg px-2.5 py-1 font-mono text-sm font-bold text-white" style={{ background: c }}>{sim ? r.val.toFixed(2) : r.score}</span></td>
                  <td className="px-3 py-2"><span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: n.bg, color: n.c }}><i className={`size-2 rounded-full ${n.pulse ? 'animate-pulse' : ''}`} style={{ background: n.c }} />{r.nivel || '—'}</span></td>
                  <td className="px-3 py-2 text-right"><button onClick={() => setPrev(r.id)} aria-label={`Vista rápida de ${fmtId(r.id)}`} title="Vista rápida" className="grid size-9 cursor-pointer place-items-center rounded-lg border border-stone-200 hover:bg-[var(--panel-3)]"><Ico d={I.eye} size={18} /></button></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}

      <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-stone-600">
        {KS.map((k) => <span key={k} className="flex items-center gap-1.5"><i className="size-3 rounded-full" style={{ background: Q[k].color }} />{k} · {Q[k].kind}</span>)}
        <span className="ml-auto text-stone-500">Nivel de prioridad: Alta 15–25 · Media 8–14 · Baja 1–7 (C1 × C2)</span>
      </footer>

      {prev && (
        <DialogBox label="Vista rápida de la estrategia" width="42rem" onClose={() => setPrev('')}>
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[var(--panel)] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <IdBadge id={prev} />
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: Q[quadOf(prev)]?.color }}>{openCat?.tipo || Q[quadOf(prev)]?.kind}</span>
                <h3 className="m-0 mt-1 font-[family-name:var(--display)] text-xl font-bold leading-snug">{openCat?.estrategia || (open && open.estrategia) || fmtId(prev)}</h3>
              </div>
              <button onClick={() => setPrev('')} aria-label="Cerrar" className="cursor-pointer text-stone-500 hover:text-[var(--text)]"><Ico d={I.x} size={20} /></button>
            </div>
            {open && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                {([['C1 · Impacto', `${open.c1} / 5`], ['C2 · Viabilidad', `${open.c2} / 5`], [sim ? 'Score simulado' : 'Puntaje', sim ? open.val.toFixed(2) : String(open.score)], ['Posición', `#${open.pos} de ${rank.length}`]] as const).map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-[var(--panel-2)] p-3"><small className="block text-[11px] font-bold uppercase tracking-[.08em] text-stone-500">{l}</small><b className="font-[family-name:var(--display)] text-xl">{v}</b></div>
                ))}
              </div>
            )}
            {openCat?.comps && <div className="mt-5"><small className="mb-2 block text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Componentes que la motivan</small><Comps text={openCat.comps} /><p className="m-0 mt-2 text-sm text-stone-600">{openCat.comps}</p></div>}
            {open && <div className="mt-5 flex items-center justify-between rounded-xl p-3" style={{ background: nivStyle(open.nivel).bg }}><small className="text-[11px] font-bold uppercase tracking-[.1em] text-stone-600">Prioridad asignada</small><b className="font-[family-name:var(--display)] text-lg" style={{ color: nivStyle(open.nivel).c }}>{open.nivel || '—'}</b></div>}
          </div>
        </DialogBox>
      )}
    </section>
  );
}
