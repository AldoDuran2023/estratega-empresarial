import { useEffect, useMemo, useRef, useState } from 'react';
import { download } from '../lib/utils';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';

type K = 'FO' | 'FA' | 'DO' | 'DA';
type Item = { id: string; title: string; body: string; refs: string[]; impact?: string; horizon?: string };
type SwotItem = { id: string; text: string };

const Q: Record<K, { name: string; kind: string; badge: string; color: string; ink: string; tint: string; vector: string; icon: string }> = {
  FO: { name: 'Maxi-Maxi', kind: 'Ofensivas', badge: 'Crecimiento', color: 'var(--c-green)', ink: 'var(--c-green)', tint: 'color-mix(in srgb, var(--c-green) 10%, transparent)', vector: 'Fortalezas × Oportunidades', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
  FA: { name: 'Maxi-Mini', kind: 'Defensivas', badge: 'Protección', color: 'var(--c-blue)', ink: 'var(--c-blue)', tint: 'color-mix(in srgb, var(--c-blue) 10%, transparent)', vector: 'Fortalezas × Amenazas', icon: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z' },
  DO: { name: 'Mini-Maxi', kind: 'Adaptativas', badge: 'Reorientación', color: 'var(--c-amber)', ink: 'var(--c-amber)', tint: 'color-mix(in srgb, var(--c-amber) 12%, transparent)', vector: 'Debilidades × Oportunidades', icon: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6' },
  DA: { name: 'Mini-Mini', kind: 'Supervivencia', badge: 'Mitigación de crisis', color: 'var(--c-red)', ink: 'var(--c-red)', tint: 'color-mix(in srgb, var(--c-red) 10%, transparent)', vector: 'Debilidades × Amenazas', icon: 'M12 9v4M12 17h.01M10.3 4.5 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z' },
};

const lines = (raw: string) => raw.split(/<br\s*\/?>/i).map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
const plain = (s: string) => s.replace(/[*_`]/g, '');

/** Cada estrategia empieza en una línea con su ID («FO1. Verbo…»); «Componentes: F1 + O2» y las líneas siguientes pertenecen a esa estrategia. */
export function parseItems(raw: string, k: K): Item[] {
  const idRe = /^\s*(FO|FA|DO|DA)\s*[-.]?\s*(\d)\s*[:.)–—-]?\s*/i;
  const groups: { m: RegExpMatchArray | null; text: string; comps: string }[] = [];
  lines(raw).forEach((l) => {
    const t = plain(l), m = t.match(idRe), comp = t.match(/^\s*componentes?\s*:?\s*(.*)$/i);
    if (/^(FO|FA|DO|DA)\s*\([^)]*\)\s*:?\s*$/i.test(t)) return; /* rótulo del cuadrante («FO (Maxi-Maxi)»), no una estrategia */
    if (comp && groups.length) groups[groups.length - 1].comps += ' ' + comp[1];
    else if (m || !groups.length) groups.push({ m, text: m ? t.slice(m[0].length) : t, comps: '' });
    else groups[groups.length - 1].text += ' ' + t;
  });
  return groups.map((g, i) => {
    const refs = [...new Set(((g.text + ' ' + g.comps).match(/\b[FDOA]\d\b/g) ?? []))];
    const rest = g.text.replace(/\(\s*[FDOA]\d[^)]*\)/g, '').replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
    const cut = rest.search(/:|\s(?:para|mediante|aprovechando)\s/);
    const title = cut > 15 ? rest.slice(0, cut).trim() : rest.split(/[.;]/)[0].trim();
    const body = rest.slice(title.length).replace(/^[\s:.;,()×x-]+|[\s:;,(×x-]+$/g, '').trim();
    return {
      id: g.m ? `${g.m[1].toUpperCase()}-${g.m[2]}` : `${k}-${i + 1}`, title, body, refs,
      impact: rest.match(/\bimpacto\s*:?\s*(cr[ií]tico|alto|moderado|medio|bajo)\b/i)?.[1],
      horizon: rest.match(/\bQ[1-4](?:\s*[-–]\s*Q[1-4])?\b/)?.[0],
    };
  });
}
export function parseSwot(raw = ''): SwotItem[] {
  return lines(raw).map((l) => { const t = plain(l); const m = t.match(/^\s*([FDOA]\d)\s*[:.)–—-]?\s*/); return { id: m?.[1] ?? '', text: m ? t.slice(m[0].length) : t }; });
}

const FC: Record<string, { name: string; color: string }> = { F: { name: 'Fortaleza', color: 'var(--c-green)' }, O: { name: 'Oportunidad', color: 'var(--c-blue)' }, D: { name: 'Debilidad', color: 'var(--c-amber)' }, A: { name: 'Amenaza', color: 'var(--c-red)' } };
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
/** Impacto → color de valor: crítico = riesgo/urgencia, alto = atención, moderado = neutro-azul, bajo = apagado. */
const impactColor = (v?: string) => (/cr[ií]tico/i.test(v ?? '') ? 'var(--c-red)' : /alto/i.test(v ?? '') ? 'var(--c-amber)' : /moderado|medio/i.test(v ?? '') ? 'var(--c-blue)' : 'var(--muted)');
const short = (t: string, n = 70) => (t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t);

/** Factores FODA que combina la estrategia: interno (F/D) a la izquierda, externo (O/A) a la derecha. */
function Combines({ refs, lookup }: { refs: string[]; lookup: Record<string, string> }) {
  const known = refs.filter((r) => lookup[r]);
  if (!known.length) return null;
  const inner = known.filter((r) => /^[FD]/.test(r)), outer = known.filter((r) => /^[OA]/.test(r));
  const Card = ({ r }: { r: string }) => { const c = FC[r[0]]; return (
    <li className="rounded-xl border p-3" style={{ borderColor: tint(c.color, 40), background: tint(c.color, 8) }}>
      <span className="flex items-center gap-2"><b className="rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: tint(c.color, 24), color: c.color }}>{r}</b><span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: c.color }}>{c.name}</span></span>
      <span className="mt-1.5 block text-[13px] leading-snug text-[var(--text)]">{lookup[r]}</span>
    </li>); };
  return (
    <div className="grid items-stretch gap-2 md:grid-cols-[1fr_auto_1fr]">
      <ul className="m-0 grid list-none content-start gap-2 p-0">{inner.map((r) => <Card key={r} r={r} />)}</ul>
      {inner.length > 0 && outer.length > 0 && <span className="grid place-items-center text-xl font-light text-[var(--faint)] max-md:py-0.5" aria-hidden="true">×</span>}
      <ul className="m-0 grid list-none content-start gap-2 p-0">{outer.map((r) => <Card key={r} r={r} />)}</ul>
    </div>
  );
}

export function CrossMatrix({ cells, swot, active }: { cells: Record<string, string>; swot?: Record<string, string>; active?: string }) {
  const data = useMemo(() => Object.fromEntries((Object.keys(Q) as K[]).map((k) => [k, parseItems(cells[k] ?? '', k)])) as Record<K, Item[]>, [cells]);
  const sw = useMemo(() => ({ F: parseSwot(swot?.F), D: parseSwot(swot?.D), O: parseSwot(swot?.O), A: parseSwot(swot?.A) }), [swot]);
  const total = (Object.values(data) as Item[][]).reduce((s, a) => s + a.length, 0);
  const act = (active && active in Q ? active : '') as '' | K;
  const lead = act || ((Object.keys(Q) as K[]).sort((a, b) => data[b].length - data[a].length)[0]);
  const [sel, setSel] = useState<K>(lead);
  const [pick, setPick] = useState(0);
  const [qry, setQry] = useState('');
  const [copied, setCopied] = useState(false);
  const detail = useRef<HTMLDivElement>(null);
  const lookup = useMemo(() => Object.fromEntries((['F', 'D', 'O', 'A'] as const).flatMap((a) => sw[a].map((x, i) => [x.id || `${a}${i + 1}`, x.text]))), [sw]);
  const q = Q[sel];
  const needle = qry.trim().toLowerCase();
  const list = useMemo(() => data[sel].map((it, i) => ({ it, i })).filter(({ it }) => !needle || `${it.id} ${it.title} ${it.body}`.toLowerCase().includes(needle)), [data, sel, needle]);
  const cur = data[sel][pick] ?? data[sel][0];
  useEffect(() => { setPick(0); }, [sel]);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 1600); return () => clearTimeout(t); }, [copied]);

  const exportTows = () => {
    const md = (Object.keys(Q) as K[]).map((k) => `### ${k} · ${Q[k].name} (${Q[k].kind})\n\n${data[k].map((i) => `- ${i.id} ${i.title}${i.body ? ` — ${i.body}` : ''}`).join('\n')}`).join('\n\n');
    download('matriz-tows.md', `## Matriz cruzada FODA\n\n${md}\n`);
  };
  const copy = () => { if (!cur) return; navigator.clipboard.writeText(`${cur.id} · ${cur.title}${cur.body ? `\n${cur.body}` : ''}${cur.refs.length ? `\nCombina: ${cur.refs.join(' × ')}` : ''}`).then(() => setCopied(true), () => undefined); };
  const open = (k: K, i = 0) => { setSel(k); setQry(''); requestAnimationFrame(() => { setPick(i); detail.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }); };
  const step = (d: number) => setPick((p) => Math.min(data[sel].length - 1, Math.max(0, p + d)));

  return (
    <section id="sec-cruzada" className="tw-iso my-2 scroll-mt-4 space-y-4 text-[var(--text)]" aria-label="Matriz cruzada FODA">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Matriz cruzada FODA</h2>
          <p className="m-0 mt-1 text-sm text-[var(--muted)]">{total} estrategias que cruzan lo interno (fortalezas, debilidades) con lo externo (oportunidades, amenazas). Elige un cuadrante para ver su detalle.</p>
        </div>
        <button onClick={exportTows} className="btn ghost sm"><Ico d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" size={14} />Exportar</button>
      </header>

      {/* Reparto del catálogo por cuadrante */}
      <div className="flex h-2 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label={(Object.keys(Q) as K[]).map((k) => `${k}: ${data[k].length}`).join(', ')}>
        {(Object.keys(Q) as K[]).map((k) => <i key={k} className="block h-full transition-[flex-grow] duration-300" style={{ flexGrow: data[k].length, background: Q[k].color, opacity: sel === k ? 1 : .45 }} />)}
      </div>

      {/* Matriz TOWS 2×2 con sus ejes */}
      <div className="grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 max-md:grid-cols-1">
        <span className="max-md:hidden" />
        <span className="px-1 text-center text-[11px] font-bold uppercase tracking-[.1em] text-[var(--c-blue)] max-md:hidden">Oportunidades · externo +</span>
        <span className="px-1 text-center text-[11px] font-bold uppercase tracking-[.1em] text-[var(--c-red)] max-md:hidden">Amenazas · externo −</span>
        {(['FO', 'FA', 'DO', 'DA'] as K[]).map((k, n) => {
          const on = sel === k, c = Q[k], items = data[k];
          return (
            <div key={k} className="contents">
              {n % 2 === 0 && <span className={`grid place-items-center text-[11px] font-bold uppercase tracking-[.1em] [writing-mode:vertical-rl] max-md:hidden ${n === 0 ? 'rotate-180 text-[var(--c-green)]' : 'rotate-180 text-[var(--c-amber)]'}`}>{n === 0 ? 'Fortalezas · interno +' : 'Debilidades · interno −'}</span>}
              <button type="button" role="tab" aria-selected={on} onClick={() => open(k)}
                className={`group relative flex min-h-40 cursor-pointer flex-col gap-2 overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 ${on ? 'shadow-[var(--shadow)]' : 'hover:-translate-y-0.5 hover:shadow-[var(--shadow-sm)]'}`}
                style={{ background: tint(c.color, on ? 15 : 7), borderColor: on ? c.color : tint(c.color, 28), boxShadow: on ? `0 0 0 2px ${tint(c.color, 35)}` : undefined }}>
                <span className="flex items-center gap-2.5">
                  <span className="grid size-9 flex-none place-items-center rounded-xl" style={{ background: tint(c.color, 24), color: c.color }}><Ico d={c.icon} size={18} /></span>
                  <span className="min-w-0 flex-1"><b className="block font-[family-name:var(--display)] text-base leading-tight">{c.kind}</b><span className="block text-xs text-[var(--muted)]">{k} · {c.name}</span></span>
                  <span className="font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums leading-none" style={{ color: c.color }}>{items.length}</span>
                </span>
                {act === k && <span className="w-fit rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide" style={{ background: c.color, color: 'var(--accent-ink)' }}>Posición actual</span>}
                <span className="grid gap-1">
                  {items.slice(0, 3).map((it) => <span key={it.id} className="flex items-baseline gap-2 text-[13px] leading-snug"><b className="flex-none font-mono text-[11px]" style={{ color: c.color }}>{it.id}</b><span className="min-w-0 text-[var(--text)]">{short(it.title, 64)}</span></span>)}
                  {items.length > 3 && <span className="text-xs font-semibold text-[var(--muted)]">+{items.length - 3} más</span>}
                  {!items.length && <span className="text-xs text-[var(--muted)]">Sin estrategias.</span>}
                </span>
                <span className="mt-auto pt-1 text-xs font-bold opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" style={{ color: c.color }}>{on ? 'Mostrando abajo' : 'Ver detalle'} →</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Detalle: lista de estrategias + ficha */}
      <div ref={detail} className="scroll-mt-3 overflow-hidden rounded-2xl border bg-[var(--panel)]" style={{ borderColor: tint(q.color, 45) }} aria-label={`${q.kind}: ${q.vector}`}>
        <div className="flex flex-wrap items-center gap-3 px-4 py-3" style={{ background: tint(q.color, 11) }}>
          <span className="grid size-8 place-items-center rounded-lg" style={{ background: tint(q.color, 26), color: q.color }}><Ico d={q.icon} size={16} /></span>
          <div className="min-w-0 flex-1"><b className="block font-[family-name:var(--display)] text-[15px]">{sel} · {q.kind}</b><span className="block text-xs text-[var(--muted)]">{q.vector} · {q.badge}</span></div>
          <label className="flex h-9 min-w-44 flex-1 items-center gap-2 rounded-full border border-[var(--line-strong)] bg-[var(--panel)] px-3 text-sm sm:max-w-64 sm:flex-none">
            <Ico d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3" size={15} />
            <input value={qry} onChange={(e) => setQry(e.target.value)} placeholder="Buscar estrategia" aria-label="Buscar estrategia" className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm outline-none" />
          </label>
        </div>
        <div className="grid md:grid-cols-[minmax(15rem,20rem)_minmax(0,1fr)]">
          <ul className="m-0 max-h-[26rem] list-none overflow-y-auto border-[var(--line)] p-2 md:border-r" role="listbox" aria-label="Estrategias del cuadrante"
            onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); step(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); } }}>
            {list.map(({ it, i }) => { const on = i === pick; return (
              <li key={it.id + i} role="option" aria-selected={on}>
                <button type="button" onClick={() => setPick(i)} className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors ${on ? 'border-transparent' : 'border-transparent hover:bg-[var(--panel-2)]'}`} style={on ? { background: tint(q.color, 14) } : undefined}>
                  <b className="mt-0.5 w-10 flex-none font-mono text-xs" style={{ color: q.color }}>{it.id}</b>
                  <span className="min-w-0 flex-1"><span className={`block text-[13.5px] leading-snug ${on ? 'font-semibold' : 'font-medium'}`}>{short(it.title, 90)}</span>
                    {(it.impact || it.horizon) && <span className="mt-1 flex flex-wrap gap-1">{it.impact && <span className="rounded-full px-1.5 py-px text-[10.5px] font-bold uppercase" style={{ background: tint(impactColor(it.impact), 20), color: impactColor(it.impact) }}>{it.impact}</span>}{it.horizon && <span className="rounded-full bg-[var(--panel-3)] px-1.5 py-px text-[10.5px] font-bold text-[var(--muted)]">{it.horizon}</span>}</span>}
                  </span>
                </button>
              </li>); })}
            {!list.length && <li className="p-4 text-sm text-[var(--muted)]">{needle ? 'Ninguna estrategia coincide con la búsqueda.' : 'Sin estrategias en este cuadrante.'}</li>}
          </ul>
          <article className="min-w-0 p-4 sm:p-5" aria-live="polite">
            {cur ? (
              <div key={cur.id} className="grid animate-[rise_.25s_ease-out] gap-4">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="rounded-lg px-2.5 py-1 font-mono text-sm font-bold" style={{ background: tint(q.color, 22), color: q.color }}>{cur.id}</span>
                  <h3 className="m-0 min-w-0 flex-1 font-[family-name:var(--display)] text-lg font-bold leading-snug">{cur.title}</h3>
                  <button type="button" onClick={copy} className="btn ghost sm" aria-live="polite"><Ico d="M8 8h12v12H8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" size={14} />{copied ? 'Copiado' : 'Copiar'}</button>
                </div>
                {(cur.impact || cur.horizon) && (
                  <div className="flex flex-wrap gap-2 text-xs font-bold">
                    {cur.impact && <span className="rounded-full px-2.5 py-1 uppercase tracking-wide" style={{ background: tint(impactColor(cur.impact), 18), color: impactColor(cur.impact) }}>Impacto {cur.impact}</span>}
                    {cur.horizon && <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1 text-[var(--muted)]">Horizonte {cur.horizon}</span>}
                  </div>
                )}
                {cur.body && <div className="text-[14.5px] leading-relaxed text-[var(--text)] [&_p]:m-0 [&_p+p]:mt-2"><Markdown text={cur.body} /></div>}
                {cur.refs.some((r) => lookup[r]) && <div><span className="mb-2 block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">Combina</span><Combines refs={cur.refs} lookup={lookup} /></div>}
                <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                  <button type="button" className="btn ghost sm" disabled={pick <= 0} onClick={() => step(-1)}>← Anterior</button>
                  <span className="text-xs font-semibold tabular-nums text-[var(--muted)]">{pick + 1} de {data[sel].length}</span>
                  <button type="button" className="btn ghost sm" disabled={pick >= data[sel].length - 1} onClick={() => step(1)}>Siguiente →</button>
                </div>
              </div>
            ) : <p className="m-0 text-sm text-[var(--muted)]">Este cuadrante no tiene estrategias.</p>}
          </article>
        </div>
      </div>
    </section>
  );
}
