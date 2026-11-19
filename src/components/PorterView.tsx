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
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const ATR: Record<string, string> = { Alto: 'var(--c-green)', 'Medio-alto': 'var(--c-green)', Medio: 'var(--c-amber)', 'Medio-bajo': 'var(--c-red)', Bajo: 'var(--c-red)' };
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
  const [attrOpen, setAttrOpen] = useState(false);
  useEffect(() => { setAllPts(false); setEv(false); }, [sel]);
  const [flt, setFlt] = useState<'todos' | 'alto' | 'medio' | 'bajo'>('todos');
  const f = forces[sel], fc = colorOf(f).a;
  const n = forces.length;
  const avg = forces.reduce((s, x) => s + x.pressure, 0) / n;
  const critical = forces.filter((x) => x.pressure >= 70);
  const exposure = critical.length >= 2 ? 'Alta exposición' : critical.length === 1 ? 'Exposición media' : 'Baja exposición';
  const attr = atractivo(avg), attrInk = ATR[attr];
  const max = forces.reduce((a, b) => (b.pressure > a.pressure ? b : a)), min = forces.reduce((a, b) => (b.pressure < a.pressure ? b : a));
  const horizon = (p.attractiveness + ' ' + forces.map((x) => x.points.join(' ')).join(' ')).match(/20\d\d\s*[-–]\s*20\d\d/)?.[0];
  const go = (d: number) => setSel((s) => (s + d + n) % n);
  const card = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)]';
  const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
  const link = 'cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-[var(--accent)] underline underline-offset-2';
  const short = (x: PorterForce) => colorOf(x).short;
  const seg = (on: boolean) => `flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${on ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;
  const hasDiag = !!p.competitors || p.assumptions.length > 0;

  /* radar: un eje por fuerza, radio = presión */
  const size = 320, c0 = size / 2, R = 104;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, k: number) => [c0 + Math.cos(ang(i)) * R * k, c0 + Math.sin(ang(i)) * R * k] as const;
  const poly = (k: (i: number) => number) => forces.map((_, i) => pt(i, k(i)).join(',')).join(' ');

  const rows = forces.filter((x) => flt === 'todos' || levelGroup(x.level) === flt);
  const cnt = (g: string) => forces.filter((x) => levelGroup(x.level) === g).length;
  const open = (i: number) => { setSel(i); setTab('map'); };

  return (
    <section className="tw-iso @container my-0 space-y-3 text-[var(--text)]" aria-label="Cinco fuerzas de Porter">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {(p.entity || p.industry) ? <p className="m-0 text-[13px] leading-snug text-[var(--muted)]">{p.entity && <b className="font-semibold text-[var(--text)]">{p.entity}</b>}{p.entity && p.industry && ' · '}{p.industry}</p> : <span />}
        <button onClick={() => window.print()} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line-strong)] px-3 py-1 text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]"><Ico d={I.print} size={14} />Imprimir</button>
      </div>

      {/* Veredicto global */}
      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border p-3.5" style={{ background: tint(attrInk, 9), borderColor: tint(attrInk, 38) }}>
          <span className={lbl}>Atractivo de la industria</span>
          <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
            <b className="font-[family-name:var(--display)] text-4xl font-extrabold leading-none" style={{ color: attrInk }}>{attr}</b>
            <span className="pb-0.5 text-sm font-semibold text-[var(--muted)]">{exposure}{horizon ? ` · ${horizon.replace(/\s+/g, '')}` : ''}</span>
          </div>
          {p.attractiveness && <>
            <p className={`m-0 mt-2 text-[13px] leading-snug text-[var(--muted)] ${attrOpen ? '' : 'line-clamp-3'}`}>{p.attractiveness}</p>
            {p.attractiveness.length > 200 && <button className={`${link} mt-1`} onClick={() => setAttrOpen((v) => !v)}>{attrOpen ? 'Ver menos' : 'Leer más'}</button>}
          </>}
          <div className="mt-3 grid gap-2 @lg:grid-cols-2">
            <div className="rounded-xl p-2.5" style={{ background: tint('var(--c-red)', 12) }}><span className={lbl}>Mayor presión</span><b className="text-[13px]" style={{ color: 'var(--c-red)' }}>F{max.n} · {short(max)} ({max.pressure}%)</b></div>
            <div className="rounded-xl p-2.5" style={{ background: tint('var(--c-green)', 12) }}><span className={lbl}>Menor presión</span><b className="text-[13px]" style={{ color: 'var(--c-green)' }}>F{min.n} · {short(min)} ({min.pressure}%)</b></div>
          </div>
        </div>
        <div className={`${card} p-3.5`}>
          <span className={lbl}>Presión por fuerza · toca para ver</span>
          <ul className="m-0 mt-2 grid list-none gap-2 p-0">{forces.map((x, i) => { const cc = colorOf(x).a; return (
            <li key={x.n}><button type="button" onClick={() => open(i)} className="block w-full cursor-pointer text-left">
              <span className="mb-1 flex items-center justify-between gap-2 text-[13px]"><span className="flex items-center gap-2 font-semibold"><i className="size-2 rounded-full" style={{ background: cc }} />F{x.n} · {short(x)}</span><span className="text-[var(--muted)]"><b className="text-[var(--text)]">{x.pressure}%</b> · {x.level}</span></span>
              <span className="block h-2 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${x.pressure}%`, background: LV[lvKey(x.level)] }} /></span>
            </button></li>); })}</ul>
        </div>
      </div>

      <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas del análisis">
        {([['map', 'Explorador', I.pent], ['matrix', 'Matriz comparativa', I.table], ...(hasDiag ? [['diag', 'Competidores y supuestos', I.speed]] : [])] as [typeof tab, string, string][]).map(([k, l, ic]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={seg(tab === k)}><Ico d={ic} size={15} />{l}</button>
        ))}
      </div>

      {tab === 'map' && (
        <div className="grid items-start gap-3 @3xl:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]" onKeyDown={(e) => { if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } }}>
          <figure className={`${card} m-0 p-3`}>
            <svg viewBox={`-70 0 ${size + 140} ${size}`} role="img" aria-label="Presión de cada una de las cinco fuerzas" className="mx-auto block w-full max-w-[320px]" style={{ height: 'auto', stroke: 'none' }}>
              {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={poly(() => k)} fill="none" stroke="var(--line)" strokeWidth={k === 1 ? 1.5 : 1} strokeDasharray={k === 1 ? undefined : '3 3'} />)}
              {forces.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c0} y1={c0} x2={x} y2={y} stroke="var(--line)" />; })}
              <polygon points={poly((i) => forces[i].pressure / 100)} fill="var(--accent)" fillOpacity={0.22} stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
              {forces.map((x, i) => {
                const [px, py] = pt(i, x.pressure / 100), [lx, ly] = pt(i, 1.22);
                const anchor = Math.abs(lx - c0) < 6 ? 'middle' : lx > c0 ? 'start' : 'end';
                const on = i === sel, cc = colorOf(x).a;
                return (
                  <g key={i} className="cursor-pointer outline-none" role="button" tabIndex={0} aria-label={`Fuerza ${x.n}: ${x.name}, ${x.level}`} onClick={() => setSel(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel(i)}>
                    <circle cx={px} cy={py} r={on ? 7 : 5} fill={cc} stroke={cc} strokeWidth={2} />
                    <text x={lx} y={ly - 2} textAnchor={anchor} fontSize={11} fontWeight={on ? 700 : 600} fill={cc}>F{x.n} · {short(x).replace('Nuevos ', '')}</text>
                    <text x={lx} y={ly + 11} textAnchor={anchor} fontSize={10} fill="var(--muted)">{x.pressure}%</text>
                  </g>);
              })}
            </svg>
            <figcaption className="mt-1 text-center text-xs text-[var(--muted)]">Radio = presión competitiva. Usa ← → para recorrer las fuerzas.</figcaption>
          </figure>

          <article key={sel} className={`${card} min-w-0 animate-[fadeInSlide_.3s_ease_both] p-3.5`}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-10 flex-none place-items-center rounded-xl font-[family-name:var(--display)] text-base font-bold" style={{ background: tint(fc, 18), color: fc }}>F{f.n}</span>
              <div className="min-w-0 flex-1"><span className={lbl}>{f.sector || short(f)}</span><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold leading-tight">{f.name}</h3></div>
              <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: tint(LV[lvKey(f.level)], 16), color: LV[lvKey(f.level)] }}><i className="size-1.5 rounded-full" style={{ background: 'currentColor' }} />{f.level} · {f.pressure}%</span>
            </div>
            <div className="mt-3 rounded-xl bg-[var(--panel-2)] px-3.5 py-2.5"><span className={lbl}>Implicación estratégica</span><p className="m-0 mt-0.5 text-sm leading-snug">{f.impl}</p></div>
            <span className={`${lbl} mb-1.5 mt-3`}>Hallazgos clave · {f.points.length}</span>
            <ul className="m-0 grid list-none gap-1.5 p-0">{(allPts ? f.points : f.points.slice(0, 2)).map((t, i) => <li key={i} className="flex gap-2 text-[13px] leading-snug text-[var(--muted)]"><span className="mt-0.5 flex-none" style={{ color: fc }}><Ico d={I.check} size={16} /></span><span><Pt t={t} /></span></li>)}</ul>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              {f.points.length > 2 && <button className={link} aria-expanded={allPts} onClick={() => setAllPts((x) => !x)}>{allPts ? 'Ver menos' : `Ver ${f.points.length - 2} más`}</button>}
              {f.evidence.length > 0 && <button className={link} aria-expanded={ev} onClick={() => setEv((x) => !x)}>{ev ? 'Ocultar evidencia' : `Evidencia APA 7 (${f.evidence.length})`}</button>}
            </div>
            {ev && <div className="mt-2 flex flex-wrap gap-1.5">{f.evidence.map((e, i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-strong)] px-2.5 py-0.5 text-xs text-[var(--muted)]"><Ico d={I.quote} size={12} />{e}</span>)}</div>}
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
              <button onClick={() => go(-1)} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--line-strong)] px-2.5 py-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]"><span className="rotate-180"><Ico d={I.arrow} size={14} /></span>Anterior</button>
              <span className="text-xs text-[var(--muted)]">Fuerza {f.n} de {n}</span>
              <button onClick={() => go(1)} className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--solid-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]">Siguiente<Ico d={I.arrow} size={14} c="currentColor" /></button>
            </div>
          </article>
        </div>
      )}

      {tab === 'matrix' && (
        <div className={`${card} overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] p-3.5">
            <div className="flex items-center gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Matriz comparativa</h3><span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">APA 7</span></div>
            <div className="inline-flex gap-0.5 rounded-lg bg-[var(--panel-3)] p-0.5" role="group" aria-label="Filtro por nivel de presión">{([['todos', `Todos (${n})`], ['alto', `Alto (${cnt('alto')})`], ['medio', `Medio (${cnt('medio')})`], ['bajo', `Bajo (${cnt('bajo')})`]] as const).map(([k, l]) => <button key={k} onClick={() => setFlt(k)} aria-pressed={flt === k} className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${flt === k ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)]'}`}>{l}</button>)}</div>
          </div>
          <div className="custom-scrollbar overflow-x-auto"><table className="w-full min-w-[52rem] table-fixed border-collapse break-words text-[13px]">
            <thead><tr className="bg-[var(--panel-2)] text-left">{['Fuerza competitiva', 'Nivel', 'Puntos clave de diagnóstico', 'Evidencia / cita APA 7', `Implicación${p.entity ? ` ${p.entity}` : ''}`].map((h, i) => <th key={h} style={{ width: ['17%', '10%', '30%', '20%', '23%'][i] }} className="px-2.5 py-2 text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">{h}</th>)}</tr></thead>
            <tbody>{rows.map((x) => { const cc = colorOf(x).a; return (
              <tr key={x.n} className="cursor-pointer border-t border-[var(--line)] align-top transition-colors hover:bg-[var(--panel-2)]" onClick={() => open(x.n - 1)} title="Ver en el explorador">
                <td className="px-2.5 py-2.5"><div className="flex items-start gap-2.5"><span className="grid size-8 flex-none place-items-center rounded-lg text-xs font-bold" style={{ background: tint(cc, 18), color: cc }}>F{x.n}</span><span><b className="block font-semibold leading-snug">{x.name}</b>{x.sector && !x.name.includes(`(${x.sector})`) && <small className="text-xs text-[var(--muted)]">{x.sector}</small>}</span></div></td>
                <td className="px-2.5 py-2.5"><span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(LV[lvKey(x.level)], 16), color: LV[lvKey(x.level)] }}>{x.level}</span></td>
                <td className="px-2.5 py-2.5"><ul className="m-0 grid list-disc gap-1.5 pl-4 text-[var(--muted)]">{x.points.map((t, i) => <li key={i} className="leading-snug"><Pt t={t} /></li>)}</ul></td>
                <td className="px-2.5 py-2.5"><div className="flex flex-wrap gap-1">{x.evidence.map((e, i) => <span key={i} className="rounded-full border border-[var(--line-strong)] px-2 py-0.5 text-[11px] text-[var(--muted)]">{e}</span>)}</div></td>
                <td className="px-2.5 py-2.5 leading-snug text-[var(--muted)]">{x.impl}</td>
              </tr>); })}</tbody>
          </table></div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--line)] px-3.5 py-2 text-xs text-[var(--muted)]">{(['bajo', 'medio', 'medio-alto', 'alto'] as const).map((k) => <span key={k} className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: LV[k] }} />{k === 'medio-alto' ? 'Medio-alto' : k[0].toUpperCase() + k.slice(1)}</span>)}<span className="ml-auto">Toca una fila para verla en el explorador.</span></div>
        </div>
      )}

      {tab === 'diag' && (
        <div className="grid gap-3 @3xl:grid-cols-2">
          {p.competitors && (() => {
            const txt = p.competitors.replace(/\[Supuesto[^\]]*\].*$/i, '').trim();
            const name = txt.split('(')[0].trim() || 'Competidor';
            const tags = (txt.match(/\(([^()]*)\)/)?.[1] ?? '').split(/,\s*/).filter((x) => x && !/\d{4}/.test(x) || /reapertura|apertura/i.test(x));
            const cites = txt.match(/\([^()]*\d{4}[^()]*\)/g)?.filter((c) => c.includes(',') && /^\([A-ZÁÉÍÓÚ]/.test(c)) ?? [];
            return (
              <div className={`${card} p-3.5`}>
                <h3 className="m-0 mb-3 font-[family-name:var(--display)] text-base font-bold">Competidores directos auditados</h3>
                <div className="flex items-start gap-3 rounded-xl bg-[var(--panel-2)] p-3">
                  <span className="grid size-10 flex-none place-items-center rounded-xl font-[family-name:var(--display)] text-base font-bold" style={{ background: tint('var(--c-blue)', 18), color: 'var(--c-blue)' }}>{name.charAt(0)}</span>
                  <div className="min-w-0 flex-1">
                    <b className="font-[family-name:var(--display)] text-base">{name}</b>
                    {tags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1.5">{tags.map((t, i) => <span key={i} className="rounded-full border border-[var(--line-strong)] px-2.5 py-0.5 text-xs capitalize text-[var(--muted)]">{t}</span>)}</div>}
                    {cites.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{cites.map((c, i) => <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-strong)] px-2.5 py-0.5 text-xs text-[var(--muted)]"><Ico d={I.quote} size={12} />{c}</span>)}</div>}
                  </div>
                </div>
              </div>
            );
          })()}
          {p.assumptions.length > 0 && <div className="rounded-2xl border p-3.5" style={{ background: tint('var(--warn)', 9), borderColor: tint('var(--warn)', 40) }}><div className="mb-1.5 flex items-center gap-2 font-[family-name:var(--display)] text-sm font-bold text-[var(--warn)]"><Ico d={I.alert} size={18} />Supuestos a verificar por la dirección estratégica</div><ul className="m-0 grid list-disc gap-1.5 pl-5 text-[13px] leading-snug">{p.assumptions.map((a, i) => <li key={i}>{a.replace(/^\[Supuesto[^\]]*\]\s*/i, '')}</li>)}</ul></div>}
        </div>
      )}
    </section>
  );
}
export type { PorterKey };
