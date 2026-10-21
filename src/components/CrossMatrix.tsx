import { useMemo, useState } from 'react';
import { download } from '../lib/utils';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';

type K = 'FO' | 'FA' | 'DO' | 'DA';
type Item = { id: string; title: string; body: string; refs: string[]; impact?: string; horizon?: string };
type SwotItem = { id: string; text: string };

const Q: Record<K, { name: string; kind: string; badge: string; color: string; ink: string; tint: string; vector: string; icon: string }> = {
  FO: { name: 'Maxi-Maxi', kind: 'Ofensivas', badge: 'Crecimiento', color: '#059669', ink: '#047857', tint: 'rgba(16,185,129,.1)', vector: 'Fortalezas × Oportunidades', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
  FA: { name: 'Maxi-Mini', kind: 'Defensivas', badge: 'Protección', color: '#0096C7', ink: '#0369a1', tint: 'rgba(0,180,216,.1)', vector: 'Fortalezas × Amenazas', icon: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z' },
  DO: { name: 'Mini-Maxi', kind: 'Adaptativas', badge: 'Reorientación', color: '#D97706', ink: '#b45309', tint: 'rgba(245,158,11,.12)', vector: 'Debilidades × Oportunidades', icon: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6' },
  DA: { name: 'Mini-Mini', kind: 'Supervivencia', badge: 'Mitigación de crisis', color: '#DC2626', ink: '#b91c1c', tint: 'rgba(239,68,68,.1)', vector: 'Debilidades × Amenazas', icon: 'M12 9v4M12 17h.01M10.3 4.5 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z' },
};
const AX = {
  O: { name: 'Oportunidades', color: '#0369a1', tint: '#f0f9ff' }, A: { name: 'Amenazas', color: '#dc2626', tint: '#fef2f2' },
  F: { name: 'Fortalezas', color: '#4d7c0f', tint: '#f7fee7' }, D: { name: 'Debilidades', color: '#ea580c', tint: '#fff7ed' },
};

const lines = (raw: string) => raw.split(/<br\s*\/?>/i).map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
const plain = (s: string) => s.replace(/[*_`]/g, '');

/** Cada estrategia empieza en una línea con su ID («FO1. Verbo…»); «Componentes: F1 + O2» y las líneas siguientes pertenecen a esa estrategia. */
function parseItems(raw: string, k: K): Item[] {
  const idRe = /^\s*(FO|FA|DO|DA)\s*[-.]?\s*(\d)\s*[:.)–—-]?\s*/i;
  const groups: { m: RegExpMatchArray | null; text: string; comps: string }[] = [];
  lines(raw).forEach((l) => {
    const t = plain(l), m = t.match(idRe), comp = t.match(/^\s*componentes?\s*:?\s*(.*)$/i);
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
const impactColor = (v?: string) => (/cr[ií]tico/i.test(v ?? '') ? '#DC2626' : /alto/i.test(v ?? '') ? '#F97316' : '#10B981');

function Medal({ l, c }: { l: string; c: string }) {
  return <span className="grid size-9 flex-none place-items-center rounded-full font-[family-name:var(--display)] text-base font-bold text-white" style={{ background: c }}>{l}</span>;
}

/** Encabezado de eje: solo identifica la fila o columna; el detalle de cada factor está en la matriz FODA. */
function AxisHead({ axis, count, hot }: { axis: 'O' | 'A' | 'F' | 'D'; count: number; hot: string }) {
  const a = AX[axis], on = hot.startsWith(axis);
  return (
    <div className={`flex h-full items-center gap-3 rounded-2xl border border-stone-200 border-l-4 bg-[var(--panel)] px-4 py-3 shadow-sm transition-all ${on ? 'scale-[1.02] shadow-md ring-2' : ''}`} style={{ borderLeftColor: a.color, ['--tw-ring-color' as string]: a.color }}>
      <Medal l={axis} c={a.color} />
      <h4 className="m-0 min-w-0 flex-1 font-[family-name:var(--display)] text-lg font-bold" style={{ color: a.color }}>{a.name}</h4>
      {count > 0 && <span className="rounded-full bg-[var(--panel-2)] px-2 py-0.5 text-xs font-bold text-stone-500" title={`${count} factores en la matriz FODA`}>{count}</span>}
    </div>
  );
}

function Initiative({ it, color, lookup, onHot }: { it: Item; color: string; lookup: Record<string, string>; onHot: (r: string) => void }) {
  const internal = it.refs.filter((r) => /^[FD]/.test(r)), external = it.refs.filter((r) => /^[OA]/.test(r));
  const chip = (r: string, i: number) => (
    <span key={i} tabIndex={0} title={lookup[r] ? `${r}: ${lookup[r]}` : r} onMouseEnter={() => onHot(r)} onMouseLeave={() => onHot('')} onFocus={() => onHot(r)} onBlur={() => onHot('')}
      className="cursor-help rounded-full border border-stone-300 bg-[var(--panel)] px-2.5 py-0.5 text-xs font-bold text-stone-700 hover:border-[#0096C7] hover:text-[#0096C7]">{r}</span>
  );
  return (
    <article className="rounded-xl bg-[var(--panel-2)] p-4 transition-colors hover:bg-[var(--panel-3)] sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex-none rounded-md px-2 py-1 font-mono text-xs font-bold text-white" style={{ background: color }}>{it.id}</span>
        <h5 className="m-0 min-w-0 flex-1 font-[family-name:var(--display)] text-base font-bold leading-snug sm:text-[17px]">{it.title}</h5>
      </div>
      {it.body && <div className="mt-2.5 text-[15px] leading-relaxed text-stone-700 [&_p]:m-0"><Markdown text={it.body} /></div>}
      {it.refs.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
          <span className="font-semibold">Combina</span>
          {internal.map(chip)}{internal.length > 0 && external.length > 0 && <span className="font-bold">×</span>}{external.map(chip)}
        </div>
      )}
      {(it.impact || it.horizon) && (
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-stone-200 pt-2.5 text-xs font-bold text-stone-600">
          {it.impact && <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: impactColor(it.impact) }} />Impacto {it.impact.toLowerCase()}</span>}
          {it.horizon && <span>Horizonte {it.horizon}</span>}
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
      <section key={k} className={`flex min-w-0 flex-col rounded-2xl border border-stone-200 border-t-[3px] bg-[var(--panel)] p-4 shadow-sm transition-all duration-300 sm:p-5 ${on ? 'scale-[1.01] ring-2 ring-[#0096C7]' : dim ? 'scale-[.99] opacity-35' : ''}`} style={{ borderTopColor: q.color }}>
        <header className="mb-3 flex flex-wrap items-center gap-2.5">
          <span className="grid size-10 flex-none place-items-center rounded-full" style={{ background: q.tint, color: q.color }}><Ico d={q.icon} size={20} /></span>
          <div className="min-w-0 flex-1">
            <h4 className="m-0 font-[family-name:var(--display)] text-lg font-bold">{k} · {q.name}</h4>
            <small className="text-xs font-semibold text-stone-500">Estrategias {q.kind.toLowerCase()}</small>
          </div>
          <span className="rounded-full px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-wider" style={{ background: q.tint, color: q.ink }}>{q.badge}</span>
          {act === k && <span className="rounded-full bg-[var(--solid-bg)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--solid-ink)]">Posición de la empresa</span>}
        </header>
        <div className="grid flex-1 content-start gap-3">{data[k].map((it, i) => <Initiative key={i} it={it} color={q.color} lookup={lookup} onHot={setHot} />)}</div>
        <footer className="mt-3 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Vector rector · <span style={{ color: q.ink }}>{q.vector}</span></footer>
      </section>
    );
  };

  const exportTows = () => {
    const md = (Object.keys(Q) as K[]).map((k) => `### ${k} · ${Q[k].name} (${Q[k].kind})\n\n${data[k].map((i) => `- **${i.id}** ${i.title}${i.body ? ` — ${i.body}` : ''}`).join('\n')}`).join('\n\n');
    download('matriz-tows.md', `## Matriz cruzada FODA\n\n${md}\n`);
  };

  return (
    <section id="sec-cruzada" className="tw-iso my-6 scroll-mt-4 space-y-6 text-[var(--text)]" aria-label="Matriz cruzada FODA">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0 flex-1" style={{ minWidth: 260 }}>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full border border-[#0096C7]/30 bg-[#00B4D8]/10 px-3 py-1 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#0096C7]">TOWS Strategic Matrix</span>
            <span className="rounded-full border border-stone-300 px-3 py-1 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-600">Intersección ortogonal 2×2</span>
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-emerald-700"><i className="size-2 animate-pulse rounded-full bg-emerald-500" />{total} iniciativas activas</span>
          </div>
          <h2 className="mt-3 font-[family-name:var(--display)] text-3xl font-bold tracking-tight sm:text-4xl">Matriz cruzada FODA</h2>
          <p className="mt-1 max-w-2xl text-sm text-stone-600">Cada estrategia cruza un factor interno (fortaleza o debilidad) con uno externo (oportunidad o amenaza) para definir la respuesta ofensiva, defensiva, adaptativa o de supervivencia.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-2xl border border-stone-200 bg-[var(--panel)] px-4 py-2.5 shadow-sm"><small className="block text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Cuadrante rector</small><b className="font-[family-name:var(--display)] text-lg" style={{ color: Q[lead].color }}>{lead} · {Q[lead].name}</b></div>
          <button onClick={exportTows} className="flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--solid-bg)] px-4 py-2.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] active:scale-[.98]"><Ico d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" size={16} />Exportar TOWS</button>
        </div>
      </header>

      <div className="sticky top-[var(--step-h,0px)] z-20 -mx-1 flex flex-wrap items-center gap-3 bg-[var(--bg)]/90 px-1 py-2 backdrop-blur"><div className="inline-flex flex-wrap gap-1 rounded-xl bg-[var(--panel-3)] p-1" role="group" aria-label="Filtro de estrategias">
        {(['', 'FO', 'FA', 'DO', 'DA'] as const).map((k) => (
          <button key={k || 'all'} onClick={() => setFlt(k)} aria-pressed={flt === k}
            className={`cursor-pointer rounded-lg px-4 py-1.5 font-[family-name:var(--display)] text-[13px] font-semibold transition-all ${flt === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500 hover:text-[var(--text)]'}`}
            style={flt === k && k ? { color: Q[k].color } : undefined}>{k || 'Todos'}</button>
        ))}
      </div><span className="text-xs text-stone-500">Pasa el cursor sobre F1, O2… para ver y resaltar el factor.</span></div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-5">
        {(['F', 'D', 'O', 'A'] as const).map((a) => (
          <div key={a} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-[var(--panel)] p-4 shadow-sm">
            <Medal l={a} c={AX[a].color} />
            <div><small className="block text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">{AX[a].name}</small><b className="font-[family-name:var(--display)] text-xl">{sw[a].length || '—'}</b></div>
          </div>
        ))}
        <div className="col-span-2 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#0369a1] p-4 text-white shadow-md md:col-span-4 lg:col-span-1">
          <div><small className="block text-[11px] font-bold uppercase tracking-[.1em] text-white/70">Estatus general</small><b className="font-[family-name:var(--display)] text-lg text-white">{Q[lead].kind}</b></div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(220px,260px)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="hidden flex-col justify-center rounded-2xl border border-dashed border-stone-300 p-4 lg:flex">
          <small className="block text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Eje X · Externo</small>
          <b className="mb-3 block font-[family-name:var(--display)] text-base">Oportunidades · Amenazas</b>
          <small className="block text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Eje Y · Interno</small>
          <b className="block font-[family-name:var(--display)] text-base">Fortalezas · Debilidades</b>
        </div>
        <div><AxisHead axis="O" count={sw.O.length} hot={hot} /></div>
        <div><AxisHead axis="A" count={sw.A.length} hot={hot} /></div>

        <div><AxisHead axis="F" count={sw.F.length} hot={hot} /></div>
        {quad('FO')}
        {quad('FA')}

        <div><AxisHead axis="D" count={sw.D.length} hot={hot} /></div>
        {quad('DO')}
        {quad('DA')}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-[var(--panel)] p-5 shadow-sm lg:col-span-8">
          <h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold">Balance de iniciativas TOWS</h3>
          <div className="flex h-4 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label="Distribución de iniciativas por tipo de estrategia">
            {(Object.keys(Q) as K[]).map((k) => <span key={k} className="h-full transition-all duration-500" style={{ width: `${pct(k)}%`, background: Q[k].color }} title={`${k} ${pct(k)}%`} />)}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] font-semibold text-stone-600">
            {(Object.keys(Q) as K[]).map((k) => <span key={k} className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: Q[k].color }} />{Q[k].kind} {pct(k)}%</span>)}
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {([['Iniciativas', total], ['Ofensivas FO', data.FO.length], ['Defensivas FA', data.FA.length], ['Adaptativas + supervivencia', data.DO.length + data.DA.length]] as [string, number][]).map(([l, v]) => (
              <div key={l} className="rounded-xl bg-[var(--panel-2)] p-3"><small className="block text-[11px] font-bold uppercase tracking-[.08em] text-stone-500">{l}</small><b className="font-[family-name:var(--display)] text-2xl">{v}</b></div>
            ))}
          </div>
        </div>
        <aside className="rounded-2xl bg-[#131b2e] p-5 text-white shadow-lg lg:col-span-4">
          <small className="block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#7c839b]">Dictamen ejecutivo</small>
          <h3 className="mb-2 mt-1 font-[family-name:var(--display)] text-xl font-bold text-white">{act ? `Posición ${act} · ${Q[act].name}` : `Prioridad ${lead} · ${Q[lead].name}`}</h3>
          <p className="m-0 text-sm leading-relaxed text-white/80">{act ? `La empresa se ubica en el cuadrante de estrategias ${Q[act].kind.toLowerCase()}.` : `El cuadrante con más iniciativas es el de estrategias ${Q[lead].kind.toLowerCase()}.`}</p>
          {data[lead][0] && (
            <div className="mt-4 rounded-xl bg-white/10 p-3">
              <small className="block text-[11px] font-bold uppercase tracking-[.1em] text-[#5dcafd]">Iniciativa prioritaria</small>
              <b className="text-sm text-white"><span className="font-mono">{data[lead][0].id}</span> · {data[lead][0].title}</b>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
