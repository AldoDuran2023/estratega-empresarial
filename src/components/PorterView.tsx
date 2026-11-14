import { useEffect, useMemo, useState } from 'react';
import { levelGroup, parsePorter, type PorterForce, type PorterKey } from '../lib/porter';
import { Ico } from './PestelView';
import { ReportBody } from './ReportBody';

const FC: Record<string, { a: string; b: string; short: string }> = {
  rivalidad: { a: 'var(--c-blue)', b: 'var(--c-blue)', short: 'Rivalidad' }, entrantes: { a: 'var(--c-green)', b: 'var(--c-green)', short: 'Nuevos entrantes' },
  proveedores: { a: 'var(--c-amber)', b: 'var(--c-amber)', short: 'Proveedores' }, clientes: { a: 'var(--c-violet)', b: 'var(--c-violet)', short: 'Clientes' }, sustitutos: { a: 'var(--c-red)', b: 'var(--c-red)', short: 'Sustitutos' },
};
const FALLBACK = [FC.rivalidad, FC.entrantes, FC.proveedores, FC.clientes, FC.sustitutos];
const LV: Record<string, string> = { alto: 'var(--danger)', 'medio-alto': 'var(--warn)', medio: 'var(--warn)', 'medio-bajo': 'var(--ok)', bajo: 'var(--ok)' };
const lvKey = (l: string) => { const n = l.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ''); return /medio.?alto/.test(n) ? 'medio-alto' : /medio.?bajo/.test(n) ? 'medio-bajo' : /alto/.test(n) ? 'alto' : /bajo/.test(n) ? 'bajo' : 'medio'; };
const I = {
  pent: 'M12 3 21 9.5 17.5 20h-11L3 9.5 12 3Z', table: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', speed: 'M12 21a9 9 0 1 1 9-9M12 12l4-4M7 17h10', print: 'M7 9V4h10v5M7 17H5v-6h14v6h-2M7 14h10v6H7z',
  check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.5 12.5l2.5 2.5 4.5-5', quote: 'M7 11a3 3 0 1 1 3-3v5a4 4 0 0 1-4 4M17 11a3 3 0 1 1 3-3v5a4 4 0 0 1-4 4', arrow: 'M5 12h14m0 0-6-6m6 6-6 6',
  alert: 'M12 9v4M12 17h.01M10.3 4.5 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z',
};
const colorOf = (f: PorterForce) => FC[f.key] ?? FALLBACK[(f.n - 1) % 5];
/** Texto con los «[Supuesto: verificar]» del analista resaltados como etiqueta, para que no pasen por dato verificado. */
function Pt({ t }: { t: string }) {
  const parts = t.split(/(\[Supuesto[^\]]*\])/i);
  return <>{parts.map((x, i) => (/^\[Supuesto/i.test(x) ? <span key={i} className="mr-1.5 inline-block whitespace-nowrap rounded-full bg-[var(--warn)]/20 px-2 py-0.5 align-middle text-[11px] font-bold uppercase tracking-wide text-[var(--warn)]" title={x.slice(1, -1)}>Supuesto</span> : <span key={i}>{x}</span>))}</>;
}
const atractivo = (avg: number) => (avg <= 25 ? 'Alto' : avg <= 40 ? 'Medio-alto' : avg <= 50 ? 'Medio' : avg <= 65 ? 'Medio-bajo' : 'Bajo');

export function PorterView({ md }: { md: string }) {
  const p = useMemo(() => parsePorter(md), [md]);
  if (!p) return <div className="md"><ReportBody md={md} /></div>;
  return <Inner p={p} />;
}

