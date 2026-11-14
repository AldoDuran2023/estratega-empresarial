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

function Initiative({ it, color, lookup }: { it: Item; color: string; lookup: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const found = it.refs.filter((r) => lookup[r]);
  const more = !!it.body || found.length > 0;
  const meta = [it.refs.length ? it.refs.join(' × ') : '', it.impact ? `impacto ${it.impact.toLowerCase()}` : '', it.horizon ?? ''].filter(Boolean).join(' · ');
  return (
    <li className="border-t border-[var(--line)] first:border-t-0">
      <button type="button" aria-expanded={open} disabled={!more} onClick={() => setOpen((o) => !o)} className="flex w-full enabled:cursor-pointer items-start gap-3 border-0 bg-transparent px-1 py-3 text-left text-inherit enabled:hover:bg-[var(--panel-2)]">
        <span className="mt-0.5 w-11 flex-none font-mono text-xs font-semibold" style={{ color }}>{it.id}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-snug">{it.title}</span>
          {meta && <span className="mt-0.5 block text-xs text-[var(--muted)]">{meta}</span>}
        </span>
        {more && <span className="mt-1 flex-none text-xs text-[var(--muted)]" aria-hidden="true">{open ? 'Ocultar' : 'Ver'}</span>}
      </button>
      {open && more && (
        <div className="grid gap-2 pb-3 pl-[3.75rem] pr-2 text-sm leading-relaxed text-[var(--muted)]">
          {it.body && <div className="[&_p]:m-0"><Markdown text={it.body} /></div>}
          {found.length > 0 && (
            <ul className="m-0 grid list-none gap-1 p-0">
              {found.map((r) => <li key={r} className="flex gap-2"><span className="w-7 flex-none font-mono text-xs">{r}</span><span>{lookup[r]}</span></li>)}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export function CrossMatrix({ cells, swot, active }: { cells: Record<string, string>; swot?: Record<string, string>; active?: string }) {
  const data = useMemo(() => Object.fromEntries((Object.keys(Q) as K[]).map((k) => [k, parseItems(cells[k] ?? '', k)])) as Record<K, Item[]>, [cells]);
  const sw = useMemo(() => ({ F: parseSwot(swot?.F), D: parseSwot(swot?.D), O: parseSwot(swot?.O), A: parseSwot(swot?.A) }), [swot]);
  const total = (Object.values(data) as Item[][]).reduce((s, a) => s + a.length, 0);
  const act = (active && active in Q ? active : '') as '' | K;
  const lead = act || ((Object.keys(Q) as K[]).sort((a, b) => data[b].length - data[a].length)[0]);
  const [sel, setSel] = useState<K>(lead);
  const lookup = useMemo(() => Object.fromEntries((['F', 'D', 'O', 'A'] as const).flatMap((a) => sw[a].map((x, i) => [x.id || `${a}${i + 1}`, x.text]))), [sw]);
  const q = Q[sel];

  const exportTows = () => {
    const md = (Object.keys(Q) as K[]).map((k) => `### ${k} · ${Q[k].name} (${Q[k].kind})\n\n${data[k].map((i) => `- ${i.id} ${i.title}${i.body ? ` — ${i.body}` : ''}`).join('\n')}`).join('\n\n');
    download('matriz-tows.md', `## Matriz cruzada FODA\n\n${md}\n`);
  };

  return (
    <section id="sec-cruzada" className="tw-iso my-2 scroll-mt-4 space-y-5 text-[var(--text)]" aria-label="Matriz cruzada FODA">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-semibold tracking-tight">Matriz cruzada FODA</h2>
          <p className="m-0 mt-1 text-sm text-[var(--muted)]">{total} estrategias que combinan fortalezas y debilidades con oportunidades y amenazas.</p>
        </div>
        <button onClick={exportTows} className="btn ghost sm"><Ico d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" size={14} />Exportar</button>
      </header>

      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Tipo de estrategia">
        {(['FO', 'FA', 'DO', 'DA'] as K[]).map((k) => {
          const on = sel === k, c = Q[k];
          return (
            <button key={k} role="tab" aria-selected={on} onClick={() => setSel(k)}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${on ? 'border-[var(--line-strong)] bg-[var(--panel)]' : 'border-[var(--line)] bg-[var(--panel-2)] hover:bg-[var(--panel)]'}`}>
              <span className="grid size-10 flex-none place-items-center rounded-xl" style={{ background: c.tint, color: c.color }}><Ico d={c.icon} size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[15px] ${on ? 'font-semibold' : 'font-medium'}`}>{c.kind}</span>
                <span className="block truncate text-xs text-[var(--muted)]">{c.vector}</span>
              </span>
              <span className="flex-none text-sm tabular-nums text-[var(--muted)]">{data[k].length}</span>
            </button>
          );
        })}
      </div>

      <section aria-label={`${q.kind}: ${q.vector}`} className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-4 py-2 sm:px-5">
        <p className="m-0 border-b border-[var(--line)] py-3 text-sm text-[var(--muted)]">
          <span style={{ color: q.color }}>{sel} · {q.name}</span>. {q.badge}: {q.vector.toLowerCase()}.{act === sel ? ' Es el cuadrante donde se ubica la empresa.' : ''}
        </p>
        <ul className="m-0 list-none p-0">
          {data[sel].length ? data[sel].map((it, i) => <Initiative key={i} it={it} color={q.color} lookup={lookup} />) : <li className="py-4 text-sm text-[var(--muted)]">Sin estrategias en este cuadrante.</li>}
        </ul>
      </section>
    </section>
  );
}
