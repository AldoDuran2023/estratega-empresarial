import { useMemo, useState } from 'react';
import { levelGroup, parsePorter, type PorterForce, type PorterKey } from '../lib/porter';
import { Ico } from './PestelView';
import { ReportBody } from './ReportBody';

const FC: Record<string, { a: string; b: string; short: string }> = {
  rivalidad: { a: '#06b6d4', b: '#0284c7', short: 'Rivalidad' }, entrantes: { a: '#10b981', b: '#059669', short: 'Nuevos entrantes' },
  proveedores: { a: '#f59e0b', b: '#d97706', short: 'Proveedores' }, clientes: { a: '#f97316', b: '#ea580c', short: 'Clientes' }, sustitutos: { a: '#ef4444', b: '#dc2626', short: 'Sustitutos' },
};
const FALLBACK = [FC.rivalidad, FC.entrantes, FC.proveedores, FC.clientes, FC.sustitutos];
const LV: Record<string, string> = { alto: '#EF4444', 'medio-alto': '#F97316', medio: '#F59E0B', 'medio-bajo': '#84cc16', bajo: '#10B981' };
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
  return <>{parts.map((x, i) => (/^\[Supuesto/i.test(x) ? <span key={i} className="mr-1.5 inline-block whitespace-nowrap rounded-full bg-[#F59E0B]/20 px-2 py-0.5 align-middle text-[11px] font-bold uppercase tracking-wide text-[#B45309]" title={x.slice(1, -1)}>Supuesto</span> : <span key={i}>{x}</span>))}</>;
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
  const [sel, setSel] = useState(0);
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
    <section className="tw-iso @container my-4 space-y-5 text-[var(--text)]" aria-label="Cinco fuerzas de Porter">
      <header className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-[#0096C7]/30 bg-[#00B4D8]/10 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#0096C7]">Análisis de las 5 fuerzas</span>
          <span className="rounded-full border border-stone-300 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-600">Diagnóstico competitivo de mercado</span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-[1_1_22rem]">
            <h2 className="font-[family-name:var(--display)] text-2xl font-bold tracking-tight sm:text-3xl">Cinco fuerzas de Porter</h2>
            {(p.entity || p.industry) && <p className="mt-1 text-sm text-stone-600">{p.entity && <b className="text-[var(--text)]">{p.entity}</b>}{p.entity && p.industry && ' · '}{p.industry}</p>}
          </div>
          <button onClick={() => window.print()} className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 px-3.5 py-2 font-[family-name:var(--display)] text-[13px] font-semibold hover:bg-[var(--panel-2)]"><Ico d={I.print} size={16} />Imprimir</button>
        </div>
        <div className="grid grid-cols-1 gap-3 @lg:grid-cols-3">
          <div className={`${card} p-3.5`}><span className={lbl}>Atractivo de la industria</span><b className="font-[family-name:var(--display)] text-xl text-[#D97706]">{atractivo(avg)}</b></div>
          <div className={`${card} p-3.5`}><span className={lbl}>Presión neta</span><b className="font-[family-name:var(--display)] text-xl" style={{ color: critical.length >= 2 ? '#DC2626' : critical.length ? '#D97706' : '#059669' }}>{exposure}</b></div>
          <div className={`${card} p-3.5`}><span className={lbl}>Fuerzas críticas</span><b className="font-[family-name:var(--display)] text-base leading-snug">{critical.length ? critical.map((x) => `F${x.n} ${x.sector && x.sector.length <= 12 ? x.sector : short(x)}`).join(' • ') : 'Ninguna'}</b></div>
        </div>
      </header>

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-stone-200 bg-[var(--panel-3)] p-1.5" role="tablist" aria-label="Vistas del análisis">
        {([['map', 'Explorador interactivo', I.pent], ['matrix', 'Matriz comparativa', I.table], ['diag', 'Diagnóstico y competidores', I.speed]] as const).map(([k, l, ic]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-bold transition-all ${tab === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500 hover:text-[var(--text)]'}`}><Ico d={ic} size={16} />{l}</button>
        ))}
      </div>

      {tab === 'map' && (
        <div className="space-y-4" onKeyDown={(e) => { if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } }}>
          {p.attractiveness && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--panel-2)] p-3.5 text-sm leading-snug"><span className="min-w-0 flex-[1_1_20rem]"><b>Atractivo global: </b>{p.attractiveness}</span>{horizon && <span className="rounded-full border border-stone-300 px-2.5 py-0.5 text-[11px] font-bold">Horizonte {horizon.replace(/\s+/g, '')}</span>}</div>}
          <div className="grid gap-4 @4xl:grid-cols-12">
            <div className={`${card} p-4 @4xl:col-span-6`}>
              <div className="mb-1 flex items-center justify-between gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Mapa de fuerzas</h3><span className="text-xs text-stone-500">Toca un sector · o usa ← →</span></div>
              <svg viewBox="0 0 500 500" className="mx-auto block h-auto w-full max-w-[34rem] stroke-none" role="img" aria-label="Pentágono de las cinco fuerzas">
                <defs>{forces.map((x, i) => <linearGradient key={i} id={`pg${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={colorOf(x).a} /><stop offset="1" stopColor={colorOf(x).b} /></linearGradient>)}</defs>
                <circle cx={cx} cy={cy} r={R + 24} fill="none" style={{ stroke: 'var(--line-strong)' }} strokeWidth="1.5" strokeDasharray="4 6" />
                {forces.map((x, i) => { const [x1, y1] = v(i), [x2, y2] = v(i + 1), [mx, my] = v(i + 0.5, R * 0.6), [bx, by] = v(i + 0.5, R * 1.0), on = i === sel; return (
                  <g key={i} role="button" tabIndex={0} aria-label={`Fuerza ${x.n}: ${x.name}`} onClick={() => setSel(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel(i)} className="cursor-pointer outline-none" style={{ transformOrigin: `${cx}px ${cy}px`, transform: on ? 'scale(1.045)' : undefined, opacity: on ? 1 : 0.72, transition: 'transform .25s, opacity .25s', filter: on ? 'drop-shadow(0 6px 10px rgba(0,0,0,.3))' : undefined }}>
                    <polygon points={`${cx},${cy} ${x1},${y1} ${x2},${y2}`} fill={`url(#pg${i})`} stroke="#ffffff" strokeWidth="3" strokeLinejoin="round" />
                    <text x={mx} y={my - 4} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff" letterSpacing=".3">{short(x).toUpperCase().replace('NUEVOS ', '')}</text>
                    <text x={mx} y={my + 16} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff" opacity=".95">{x.level}</text>
                    <circle cx={bx} cy={by} r="21" fill="#fff" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.25))' }} /><text x={bx} y={by + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={colorOf(x).b}>F{x.n}</text>
                  </g>); })}
                <circle cx={cx} cy={cy} r="74" fill="none" stroke="#5dcafd" strokeWidth="1.5" strokeDasharray="5 5" />
                <circle cx={cx} cy={cy} r="62" fill="#131b2e" style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,.4))' }} />
                <text x={cx} y={cy - 12} textAnchor="middle" fontSize="11" fontWeight="800" fill="#5dcafd" letterSpacing="1.5">STRATOS CORE</text>
                <text x={cx} y={cy + 6} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">5 FUERZAS</text>
                <text x={cx} y={cy + 22} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{p.entity || 'PORTER'}</text>
              </svg>
              <div className="mt-2 grid grid-cols-5 gap-1.5" role="group" aria-label="Seleccionar fuerza">
                {forces.map((x, i) => <button key={i} onClick={() => setSel(i)} aria-pressed={i === sel} title={x.name} className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-lg border px-1 py-1.5 text-[11px] font-bold transition-all ${i === sel ? 'text-white shadow-md' : 'border-stone-200 text-stone-600 hover:bg-[var(--panel-2)]'}`} style={i === sel ? { background: `linear-gradient(135deg, ${colorOf(x).a}, ${colorOf(x).b})`, borderColor: 'transparent' } : undefined}><span className="flex items-center gap-1"><i className="size-2 rounded-full" style={{ background: i === sel ? '#fff' : colorOf(x).a }} />F{x.n}</span><span className="max-w-full truncate font-semibold">{short(x)}</span></button>)}
              </div>
            </div>

            <article key={sel} className={`${card} min-w-0 animate-[fadeInSlide_.35s_ease_both] p-4 sm:p-5 @4xl:col-span-6`} style={{ borderTop: `3px solid ${fc.b}` }}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid size-12 flex-none place-items-center rounded-2xl font-[family-name:var(--display)] text-lg font-bold text-white shadow-md" style={{ background: `linear-gradient(135deg, ${fc.a}, ${fc.b})` }}>{f.n}</span>
                <div className="min-w-0 flex-1"><span className={lbl}>{f.sector || short(f)}</span><h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold leading-tight">{f.name}</h3></div>
                <span className="rounded-full px-3 py-1 text-xs font-bold text-white" style={{ background: LV[lvKey(f.level)] }}>{f.level}</span>
              </div>
              <div className="mt-4"><div className="mb-1 flex justify-between text-xs font-semibold text-stone-600"><span>Nivel de presión</span><b>{f.pressure} / 100%</b></div><div className="h-2.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${f.pressure}%`, background: `linear-gradient(90deg, ${fc.a}, ${fc.b})` }} /></div></div>
              <h4 className="mb-2 mt-5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Hallazgos clave</h4>
              <ul className="m-0 grid list-none gap-2 p-0">{f.points.map((t, i) => <li key={i} className="flex gap-2.5 rounded-xl bg-[var(--panel-2)] p-3 text-sm leading-snug"><span className="mt-0.5 flex-none" style={{ color: fc.b }}><Ico d={I.check} size={18} /></span><span><Pt t={t} /></span></li>)}</ul>
              {f.evidence.length > 0 && <><h4 className="mb-2 mt-5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Evidencia (APA 7)</h4><div className="flex flex-wrap gap-1.5">{f.evidence.map((e, i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 text-xs font-semibold"><span className="text-stone-400"><Ico d={I.quote} size={12} /></span>{e}</span>)}</div></>}
              <div className="mt-5 rounded-xl border-l-4 bg-[var(--panel-2)] p-3.5" style={{ borderLeftColor: fc.b }}><span className={lbl}>Implicación estratégica</span><p className="m-0 mt-1 text-sm leading-snug">{f.impl}</p></div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <button onClick={() => go(-1)} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-2 text-[13px] font-semibold hover:bg-[var(--panel-2)]"><span className="rotate-180"><Ico d={I.arrow} size={15} /></span>Anterior</button>
                <span className="text-xs font-semibold text-stone-500">Fuerza {f.n} de {n}</span>
                <button onClick={() => go(1)} className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold text-white hover:brightness-110" style={{ background: fc.b }}>Siguiente<Ico d={I.arrow} size={15} c="#fff" /></button>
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
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] border-collapse text-sm">
              <thead><tr className="bg-[var(--panel-2)] text-left">{['Fuerza competitiva', 'Nivel', 'Puntos clave de diagnóstico', 'Evidencia / cita APA 7', `Implicación${p.entity ? ` ${p.entity}` : ''}`].map((h) => <th key={h} className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">{h}</th>)}</tr></thead>
              <tbody>{rows.map((x) => { const c = colorOf(x); return (
                <tr key={x.n} className="group cursor-pointer border-t border-stone-200 align-top transition-colors hover:bg-[var(--panel-2)]" onClick={() => { setSel(x.n - 1); setTab('map'); }} title="Ver en el explorador" style={{ borderLeft: `4px solid ${c.b}` }}>
                  <td className="px-3 py-3"><div className="flex items-start gap-2.5"><span className="grid size-8 flex-none place-items-center rounded-xl text-sm font-bold text-white" style={{ background: `linear-gradient(135deg, ${c.a}, ${c.b})` }}>{x.n}</span><span><b className="block leading-snug">{x.name}</b>{x.sector && !x.name.includes(`(${x.sector})`) && <small className="text-xs text-stone-500">{x.sector}</small>}</span></div></td>
                  <td className="px-3 py-3"><span className="whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: LV[lvKey(x.level)] }}>{x.level}</span></td>
                  <td className="px-3 py-3"><ul className="m-0 grid list-disc gap-1.5 pl-4">{x.points.map((t, i) => <li key={i} className="leading-snug"><Pt t={t} /></li>)}</ul></td>
                  <td className="px-3 py-3"><div className="flex flex-wrap gap-1">{x.evidence.map((e, i) => <span key={i} className="rounded-full border border-stone-300 px-2 py-0.5 text-[11px] font-semibold">{e}</span>)}</div></td>
                  <td className="px-3 py-3 leading-snug">{x.impl}</td>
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
            <div className="mt-4 grid gap-2 @lg:grid-cols-2"><div className="rounded-xl bg-rose-500/10 p-3"><span className={lbl}>Mayor amenaza</span><b className="text-sm text-[#B91C1C]">F{max.n} · {short(max)} ({max.pressure}%)</b></div><div className="rounded-xl bg-emerald-500/10 p-3"><span className={lbl}>Mayor ventaja</span><b className="text-sm text-[#047857]">F{min.n} · {short(min)} ({min.pressure}%)</b></div></div>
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
                    <span className="grid size-11 flex-none place-items-center rounded-xl bg-[#131b2e] font-[family-name:var(--display)] text-lg font-bold text-white">{name.charAt(0)}</span>
                    <div className="min-w-0 flex-1">
                      <b className="font-[family-name:var(--display)] text-base">{name}</b>
                      {tags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1.5">{tags.map((t, i) => <span key={i} className="rounded-full border border-stone-300 px-2.5 py-0.5 text-xs font-semibold capitalize">{t}</span>)}</div>}
                      {cites.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{cites.map((c, i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 text-xs font-semibold"><span className="text-stone-400"><Ico d={I.quote} size={12} /></span>{c}</span>)}</div>}
                    </div>
                  </div>
                </div>
              );
            })()}
            {p.assumptions.length > 0 && <div className="rounded-2xl border border-amber-300 bg-amber-500/10 p-4"><div className="mb-1.5 flex items-center gap-2 font-[family-name:var(--display)] text-sm font-bold text-[#B45309]"><Ico d={I.alert} size={18} />Supuestos a verificar por la dirección estratégica</div><ul className="m-0 grid list-disc gap-1.5 pl-5 text-sm leading-snug">{p.assumptions.map((a, i) => <li key={i}>{a.replace(/^\[Supuesto[^\]]*\]\s*/i, '')}</li>)}</ul></div>}
            <button onClick={() => setTab('map')} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--solid-bg)] px-4 py-2.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"><Ico d={I.pent} size={16} />Ir al explorador pentagonal</button>
          </div>
        </div>
      )}
    </section>
  );
}
export type { PorterKey };