function Inner({ p }: { p: NonNullable<ReturnType<typeof parsePorter>> }) {
  const { forces } = p;
  const [tab, setTab] = useState<'map' | 'matrix' | 'diag'>('map');
  /* Se abre en la fuerza con más presión: lo más importante primero. */
  const [sel, setSel] = useState(() => forces.reduce((bi, x, i, a) => (x.pressure > a[bi].pressure ? i : bi), 0));
  const [allPts, setAllPts] = useState(false);
  const [ev, setEv] = useState(false);
  useEffect(() => { setAllPts(false); setEv(false); }, [sel]);
  const [flt, setFlt] = useState<'todos' | 'alto' | 'medio' | 'bajo'>('todos');
  const f = forces[sel], fc = colorOf(f);
  const n = forces.length;
  const avg = forces.reduce((s, x) => s + x.pressure, 0) / n;
  const critical = forces.filter((x) => x.pressure >= 70);
  const exposure = critical.length >= 2 ? 'Alta exposición' : critical.length === 1 ? 'Exposición media' : 'Baja exposición';
  const max = forces.reduce((a, b) => (b.pressure > a.pressure ? b : a)), min = forces.reduce((a, b) => (b.pressure < a.pressure ? b : a));
  const horizon = (p.attractiveness + ' ' + forces.map((x) => x.points.join(' ')).join(' ')).match(/20\d\d\s*[-–]\s*20\d\d/)?.[0];
  const go = (d: number) => setSel((s) => (s + d + n) % n);
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const lbl = 'block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500';
  const short = (x: PorterForce) => colorOf(x).short;

  /* pentágono */
  const cx = 250, cy = 250, R = 200;
  const v = (i: number, r = R) => { const a = (-90 + (360 / n) * i) * (Math.PI / 180); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };

  const rows = forces.filter((x) => flt === 'todos' || levelGroup(x.level) === flt);
  const cnt = (g: string) => forces.filter((x) => levelGroup(x.level) === g).length;

  return (
    <section className="tw-iso @container my-2 space-y-3 text-[var(--text)]" aria-label="Cinco fuerzas de Porter">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Cinco fuerzas de Porter</h2>
          {(p.entity || p.industry) && <p className="m-0 mt-1 text-[13px] leading-snug text-[var(--muted)]">{p.entity && <b className="text-[var(--text)]">{p.entity}</b>}{p.entity && p.industry && ' · '}{p.industry}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1">Atractivo: <b style={{ color: 'var(--warn)' }}>{atractivo(avg)}</b></span>
          <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1">Presión: <b style={{ color: critical.length >= 2 ? 'var(--danger)' : critical.length ? 'var(--warn)' : 'var(--ok)' }}>{exposure}</b></span>
          {critical.length > 0 && <span className="rounded-full bg-[var(--danger)]/15 px-2.5 py-1 text-[var(--danger)]">Críticas: {critical.map((x) => `F${x.n} ${short(x)}`).join(' · ')}</span>}
          <button onClick={() => window.print()} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]"><Ico d={I.print} size={14} />Imprimir</button>
        </div>
      </header>

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-stone-200 bg-[var(--panel-3)] p-1" role="tablist" aria-label="Vistas del análisis">
        {([['map', 'Explorador interactivo', I.pent], ['matrix', 'Matriz comparativa', I.table], ['diag', 'Diagnóstico y competidores', I.speed]] as const).map(([k, l, ic]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-all ${tab === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500 hover:text-[var(--text)]'}`}><Ico d={ic} size={16} />{l}</button>
        ))}
      </div>

      {tab === 'map' && (
        <div className="space-y-3" onKeyDown={(e) => { if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } }}>
          {p.attractiveness && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--panel-2)] px-3.5 py-2.5 text-[13px] leading-snug"><span className="line-clamp-2 min-w-0 flex-[1_1_20rem]"><b>Atractivo global: </b>{p.attractiveness}</span>{horizon && <span className="rounded-full border border-stone-300 px-2.5 py-0.5 text-[11px] font-bold">Horizonte {horizon.replace(/\s+/g, '')}</span>}</div>}
          <div className="grid items-start gap-3 @4xl:grid-cols-[23rem_minmax(0,1fr)]">
            <div className={`${card} p-3`}>
              <svg viewBox="0 0 500 500" className="mx-auto block h-auto w-full max-w-[22rem] stroke-none" role="img" aria-label="Pentágono de las cinco fuerzas">
                <defs>{forces.map((x, i) => <linearGradient key={i} id={`pg${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={colorOf(x).a} /><stop offset="1" stopColor={colorOf(x).b} /></linearGradient>)}</defs>
                {forces.map((x, i) => { const [x1, y1] = v(i), [x2, y2] = v(i + 1), [mx, my] = v(i + 0.5, R * 0.6), [bx, by] = v(i + 0.5, R * 1.0), on = i === sel; return (
                  <g key={i} role="button" tabIndex={0} aria-label={`Fuerza ${x.n}: ${x.name}, ${x.level}`} onClick={() => setSel(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel(i)} className="cursor-pointer outline-none" style={{ transformOrigin: `${cx}px ${cy}px`, transform: on ? 'scale(1.045)' : undefined, opacity: on ? 1 : 0.6, transition: 'transform .25s, opacity .25s', filter: on ? 'drop-shadow(0 6px 10px rgba(0,0,0,.3))' : undefined }}>
                    <polygon points={`${cx},${cy} ${x1},${y1} ${x2},${y2}`} fill={`url(#pg${i})`} stroke="var(--accent-ink)" strokeWidth="3" strokeLinejoin="round" />
                    <text x={mx} y={my - 4} textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--accent-ink)" letterSpacing=".3">{short(x).toUpperCase().replace('NUEVOS ', '')}</text>
                    <text x={mx} y={my + 16} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--accent-ink)" opacity=".95">{x.level}</text>
                    <circle cx={bx} cy={by} r="22" fill="var(--accent-ink)" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.25))' }} /><text x={bx} y={by + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill={colorOf(x).b}>F{x.n}</text>
                  </g>); })}
                <circle cx={cx} cy={cy} r="48" fill="var(--head-bg)" />
                <text x={cx} y={cy - 2} textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--accent)" letterSpacing="1">5 FUERZAS</text>
                <text x={cx} y={cy + 16} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--accent-ink)">Toca un sector</text>
              </svg>
              <div className="mt-2 grid grid-cols-5 gap-1 @4xl:hidden" role="group" aria-label="Seleccionar fuerza">
                {forces.map((x, i) => <button key={i} onClick={() => setSel(i)} aria-pressed={i === sel} title={x.name} className={`flex cursor-pointer flex-col items-center rounded-lg border px-1 py-1 text-[11px] font-bold ${i === sel ? 'text-[var(--accent-ink)]' : 'border-stone-200 text-stone-600'}`} style={i === sel ? { background: colorOf(x).b, borderColor: 'transparent' } : undefined}>F{x.n}<span className="max-w-full truncate font-semibold">{short(x)}</span></button>)}
              </div>
            </div>

            <article key={sel} className={`${card} min-w-0 animate-[fadeInSlide_.3s_ease_both] p-4`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid size-10 flex-none place-items-center rounded-xl font-[family-name:var(--display)] text-base font-bold text-[var(--accent-ink)]" style={{ background: `linear-gradient(135deg, ${fc.a}, ${fc.b})` }}>{f.n}</span>
                <div className="min-w-0 flex-1"><span className={lbl}>{f.sector || short(f)}</span><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold leading-tight">{f.name}</h3></div>
                <span className="rounded-full px-2.5 py-1 text-xs font-bold text-[var(--accent-ink)]" style={{ background: LV[lvKey(f.level)] }}>{f.level} · {f.pressure}%</span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--panel-3)]" role="progressbar" aria-valuenow={f.pressure} aria-valuemin={0} aria-valuemax={100} aria-label="Nivel de presión"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${f.pressure}%`, background: `linear-gradient(90deg, ${fc.a}, ${fc.b})` }} /></div>
              <div className="mt-3 rounded-xl bg-[var(--panel-2)] px-3.5 py-2.5"><span className={lbl}>Implicación estratégica</span><p className="m-0 mt-0.5 text-sm font-medium leading-snug">{f.impl}</p></div>
              <h4 className="mb-1.5 mt-3 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Hallazgos clave · {f.points.length}</h4>
              <ul className="m-0 grid list-none gap-1.5 p-0">{(allPts ? f.points : f.points.slice(0, 2)).map((t, i) => <li key={i} className="flex gap-2 text-[13px] leading-snug"><span className="mt-0.5 flex-none" style={{ color: fc.b }}><Ico d={I.check} size={16} /></span><span><Pt t={t} /></span></li>)}</ul>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                {f.points.length > 2 && <button className="cursor-pointer text-xs font-bold hover:underline" style={{ color: fc.b }} aria-expanded={allPts} onClick={() => setAllPts((x) => !x)}>{allPts ? 'Ver menos' : `Ver ${f.points.length - 2} más`}</button>}
                {f.evidence.length > 0 && <button className="cursor-pointer text-xs font-bold hover:underline" style={{ color: fc.b }} aria-expanded={ev} onClick={() => setEv((x) => !x)}>{ev ? 'Ocultar evidencia' : `Evidencia APA 7 (${f.evidence.length})`}</button>}
              </div>
              {ev && <div className="mt-2 flex flex-wrap gap-1.5">{f.evidence.map((e, i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-0.5 text-xs font-semibold"><span className="text-stone-400"><Ico d={I.quote} size={12} /></span>{e}</span>)}</div>}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-200 pt-3">
                <button onClick={() => go(-1)} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-[var(--panel-2)]"><span className="rotate-180"><Ico d={I.arrow} size={14} /></span>Anterior</button>
                <span className="text-xs font-semibold text-stone-500">Fuerza {f.n} de {n} · ← →</span>
                <button onClick={() => go(1)} className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:brightness-110" style={{ background: fc.b }}>Siguiente<Ico d={I.arrow} size={14} c="var(--accent-ink)" /></button>
              </div>
            </article>
          </div>
        </div>
      )}

      {tab === 'matrix' && (
        <div className={`${card} overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 p-4">
            <div className="flex items-center gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Matriz comparativa</h3><span className="rounded-full bg-[var(--panel-3)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-stone-600">APA 7</span></div>
            <div className="inline-flex gap-1 rounded-lg bg-[var(--panel-3)] p-1" role="group" aria-label="Filtro por nivel de presión">{([['todos', `Todos (${n})`], ['alto', `Alto (${cnt('alto')})`], ['medio', `Medio (${cnt('medio')})`], ['bajo', `Bajo (${cnt('bajo')})`]] as const).map(([k, l]) => <button key={k} onClick={() => setFlt(k)} aria-pressed={flt === k} className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${flt === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500'}`}>{l}</button>)}</div>
          </div>
          <div>
            <table className="w-full table-fixed border-collapse break-words text-[13px]">
              <thead><tr className="bg-[var(--panel-2)] text-left">{['Fuerza competitiva', 'Nivel', 'Puntos clave de diagnóstico', 'Evidencia / cita APA 7', `Implicación${p.entity ? ` ${p.entity}` : ''}`].map((h, i) => <th key={h} style={{ width: ['17%', '10%', '30%', '20%', '23%'][i] }} className="px-2.5 py-2 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">{h}</th>)}</tr></thead>
              <tbody>{rows.map((x) => { const c = colorOf(x); return (
                <tr key={x.n} className="group cursor-pointer border-t border-stone-200 align-top transition-colors hover:bg-[var(--panel-2)]" onClick={() => { setSel(x.n - 1); setTab('map'); }} title="Ver en el explorador" style={{ borderLeft: `4px solid ${c.b}` }}>
                  <td className="px-2.5 py-2.5"><div className="flex items-start gap-2.5"><span className="grid size-8 flex-none place-items-center rounded-xl text-sm font-bold text-[var(--accent-ink)]" style={{ background: `linear-gradient(135deg, ${c.a}, ${c.b})` }}>{x.n}</span><span><b className="block leading-snug">{x.name}</b>{x.sector && !x.name.includes(`(${x.sector})`) && <small className="text-xs text-stone-500">{x.sector}</small>}</span></div></td>
                  <td className="px-2.5 py-2.5"><span className="whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-[var(--accent-ink)]" style={{ background: LV[lvKey(x.level)] }}>{x.level}</span></td>
                  <td className="px-2.5 py-2.5"><ul className="m-0 grid list-disc gap-1.5 pl-4">{x.points.map((t, i) => <li key={i} className="leading-snug"><Pt t={t} /></li>)}</ul></td>
                  <td className="px-2.5 py-2.5"><div className="flex flex-wrap gap-1">{x.evidence.map((e, i) => <span key={i} className="rounded-full border border-stone-300 px-2 py-0.5 text-[11px] font-semibold">{e}</span>)}</div></td>
                  <td className="px-2.5 py-2.5 leading-snug">{x.impl}</td>
                </tr>); })}</tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-200 px-4 py-2.5 text-xs font-semibold text-stone-600">{(['bajo', 'medio', 'medio-alto', 'alto'] as const).map((k) => <span key={k} className="flex items-center gap-1.5"><i className="size-2.5 rounded-full" style={{ background: LV[k] }} />{k === 'medio-alto' ? 'Medio-alto' : k[0].toUpperCase() + k.slice(1)}</span>)}<span className="ml-auto text-stone-500">Toca una fila para verla en el explorador.</span></div>
        </div>
      )}

      {tab === 'diag' && (
        <div className="grid gap-4 @3xl:grid-cols-2">
          <div className={`${card} p-4 sm:p-5`}>
            <h3 className="m-0 mb-3 font-[family-name:var(--display)] text-base font-bold">Termómetro de intensidad competitiva</h3>
            <ul className="m-0 grid list-none gap-3 p-0">{forces.map((x) => { const c = colorOf(x); return (
              <li key={x.n}><button onClick={() => { setSel(x.n - 1); setTab('map'); }} className="block w-full cursor-pointer text-left"><div className="mb-1 flex items-center justify-between gap-2 text-sm"><span className="flex items-center gap-2 font-semibold"><i className="size-2.5 rounded-full" style={{ background: c.b }} />F{x.n} · {short(x)}</span><b>{x.pressure}% <span className="font-semibold text-stone-500">· {x.level}</span></b></div><div className="h-2.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${x.pressure}%`, background: `linear-gradient(90deg, ${c.a}, ${c.b})` }} /></div></button></li>); })}</ul>
            <div className="mt-4 grid gap-2 @lg:grid-cols-2"><div className="rounded-xl bg-[var(--danger)]/10 p-3"><span className={lbl}>Mayor amenaza</span><b className="text-sm text-[var(--danger)]">F{max.n} · {short(max)} ({max.pressure}%)</b></div><div className="rounded-xl bg-[var(--ok)]/10 p-3"><span className={lbl}>Mayor ventaja</span><b className="text-sm text-[var(--ok)]">F{min.n} · {short(min)} ({min.pressure}%)</b></div></div>
          </div>
          <div className="space-y-4">
            {p.competitors && (() => {
              const txt = p.competitors.replace(/\[Supuesto[^\]]*\].*$/i, '').trim();
              const name = txt.split('(')[0].trim() || 'Competidor';
              const tags = (txt.match(/\(([^()]*)\)/)?.[1] ?? '').split(/,\s*/).filter((x) => x && !/\d{4}/.test(x) || /reapertura|apertura/i.test(x));
              const cites = txt.match(/\([^()]*\d{4}[^()]*\)/g)?.filter((c) => c.includes(',') && /^\([A-ZÁÉÍÓÚ]/.test(c)) ?? [];
              return (
                <div className={`${card} p-4 sm:p-5`}>
                  <h3 className="m-0 mb-3 font-[family-name:var(--display)] text-base font-bold">Competidores directos auditados</h3>
                  <div className="flex items-start gap-3 rounded-xl bg-[var(--panel-2)] p-3.5">
                    <span className="grid size-11 flex-none place-items-center rounded-xl bg-[var(--head-bg)] font-[family-name:var(--display)] text-lg font-bold text-[var(--head-ink)]">{name.charAt(0)}</span>
                    <div className="min-w-0 flex-1">
                      <b className="font-[family-name:var(--display)] text-base">{name}</b>
                      {tags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1.5">{tags.map((t, i) => <span key={i} className="rounded-full border border-stone-300 px-2.5 py-0.5 text-xs font-semibold capitalize">{t}</span>)}</div>}
                      {cites.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{cites.map((c, i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 text-xs font-semibold"><span className="text-stone-400"><Ico d={I.quote} size={12} /></span>{c}</span>)}</div>}
                    </div>
                  </div>
                </div>
              );
            })()}
            {p.assumptions.length > 0 && <div className="rounded-2xl border border-[var(--warn)]/40 bg-[var(--warn)]/10 p-4"><div className="mb-1.5 flex items-center gap-2 font-[family-name:var(--display)] text-sm font-bold text-[var(--warn)]"><Ico d={I.alert} size={18} />Supuestos a verificar por la dirección estratégica</div><ul className="m-0 grid list-disc gap-1.5 pl-5 text-sm leading-snug">{p.assumptions.map((a, i) => <li key={i}>{a.replace(/^\[Supuesto[^\]]*\]\s*/i, '')}</li>)}</ul></div>}
            <button onClick={() => setTab('map')} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--solid-bg)] px-4 py-2.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"><Ico d={I.pent} size={16} />Ir al explorador pentagonal</button>
          </div>
        </div>
      )}
    </section>
  );
}
export type { PorterKey };
