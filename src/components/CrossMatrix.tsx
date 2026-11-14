import { useMemo, useState } from 'react';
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
const AX = {
  O: { name: 'Oportunidades', color: 'var(--c-blue)', tint: 'var(--c-blue)' }, A: { name: 'Amenazas', color: 'var(--c-red)', tint: 'var(--c-red)' },
  F: { name: 'Fortalezas', color: 'var(--c-green)', tint: 'var(--c-green)' }, D: { name: 'Debilidades', color: 'var(--c-amber)', tint: 'var(--c-amber)' },
};

const lines = (raw: string) => raw.split(/<br\s*\/?>/i).map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
const plain = (s: string) => s.replace(/[*_`]/g, '');

/** Cada estrategia empieza en una línea con su ID («FO1. Verbo…»); «Componentes: F1 + O2» y las líneas siguientes pertenecen a esa estrategia. */
function parseItems(raw: string, k: K): Item[] {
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
function parseSwot(raw = ''): SwotItem[] {
  return lines(raw).map((l) => { const t = plain(l); const m = t.match(/^\s*([FDOA]\d)\s*[:.)–—-]?\s*/); return { id: m?.[1] ?? '', text: m ? t.slice(m[0].length) : t }; });
}
const impactColor = (v?: string) => (/cr[ií]tico/i.test(v ?? '') ? 'var(--danger)' : /alto/i.test(v ?? '') ? 'var(--warn)' : 'var(--ok)');

/** Encabezado de eje: solo identifica la fila o columna; el detalle de cada factor está en la matriz FODA. */
function AxisHead({ axis, count, hot }: { axis: 'O' | 'A' | 'F' | 'D'; count: number; hot: string }) {
  const a = AX[axis], on = hot.startsWith(axis);
  return (
    <div className={`flex items-center gap-2 rounded-xl border border-stone-200 bg-[var(--panel)] px-3 py-1.5 transition-all ${on ? 'shadow-md ring-2' : ''}`} style={{ ['--tw-ring-color' as string]: a.color }}>
      <span className="grid size-6 flex-none place-items-center rounded-full text-xs font-bold text-[var(--accent-ink)]" style={{ background: a.color }}>{axis}</span>
      <h4 className="m-0 min-w-0 flex-1 truncate font-[family-name:var(--display)] text-sm font-bold" style={{ color: a.color }}>{a.name}</h4>
      {count > 0 && <span className="rounded-full bg-[var(--panel-2)] px-1.5 text-xs font-bold text-stone-500" title={`${count} factores en la matriz FODA`}>{count}</span>}
    </div>
  );
}

function Initiative({ it, color, lookup, onHot }: { it: Item; color: string; lookup: Record<string, string>; onHot: (r: string) => void }) {
  const [open, setOpen] = useState(false);
  const found = it.refs.filter((r) => lookup[r]);
  const more = !!it.body || found.length > 0;
  const internal = it.refs.filter((r) => /^[FD]/.test(r)), external = it.refs.filter((r) => /^[OA]/.test(r));
  const chip = (r: string, i: number) => (
    <span key={i} tabIndex={0} title={lookup[r] ? `${r}: ${lookup[r]}` : r} onMouseEnter={() => onHot(r)} onMouseLeave={() => onHot('')} onFocus={() => onHot(r)} onBlur={() => onHot('')}
      className="cursor-help rounded-full border border-stone-300 bg-[var(--panel)] px-1.5 text-[11px] font-bold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]">{r}</span>
  );
  return (
    <article className="rounded-lg bg-[var(--panel-2)] px-3 py-2 transition-colors hover:bg-[var(--panel-3)]">
      <button type="button" aria-expanded={open} disabled={!more} onClick={() => setOpen((o) => !o)} className="flex w-full enabled:cursor-pointer items-start gap-2.5 border-0 bg-transparent p-0 text-left text-inherit">
        <span className="mt-0.5 flex-none rounded px-1.5 py-px font-mono text-[11px] font-bold text-[var(--accent-ink)]" style={{ background: color }}>{it.id}</span>
        <h5 className={`m-0 min-w-0 flex-1 font-[family-name:var(--display)] text-[13.5px] font-bold leading-snug ${open ? '' : 'line-clamp-2'}`}>{it.title}</h5>
        {more && <span className="flex-none text-xs text-stone-500" aria-hidden="true">{open ? '▴' : '▾'}</span>}
      </button>
      <div className="mt-1 flex flex-wrap items-center gap-1 pl-9 text-[11px] text-stone-500">
        {internal.map(chip)}{internal.length > 0 && external.length > 0 && <span className="font-bold">×</span>}{external.map(chip)}
        {it.impact && <span className="ml-1 flex items-center gap-1 font-bold text-stone-600"><i className="size-2 rounded-full" style={{ background: impactColor(it.impact) }} />{it.impact.toLowerCase()}</span>}
        {it.horizon && <span className="font-bold text-stone-600">{it.horizon}</span>}
      </div>
      {open && more && (
        <div className="mt-1.5 grid gap-1.5 pl-9 text-[13px] leading-snug text-stone-700">
          {it.body && <div className="[&_p]:m-0"><Markdown text={it.body} /></div>}
          {found.length > 0 && (
            <ul className="m-0 grid list-none gap-1 p-0">
              {found.map((r) => <li key={r} className="flex gap-2"><b className="flex-none rounded border border-stone-300 bg-[var(--panel)] px-1.5 text-[11px] leading-5">{r}</b><span>{lookup[r]}</span></li>)}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

export function CrossMatrix({ cells, swot, active }: { cells: Record<string, string>; swot?: Record<string, string>; active?: string }) {
  const [flt, setFlt] = useState<'' | K>('');
  const [hot, setHot] = useState('');
  const data = useMemo(() => Object.fromEntries((Object.keys(Q) as K[]).map((k) => [k, parseItems(cells[k] ?? '', k)])) as Record<K, Item[]>, [cells]);
  const sw = useMemo(() => ({ F: parseSwot(swot?.F), D: parseSwot(swot?.D), O: parseSwot(swot?.O), A: parseSwot(swot?.A) }), [swot]);
  const total = (Object.values(data) as Item[][]).reduce((s, a) => s + a.length, 0);
  const pct = (k: K) => (total ? Math.round((data[k].length / total) * 100) : 0);
  const act = (active && active in Q ? active : '') as '' | K;
  const lead = act || ((Object.keys(Q) as K[]).sort((a, b) => data[b].length - data[a].length)[0]);
  const lookup = useMemo(() => Object.fromEntries((['F', 'D', 'O', 'A'] as const).flatMap((a) => sw[a].map((x, i) => [x.id || `${a}${i + 1}`, x.text]))), [sw]);

  const quad = (k: K) => {
    const q = Q[k], on = flt === k, dim = !!flt && !on;
    return (
      <section key={k} className={`flex min-w-0 flex-col rounded-xl border border-stone-200 bg-[var(--panel)] p-3 shadow-sm transition-all duration-300 ${on ? 'ring-2 ring-[var(--accent)]' : dim ? 'opacity-35' : ''}`}>
        <header className="mb-2 flex flex-wrap items-center gap-2">
          <span className="grid size-8 flex-none place-items-center rounded-full" style={{ background: q.tint, color: q.color }}><Ico d={q.icon} size={18} /></span>
          <div className="min-w-0 flex-1">
            <h4 className="m-0 font-[family-name:var(--display)] text-[15px] font-bold leading-tight">{k} · {q.name}</h4>
            <small className="text-[11px] font-semibold text-stone-500">{q.kind} · {q.vector}</small>
          </div>
                    {act === k && <span className="rounded-full bg-[var(--solid-bg)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--solid-ink)]">Posición de la empresa</span>}
        </header>
        <div className="grid flex-1 content-start gap-1.5">{data[k].map((it, i) => <Initiative key={i} it={it} color={q.color} lookup={lookup} onHot={setHot} />)}</div>
      </section>
    );
  };

  const exportTows = () => {
    const md = (Object.keys(Q) as K[]).map((k) => `### ${k} · ${Q[k].name} (${Q[k].kind})\n\n${data[k].map((i) => `- **${i.id}** ${i.title}${i.body ? ` — ${i.body}` : ''}`).join('\n')}`).join('\n\n');
    download('matriz-tows.md', `## Matriz cruzada FODA\n\n${md}\n`);
  };

  return (
    <section id="sec-cruzada" className="tw-iso my-2 scroll-mt-4 space-y-3 text-[var(--text)]" aria-label="Matriz cruzada FODA">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Matriz cruzada FODA</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1">{total} estrategias</span>
          <span className="rounded-full px-2.5 py-1 font-bold" style={{ background: Q[lead].tint, color: Q[lead].ink }}>Rector: {lead} · {Q[lead].name}</span>
          <div className="inline-flex gap-0.5 rounded-full bg-[var(--panel-3)] p-0.5" role="group" aria-label="Filtro de estrategias">
            {(['', 'FO', 'FA', 'DO', 'DA'] as const).map((k) => (
              <button key={k || 'all'} onClick={() => setFlt(k)} aria-pressed={flt === k} className={`cursor-pointer rounded-full px-2.5 py-0.5 font-bold transition-all ${flt === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500 hover:text-[var(--text)]'}`} style={flt === k && k ? { color: Q[k].color } : undefined}>{k || 'Todos'}</button>
            ))}
          </div>
          <button onClick={exportTows} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]"><Ico d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" size={14} />Exportar</button>
        </div>
      </header>

      <div className="grid gap-2 lg:grid-cols-[11.5rem_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="hidden lg:block" />
        <AxisHead axis="O" count={sw.O.length} hot={hot} />
        <AxisHead axis="A" count={sw.A.length} hot={hot} />

        <div className="hidden lg:block"><AxisHead axis="F" count={sw.F.length} hot={hot} /></div>
        {quad('FO')}
        {quad('FA')}

        <div className="hidden lg:block"><AxisHead axis="D" count={sw.D.length} hot={hot} /></div>
        {quad('DO')}
        {quad('DA')}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-stone-200 bg-[var(--panel)] px-3 py-2 text-xs font-semibold text-stone-600">
        <div className="flex h-2.5 min-w-40 flex-[1_1_12rem] overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label="Distribución de estrategias por tipo">
          {(Object.keys(Q) as K[]).map((k) => <span key={k} className="h-full" style={{ width: `${pct(k)}%`, background: Q[k].color }} title={`${k} ${pct(k)}%`} />)}
        </div>
        {(Object.keys(Q) as K[]).map((k) => <span key={k} className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: Q[k].color }} />{Q[k].kind} {data[k].length}</span>)}
        {data[lead][0] && <span className="ml-auto min-w-0 truncate text-stone-700"><b>Prioritaria:</b> <span className="font-mono">{data[lead][0].id}</span> · {data[lead][0].title}</span>}
      </div>
    </section>
  );
}
