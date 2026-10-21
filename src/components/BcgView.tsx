import { useMemo, useState } from 'react';
import { parseBcg, type BcgQuad, type BcgRow } from '../lib/bcg';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { ReportBody } from './ReportBody';

const Q: Record<BcgQuad, { title: string; short: string; def: string; act: string; color: string; ink: string; tint: string; icon: string }> = {
  E: { title: 'Estrella', short: 'Estrella', def: 'Alta inversión y alta participación (rentabilidad)', act: 'Invertir', color: '#0096C7', ink: '#0369a1', tint: 'rgba(0,180,216,.12)', icon: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z' },
  I: { title: 'Interrogación', short: 'Interrogante', def: 'Requieren mucha inversión y su participación es baja', act: 'Seleccionar y decidir', color: '#334155', ink: '#334155', tint: 'rgba(51,65,85,.1)', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01' },
  V: { title: 'Vaca', short: 'Vaca', def: 'Generan fondos y utilidades estables', act: 'Mantener y cosechar', color: '#10B981', ink: '#047857', tint: 'rgba(16,185,129,.12)', icon: 'M12 3v18M16 7.5c-.8-1.2-2.2-1.8-4-1.8-2.2 0-3.8 1-3.8 2.7 0 4 8 1.8 8 6 0 1.8-1.7 2.8-4.2 2.8-1.9 0-3.4-.7-4.2-2' },
  P: { title: 'Perros', short: 'Perro', def: 'Baja participación y generan pocos fondos', act: 'Desinvertir', color: '#EF4444', ink: '#B91C1C', tint: 'rgba(239,68,68,.1)', icon: 'M6 6l12 12M18 6 6 18' },
};
const I = { dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01', up: 'M5 12l5 5L20 7', pie: 'M12 3a9 9 0 1 0 9 9h-9V3Z', arrowU: 'M12 19V5m0 0-6 6m6-6 6 6', arrowD: 'M12 5v14m0 0-6-6m6 6 6-6', arrowL: 'M19 12H5m0 0 6-6m-6 6 6 6', arrowR: 'M5 12h14m0 0-6-6m6 6-6 6', check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.5 12.5l2.5 2.5 4.5-5', swap: 'M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3', verified: 'M12 3l2.4 2 3.1-.3.9 3 2.7 1.6-1 2.9 1 2.9-2.7 1.6-.9 3-3.1-.3L12 21l-2.4-2-3.1.3-.9-3L3.9 14.7l1-2.9-1-2.9 2.7-1.6.9-3 3.1.3L12 3Zm-3 9 2.2 2.2L15.5 10', tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6' };

/** Etiqueta «[Supuesto…]» del analista como chip, sin perder el resto del texto. */
function Cell({ t }: { t: string }) {
  const parts = t.split(/(\[Supuesto[^\]]*\])/i).filter(Boolean);
  return <>{parts.map((x, i) => (/^\[Supuesto/i.test(x) ? <span key={i} title={x.slice(1, -1)} className="ml-1.5 inline-block whitespace-nowrap rounded-full bg-[#F59E0B]/20 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-[#B45309]">Supuesto</span> : <span key={i}>{x}</span>))}</>;
}

export function BcgView({ md }: { md: string }) {
  const b = useMemo(() => parseBcg(md), [md]);
  if (!b) return <div className="md"><ReportBody md={md} /></div>;
  return <Inner b={b} />;
}

function Inner({ b }: { b: NonNullable<ReturnType<typeof parseBcg>> }) {
  const { rows } = b;
  const [hot, setHot] = useState('');
  const [focus, setFocus] = useState<BcgQuad | ''>('');
  const [view, setView] = useState<'list' | 'matrix'>('matrix');
  const [sel, setSel] = useState('');
  const [moved, setMoved] = useState<Record<string, BcgQuad>>({});
  /* Cuadrante efectivo: el del análisis, o el que el usuario prueba en el simulador. */
  const eq = (r: BcgRow): BcgQuad | '' => moved[r.name] ?? r.q;
  const of = (q: BcgQuad) => rows.filter((r) => eq(r) === q);
  const selRow = rows.find((r) => r.name === sel);
  const nMoved = Object.keys(moved).length;
  const star = of('E')[0], quest = of('I')[0];
  const classified = rows.filter((r) => eq(r)).length;
  const strat = (r: BcgRow) => (moved[r.name] ? Q[moved[r.name]].act : r.estrategia.replace(/\[Supuesto[^\]]*\]/gi, '').trim());
  const say = (r: BcgRow) => b.verdict.flatMap((p) => p.split(/(?<=[.!?])\s+/)).filter((s) => norm(s).includes(norm(r.name))).join(' ');
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const lbl = 'block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500';

  const exportMd = () => download('matriz-bcg.md', `## Matriz BCG\n\n| Unidad | % de ingresos | Crecimiento del mercado | Cuota relativa | Cuadrante | Estrategia sugerida |\n|---|---|---|---|---|---|\n${rows.map((r) => `| ${r.name} | ${r.ingresos} | ${r.crecimiento} | ${r.cuota} | ${r.cuadrante} | ${r.estrategia} |`).join('\n')}\n\n${b.note}\n\n${b.verdict.join('\n\n')}\n`);

  const renderQuad = (q: BcgQuad, dim: boolean, i: number) => {
    const c = Q[q], us = of(q), on = focus === q, off = !!focus && !on;
    return (
      <div key={q} role="button" tabIndex={0} aria-pressed={on} aria-label={`Cuadrante ${c.title}: ${us.length} unidades`} onClick={() => setFocus(on ? '' : q)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setFocus(on ? '' : q))}
        className={`bcg-in group cursor-pointer rounded-lg bg-[var(--panel)]/95 p-4 outline-none backdrop-blur-sm transition-all duration-300 focus-visible:ring-2 focus-visible:ring-[#0096C7] sm:p-5 ${on ? 'z-10 scale-[1.02] shadow-xl' : off ? 'scale-[.98] opacity-40' : dim ? 'opacity-90 hover:opacity-100 hover:shadow-md' : 'shadow-sm hover:shadow-md'}`} style={{ borderTop: `3px solid ${c.color}`, animationDelay: `${i * 90}ms` }}>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="grid size-9 flex-none place-items-center rounded-lg text-white " style={{ background: c.color }}><Ico d={c.icon} size={18} c="#fff" /></span>
          <b className="flex-1 whitespace-nowrap font-[family-name:var(--display)] text-base">{c.title}</b>
          <span className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider" style={{ background: c.tint, color: c.ink }}>{c.act}</span>
        </div>
        <p className="m-0 mt-2.5 text-[13px] leading-snug text-stone-600">{c.def}</p>
        <div className="mt-3 border-t-2 border-dashed border-stone-200 pt-3">
          {us.length ? <ul className="m-0 grid list-none gap-1.5 p-0">{us.map((u) => (
            <li key={`${u.name}-${q}`} className="bcg-pop">
              <button onClick={(e) => { e.stopPropagation(); setSel(sel === u.name ? '' : u.name); }} onMouseEnter={() => setHot(u.name)} onMouseLeave={() => setHot('')} aria-pressed={sel === u.name}
                className={`flex w-full cursor-pointer items-center gap-2 rounded-lg bg-[var(--panel-2)] px-3 py-2 text-left text-sm ${sel === u.name || hot === u.name ? 'ring-2' : ''}`} style={{ ['--tw-ring-color' as string]: c.color }}>
                <i className="size-2.5 flex-none rounded-full" style={{ background: c.color }} /><b className="font-[family-name:var(--display)]">{u.name}</b>
                {moved[u.name] && <span className="rounded-full bg-[#F59E0B]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#B45309]">simulado</span>}
                <span className="ml-auto text-xs font-semibold text-stone-500">{strat(u) || c.act}</span>
              </button>
              {on && <div className="bcg-pop mt-1.5 grid grid-cols-3 gap-1.5 text-center text-[11px]">{([['Ingresos', u.ingresos], ['Crecim.', u.crecimiento], ['Cuota', u.cuota]] as const).map(([l, v]) => <span key={l} className="rounded-md bg-[var(--panel-3)] px-1.5 py-1"><b className="block text-[10px] uppercase tracking-wide text-stone-500">{l}</b>{v.replace(/\[Supuesto[^\]]*\]/i, '').trim() || '—'}</span>)}</div>}
            </li>))}</ul> : <p className="m-0 text-sm italic text-stone-400">Ninguna unidad —</p>}
        </div>
      </div>
    );
  };

  const AX: Record<BcgQuad, string[]> = { E: ['Crecimiento alto', 'Cuota fuerte'], I: ['Crecimiento alto', 'Cuota débil'], V: ['Crecimiento bajo', 'Cuota fuerte'], P: ['Crecimiento bajo', 'Cuota débil'] };
  const renderRow = (q: BcgQuad, i: number) => {
    const c = Q[q], us = of(q);
    return (
      <div key={q} className="bcg-in grid overflow-hidden rounded-xl border border-stone-200 @md:grid-cols-[minmax(13rem,17rem)_1fr]" style={{ animationDelay: `${i * 70}ms` }}>
        <div className="p-4 text-white" style={{ background: `linear-gradient(135deg, ${c.color}, ${c.ink})` }}>
          <div className="flex items-center gap-2.5"><span className="grid size-9 flex-none place-items-center rounded-lg bg-white/20"><Ico d={c.icon} size={18} c="#fff" /></span><b className="min-w-0 flex-1 font-[family-name:var(--display)] text-base text-white">{c.title}</b></div>
          <span className="mt-2 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">{c.act}</span>
          <p className="m-0 mt-2 text-[13px] leading-snug text-white/90">{c.def}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">{AX[q].map((t) => <span key={t} className="rounded-full bg-black/20 px-2 py-0.5 text-[11px] font-semibold">{t}</span>)}</div>
        </div>
        <div className="p-4" style={{ background: `color-mix(in srgb, ${c.color} 7%, var(--panel))` }}>
          {us.length ? <ul className="m-0 grid list-none gap-2 p-0">{us.map((u) => (
            <li key={`${u.name}-${q}`} className="bcg-pop">
              <button onClick={() => setSel(sel === u.name ? '' : u.name)} onMouseEnter={() => setHot(u.name)} onMouseLeave={() => setHot('')} aria-pressed={sel === u.name}
                className={`w-full cursor-pointer rounded-lg bg-[var(--panel)] p-3 text-left shadow-sm ${sel === u.name || hot === u.name ? 'ring-2' : ''}`} style={{ ['--tw-ring-color' as string]: c.color }}>
                <span className="flex flex-wrap items-center gap-2"><i className="size-2.5 flex-none rounded-full" style={{ background: c.color }} /><b className="font-[family-name:var(--display)] text-[15px]">{u.name}</b>{moved[u.name] && <span className="rounded-full bg-[#F59E0B]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#B45309]">simulado</span>}<span className="ml-auto text-xs font-semibold" style={{ color: c.ink }}>{strat(u) || c.act}</span></span>
                <span className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">{([['Ingresos', u.ingresos], ['Crecim.', u.crecimiento], ['Cuota', u.cuota]] as const).map(([l, v]) => <span key={l} className="rounded-md bg-[var(--panel-2)] px-1.5 py-1"><b className="block text-[10px] uppercase tracking-wide text-stone-500">{l}</b>{v.replace(/\[Supuesto[^\]]*\]/i, '').trim() || '—'}</span>)}</span>
              </button>
            </li>))}</ul> : <p className="m-0 flex h-full min-h-10 items-center text-sm italic text-stone-400">Ninguna unidad —</p>}
        </div>
      </div>
    );
  };

  return (
    <section className="tw-iso @container my-4 space-y-5 text-[var(--text)]" aria-label="Matriz BCG">
      <header className="space-y-3">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-stone-500"><i className="size-2 rounded-full bg-[#0096C7]" />Portafolio estratégico · Boston Consulting Group Matrix</div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-[1_1_24rem]">
            <h2 className="font-[family-name:var(--display)] text-2xl font-bold tracking-tight sm:text-3xl">Matriz BCG: clasificación y balance del portafolio</h2>
            <p className="mt-1 max-w-3xl text-sm text-stone-600">Evaluación de las unidades estratégicas de negocio (UEN) según la tasa de crecimiento del mercado y su cuota relativa frente al mayor competidor.</p>
          </div>
          <button onClick={exportMd} className="flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--solid-bg)] px-4 py-2.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] active:scale-[.98]"><Ico d={I.dl} size={16} />Exportar</button>
        </div>
      </header>

      <div className="grid gap-4 @3xl:grid-cols-[minmax(14rem,18rem)_minmax(0,1fr)] @3xl:items-start">
      <div className="grid grid-cols-1 content-start gap-3">
        {([['E', star], ['I', quest]] as const).map(([q, u]) => { const c = Q[q]; return (
          <div key={q} className={`${card} overflow-hidden`}>
            <div className="h-1" style={{ background: c.color }} />
            <div className="p-4"><div className="flex items-center justify-between gap-2"><span className={lbl}>Unidad {c.short.toLowerCase()}</span><span style={{ color: c.color }}><Ico d={c.icon} size={20} /></span></div>
              <b className="mt-1 block font-[family-name:var(--display)] text-2xl">{u?.name ?? '—'}</b>
              {u ? <><span className="mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider" style={{ background: c.tint, color: c.ink }}>{c.act}</span><p className="m-0 mt-1.5 text-xs text-stone-600">Cuota {u.cuota.replace(/\[Supuesto[^\]]*\]/i, '').trim().toLowerCase() || '—'} · {q === 'E' ? 'alto crecimiento' : 'potencial a definir'}</p></> : <p className="m-0 mt-1.5 text-xs text-stone-500">Sin unidad en este cuadrante.</p>}
            </div>
          </div>); })}
        <div className={`${card} overflow-hidden`}><div className="h-1 bg-[#4edea3]" /><div className="p-4"><div className="flex items-center justify-between gap-2"><span className={lbl}>Balance de cartera</span><span className="text-[#10B981]"><Ico d={I.pie} size={20} /></span></div><b className="mt-1 block font-[family-name:var(--display)] text-2xl">{rows.length} {rows.length === 1 ? 'UEN' : 'UENs'}</b><p className="m-0 mt-1.5 text-xs text-stone-600">Cobertura {Math.round((classified / rows.length) * 100)}%{star ? ` · foco: ${star.name}` : ''}</p></div></div>
      </div>

      <div className={`${card} p-3 sm:p-4`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Clasificación de unidades</h3>
          <div className="inline-flex gap-1 rounded-lg bg-[var(--panel-3)] p-1" role="group" aria-label="Forma de visualización">{([['list', 'Lista'], ['matrix', 'Matriz 2×2']] as const).map(([k, l]) => <button key={k} onClick={() => setView(k)} aria-pressed={view === k} className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold ${view === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500'}`}>{l}</button>)}</div>
        </div>
        {view === 'list' ? <div className="grid gap-3">{(['E', 'I', 'V', 'P'] as BcgQuad[]).map((q, i) => renderRow(q, i))}</div> : (
        <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-2">
          <div className="flex flex-col items-center justify-between py-1 text-[11px] font-bold uppercase tracking-wider text-stone-500">
            <span className="flex flex-col items-center gap-0.5 text-[#0369a1]"><Ico d={I.arrowU} size={14} />Alto</span>
            <span className="hidden items-center gap-1 [writing-mode:vertical-rl] rotate-180 @md:flex"><Ico d={I.swap} size={14} />Crecimiento del mercado</span>
            <span className="flex flex-col items-center gap-0.5"><Ico d={I.arrowD} size={14} />Bajo</span>
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#c2e8ff]/40 p-3 @md:grid-cols-2" style={{ background: 'color-mix(in srgb, #0096C7 10%, var(--panel-2))' }}>
            {renderQuad('E', false, 0)}{renderQuad('I', false, 1)}{renderQuad('V', true, 2)}{renderQuad('P', true, 3)}
          </div>
          <span />
          <div>
            <div className="grid grid-cols-2 text-[11px] font-bold uppercase tracking-wider text-stone-500"><span className="flex items-center gap-1 text-[#0369a1]"><Ico d={I.arrowL} size={14} />Fuerte · &gt; 1</span><span className="flex items-center justify-end gap-1">Débil · &lt; 1<Ico d={I.arrowR} size={14} /></span></div>
            <p className="m-0 mt-1 text-center text-[11px] font-semibold text-stone-500">Participación relativa de la empresa en el mercado</p>
          </div>
        </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-3">
          <span className="text-xs font-semibold text-stone-500">{view === 'matrix' && focus ? `Enfocado: ${Q[focus].title}` : view === 'matrix' ? 'Toca un cuadrante para enfocarlo y una unidad para simular.' : 'Toca una unidad para simular su movimiento a otro cuadrante.'}</span>
          {(focus || nMoved > 0) && <button onClick={() => { setFocus(''); setMoved({}); setSel(''); }} className="ml-auto cursor-pointer rounded-lg border border-stone-300 px-3 py-1 text-xs font-semibold hover:bg-[var(--panel-2)]">Restablecer vista</button>}
        </div>
        {selRow && (
          <div className="bcg-pop mt-3 rounded-xl bg-[var(--panel-2)] p-3.5">
            <div className="flex flex-wrap items-center gap-2"><b className="font-[family-name:var(--display)] text-sm">Simular: llevar «{selRow.name}» a…</b>
              <span className="ml-auto flex flex-wrap gap-1.5">{(['E', 'I', 'V', 'P'] as BcgQuad[]).map((q) => <button key={q} onClick={() => setMoved((m) => { const n = { ...m }; if (q === selRow.q) delete n[selRow.name]; else n[selRow.name] = q; return n; })} aria-pressed={eq(selRow) === q}
                className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition-all ${eq(selRow) === q ? 'text-white shadow-md' : 'bg-[var(--panel)] hover:-translate-y-px'}`} style={eq(selRow) === q ? { background: Q[q].color, borderColor: Q[q].color } : { borderColor: Q[q].color, color: Q[q].ink }}>{Q[q].title}</button>)}</span></div>
            <p className="m-0 mt-2 text-sm leading-snug text-stone-600">{moved[selRow.name] ? <>Con este cambio la estrategia pasaría de <b>{selRow.estrategia.replace(/\[Supuesto[^\]]*\]/gi, '').trim() || '—'}</b> a <b style={{ color: Q[moved[selRow.name]].ink }}>{Q[moved[selRow.name]].act}</b>. Es una prueba: no modifica el análisis.</> : 'Elige un cuadrante para ver cómo cambiaría la estrategia sugerida de esta unidad.'}</p>
          </div>
        )}
      </div>

      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-sm">
            <thead><tr className="bg-[var(--panel-2)] text-left">{['Unidad', '% de ingresos (APA)', 'Crecimiento del mercado (%) (APA)', 'Cuota relativa', 'Cuadrante', 'Estrategia sugerida'].map((h) => <th key={h} className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => { const c = eq(r) ? Q[eq(r) as BcgQuad] : null; return (
              <tr key={r.name} onClick={() => setSel(sel === r.name ? '' : r.name)} onMouseEnter={() => setHot(r.name)} onMouseLeave={() => setHot('')} className={`cursor-pointer border-t border-stone-200 transition-colors ${hot === r.name || sel === r.name ? 'bg-[var(--panel-2)]' : ''}`}>
                <td className="px-3 py-3 font-semibold"><span className="flex items-center gap-2"><i className="size-2.5 flex-none rounded-full" style={{ background: c?.color ?? '#94a3b8' }} />{r.name}</span></td>
                <td className="whitespace-nowrap px-3 py-3 text-stone-600"><Cell t={r.ingresos} /></td>
                <td className="whitespace-nowrap px-3 py-3 text-stone-600"><Cell t={r.crecimiento} /></td>
                <td className="whitespace-nowrap px-3 py-3"><Cell t={r.cuota} /></td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold"><span className="inline-flex items-center gap-1.5">{c && <span style={{ color: c.color }}><Ico d={c.icon} size={15} /></span>}<Cell t={r.cuadrante} /></span></td>
                <td className="px-3 py-3"><span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: c?.tint ?? 'var(--panel-3)', color: c?.ink ?? 'var(--muted)' }}><Ico d={eq(r) === 'E' ? I.trend : I.tune} size={13} />{strat(r) || '—'}</span></td>
              </tr>); })}</tbody>
          </table>
        </div>
      </div>

      {b.note && <div className="flex items-start gap-2.5 rounded-xl bg-[var(--panel-2)] p-3.5 text-sm leading-snug text-stone-600"><span className="mt-0.5 flex-none"><Ico d={I.info} size={18} /></span><span>{b.note}</span></div>}

      {rows.some((r) => eq(r)) && (
        <div className="grid gap-3 @2xl:grid-cols-2">
          {rows.filter((r) => eq(r)).map((r) => { const q = eq(r) as BcgQuad, c = Q[q], sy = moved[r.name] ? '' : say(r); return (
            <article key={r.name} onMouseEnter={() => setHot(r.name)} onMouseLeave={() => setHot('')} className={`${card} bcg-pop p-4 transition-all ${hot === r.name || sel === r.name ? 'shadow-md' : ''}`} style={{ borderLeft: `4px solid ${c.color}` }}>
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider" style={{ background: c.tint, color: c.ink }}>Cuadrante {c.short.toLowerCase()}</span><span className="ml-auto" style={{ color: c.color }}><Ico d={q === 'E' ? I.verified : I.info} size={20} /></span></div>
              <h3 className="m-0 mt-2 font-[family-name:var(--display)] text-lg font-bold">UEN {r.name}</h3>
              <p className="m-0 mt-1.5 text-sm leading-snug text-stone-600">{sy || c.def}</p>
              <div className="mt-3 rounded-lg bg-[var(--panel-2)] p-3"><span className={lbl}>Acción clave</span><p className="m-0 mt-1 flex items-start gap-2 text-sm leading-snug"><span className="mt-0.5 flex-none" style={{ color: c.color }}><Ico d={I.check} size={16} /></span><span><b>{strat(r) || c.act}</b>{q === 'E' ? ': priorizar la inversión para sostener el crecimiento y el liderazgo.' : q === 'I' ? ': evaluar la viabilidad antes de decidir entre expandir o desinvertir.' : q === 'V' ? ': mantener la posición y aprovechar los fondos que genera.' : ': revisar la permanencia de la unidad y evaluar su salida.'}</span></p></div>
            </article>); })}
        </div>
      )}
    </section>
  );
}
