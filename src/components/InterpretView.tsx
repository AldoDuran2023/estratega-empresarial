import { useMemo, useState } from 'react';
import { parseInterp } from '../lib/interp';
import { splitQuadrants } from '../lib/quadrants';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

type K = 'FO' | 'FA' | 'DO' | 'DA';
const Q: Record<K, { mm: string; kind: string; sim: string; color: string; ink: string; tint: string; desc: string }> = {
  FO: { mm: 'MAXI-MAXI', kind: 'Ofensivas', sim: 'Ofensivo', color: '#0096C7', ink: '#0369a1', tint: 'rgba(0,180,216,.12)', desc: 'Aprovechar fortalezas y oportunidades para crecer y diferenciarse.' },
  FA: { mm: 'MAXI-MINI', kind: 'Defensivas', sim: 'Defensivo', color: '#10B981', ink: '#047857', tint: 'rgba(16,185,129,.12)', desc: 'Usar fortalezas para neutralizar amenazas y proteger la posición.' },
  DO: { mm: 'MINI-MAXI', kind: 'Adaptativas', sim: 'Adaptativo', color: '#D97706', ink: '#b45309', tint: 'rgba(245,158,11,.14)', desc: 'Corregir debilidades para capturar oportunidades.' },
  DA: { mm: 'MINI-MINI', kind: 'Supervivencia', sim: 'Supervivencia / crisis', color: '#DC2626', ink: '#b91c1c', tint: 'rgba(239,68,68,.1)', desc: 'Reducir debilidades y mitigar amenazas para minimizar el daño.' },
};
const KS = Object.keys(Q) as K[];
const I = {
  dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14', tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3Z', x: 'M6 6l12 12M18 6 6 18',
  verified: 'M12 3l2.4 2 3.1-.3.9 3 2.7 1.6-1 2.9 1 2.9-2.7 1.6-.9 3-3.1-.3L12 21l-2.4-2-3.1.3-.9-3L3.9 14.7l1-2.9-1-2.9 2.7-1.6.9-3 3.1.3L12 3Zm-3 9 2.2 2.2L15.5 10', star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01', bolt: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z', target: 'M12 12h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  shield: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z', build: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2', users: 'M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 20v-2a3 3 0 0 0-2-2.8M16 4.2a3 3 0 0 1 0 5.6',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', book: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10', cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', pin: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
};
const sg = (n: number) => (n > 0 ? `+${n.toFixed(1)}` : n.toFixed(1));
/** Cuadrante por signo de los ejes. Con un eje en 0 (empate) no hay cuadrante por signo: se usa `tie`, el que el analista asignó por desempate de puntajes. */
const quadOf = (interno: number, externo: number, tie?: K): K => (interno === 0 || externo === 0) && tie ? tie : interno > 0 ? (externo > 0 ? 'FO' : 'FA') : externo > 0 ? 'DO' : 'DA';
const MM: [RegExp, K][] = [[/maxi-maxi/i, 'FO'], [/maxi-mini/i, 'FA'], [/mini-maxi/i, 'DO'], [/mini-mini/i, 'DA']];
const short = (t: string) => (t.length > 60 ? `${t.slice(0, 58).replace(/\s+\S*$/, '')}…` : t);

/** Negritas del texto original para resaltar los códigos FODA, BCG y Pareto. */
function Rich({ t }: { t: string }) {
  return <>{t.split(/(\b(?:[A-Z]{2}\d|BCG|Pareto|MPC|vitales?)\b)/g).map((x, i) => (/^(?:[A-Z]{2}\d|BCG|Pareto|MPC|vitales?)$/.test(x) ? <b key={i}>{x}</b> : <span key={i}>{x}</span>))}</>;
}

export function InterpretView({ md, extra }: { md: string; extra?: string }) {
  const p = useMemo(() => parseInterp(md), [md]);
  if (!p || (!p.statement && !p.recs.length)) return <div className="md"><ReportBody md={md} /></div>;
  return <Inner md={md} extra={extra} p={p} />;
}

function Inner({ md, extra, p }: { md: string; extra?: string; p: NonNullable<ReturnType<typeof parseInterp>> }) {
  const [flt, setFlt] = useState<'' | K>('');
  const [simOpen, setSimOpen] = useState(false);
  const baseI = p.ix ?? 0, baseE = p.ex ?? 0;
  const [pos, setPos] = useState<[number, number]>([baseI, baseE]); // [interno, externo] aplicados
  const [draft, setDraft] = useState<[number, number]>([baseI, baseE]);
  const stated = MM.find(([re]) => re.test(p.quadText))?.[1];
  const qOf = (i: number, e: number) => quadOf(i, e, stated);
  const active = qOf(pos[0], pos[1]);
  const names = useMemo(() => {
    const out: Record<string, string> = {};
    const cat = splitQuadrants(extra ?? '').find((x) => x.type === 'strat') as { catalog: { id: string; estrategia: string }[] } | undefined;
    cat?.catalog.forEach((c) => { out[c.id] = short(c.estrategia.split(/:\s|\saprovechando|\smediante/)[0]); });
    [...md.matchAll(/^\s*-\s*([A-Z]{2}\d):\s*(.+)$/gm)].forEach((m) => { out[m[1]] = m[2].trim(); });
    return out;
  }, [md, extra]);
  const rows = useMemo(() => { const o: Record<string, { tipo: string; ej: string[] }> = {}; [...md.matchAll(/^\|\s*\**\s*(?:Maxi|Mini)-(?:Maxi|Mini)\s*\(([A-Z]{2})\)\s*\**\s*\|\s*([^|]*)\|[^|]*\|\s*([^|]*)\|/gm)].forEach((m) => { o[m[1]] = { tipo: m[2].trim(), ej: m[3].match(/[A-Z]{2}\d/g) ?? [] }; }); return o; }, [md]);
  const ids = (k: K) => rows[k]?.ej ?? [1, 2, 3].map((n) => `${k}${n}`);
  const total = KS.reduce((s, k) => s + ids(k).length, 0);
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const lbl = 'block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500';
  const vital = Object.keys(p.impacts);
  const star = p.bcg.find((b) => b.q === 'estrella'), quest = p.bcg.find((b) => b.q === 'interrogante');
  const sums = p.sums;
  /* Lectura del analista (cuadrante, perfil competitivo, portafolio): sirve a cualquier empresa. */
  const reading = ([[I.target, 'Cuadrante', p.quadText], [I.users, 'Posición competitiva', p.cpmText], [I.pin, 'Portafolio de negocio', p.bcgText]] as const).filter((x) => x[2]);
  const exportMd = () => download('interpretacion-estrategica.md', md.trim() + '\n');
  const q = Q[active];

  return (
    <section className="tw-iso @container my-4 space-y-5 text-[var(--text)]" aria-label="Interpretación estratégica">
      <header className="space-y-3">
        <div className="flex flex-wrap gap-2"><span className="rounded-full bg-[#c2e8ff]/60 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#004d68]">Síntesis cuantitativa y estratégica</span>{p.years && <span className="rounded-full border border-stone-300 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-600">Periodo {p.years}</span>}</div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-[1_1_26rem]"><h2 className="font-[family-name:var(--display)] text-2xl font-bold tracking-tight sm:text-3xl">Interpretación estratégica</h2><p className="mt-1 max-w-3xl text-sm text-stone-600">Síntesis directiva que integra el cuadrante {q.mm}, el perfil competitivo (MPC), el portafolio BCG y la declaración de estrategia general.</p></div>
          <div className="flex flex-wrap gap-2"><button onClick={exportMd} className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 px-3.5 py-2 font-[family-name:var(--display)] text-[13px] font-semibold hover:bg-[var(--panel-2)]"><Ico d={I.dl} size={16} />Exportar informe</button>
            <button onClick={() => { setDraft(pos); setSimOpen(true); }} className="flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--solid-bg)] px-3.5 py-2 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] active:scale-[.98]"><Ico d={I.tune} size={16} />Simulador de sensibilidad</button></div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-4">
        <div className={`${card} overflow-hidden`}><div className="h-1 bg-[#0096C7]" /><div className="p-4"><span className={lbl}>Vector rector</span><b className="font-[family-name:var(--display)] text-xl">{q.mm} / {active}</b><p className="m-0 mt-1 font-mono text-xs text-stone-600">Interno {sg(pos[0])} | Externo {sg(pos[1])}</p><span className="mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider" style={{ background: q.tint, color: q.ink }}>Postura {q.sim.toLowerCase()}</span></div></div>
        <div className={`${card} overflow-hidden`}><div className="h-1 bg-[#131b2e]" /><div className="p-4"><span className={lbl}>Perfil competitivo (MPC)</span><b className="font-[family-name:var(--display)] text-xl">{p.cpm.main != null ? p.cpm.main.toFixed(2) : '—'}<span className="text-sm text-stone-500"> / 4.00</span></b><p className="m-0 mt-1 text-xs text-stone-600">{p.cpm.rival != null && `Rival ${p.cpm.rival.toFixed(2)}`}{p.cpm.sector != null && ` · Sector ${p.cpm.sector.toFixed(2)}`}</p>{p.cpm.main != null && p.cpm.rival != null && p.cpm.main > p.cpm.rival && <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700"><Ico d={I.verified} size={12} />Ventaja competitiva</span>}</div></div>
        <div className={`${card} overflow-hidden`}><div className="h-1 bg-[#5dcafd]" /><div className="p-4"><span className={lbl}>Portafolio BCG</span><b className="flex flex-wrap items-center gap-x-2 font-[family-name:var(--display)] text-base">{star ? <><span className="text-[#0096C7]"><Ico d={I.star} size={18} /></span>{star.name}</> : '—'}{quest && <><span className="text-stone-400">/</span><span className="text-[#334155]"><Ico d={I.help} size={18} /></span>{quest.name}</>}</b><p className="m-0 mt-1 text-xs text-stone-600">{p.bcg.length ? 'Reasignación del flujo de inversión entre unidades' : 'Sin clasificación en el texto'}</p></div></div>
        <div className={`${card} overflow-hidden`}><div className="h-1 bg-[#4edea3]" /><div className="p-4"><span className={lbl}>Pareto de impacto</span><b className="font-[family-name:var(--display)] text-xl">{vital.length || '—'} <span className="text-sm text-stone-500">iniciativas vitales</span></b><p className="m-0 mt-1 text-xs text-stone-600">{vital.map((v) => `${v} ${p.impacts[v]}%`).join(' · ')}</p></div></div>
      </div>

      {p.statement && (
        <div className={`${card} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-start gap-3"><span className="grid size-11 flex-none place-items-center rounded-xl bg-[#131b2e] text-white"><Ico d={I.bulb} size={22} c="#fff" /></span>
            <div className="min-w-0 flex-[1_1_20rem]"><h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold">Declaración de estrategia general</h3>{p.statementTitle && <span className="mt-1.5 inline-flex items-center gap-2 rounded-full bg-[#00B4D8]/10 px-3 py-1 text-xs font-bold text-[#0369a1]"><i className="size-2 animate-pulse rounded-full bg-[#0096C7]" />{p.statementTitle}</span>}</div></div>
          <div className="mt-3 rounded-lg bg-[var(--panel-2)] p-4 text-[15px] leading-relaxed"><Rich t={p.statement} /></div>
          {(p.facts.licencia || p.facts.facultades || p.facts.docentes || p.facts.pbi) && <div className="mt-3 grid grid-cols-2 gap-2 @3xl:grid-cols-4">{([[I.shield, 'Licencia SUNEDU', p.facts.licencia && `${p.facts.licencia} años`], [I.build, 'Estructura académica', p.facts.facultades && `${p.facts.facultades} facultades`], [I.users, 'Planta docente', p.facts.docentes], [I.trend, 'Entorno regional', p.facts.pbi]] as const).filter((x) => x[2]).map(([ic, l, v]) => <div key={l} className="flex items-center gap-2.5 rounded-xl border border-stone-200 p-3"><span className="text-[#0096C7]"><Ico d={ic} size={20} /></span><div className="min-w-0"><span className={lbl}>{l}</span><b className="text-sm leading-snug">{v}</b></div></div>)}</div>}
        </div>
      )}

      <div className={`${card} p-4 sm:p-5`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Matriz TOWS</h3>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtro de cuadrantes">{(['', ...KS] as const).map((k) => <button key={k || 'all'} onClick={() => setFlt(k)} aria-pressed={flt === k} className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition-all ${flt === k ? 'border-transparent text-white shadow-md' : 'border-stone-200 bg-[var(--panel)] text-stone-700 hover:bg-[var(--panel-2)]'}`} style={flt === k ? { background: k ? Q[k].color : '#0F172A' } : undefined}>{k ? `${k} · ${Q[k].kind} (${ids(k).length})` : `Todos (${total})`}</button>)}</div></div>
        <div className="mb-2 grid grid-cols-2 gap-3 text-center text-[11px] font-bold uppercase tracking-wider text-stone-500"><span>Eje externo (+): Oportunidades</span><span>Eje externo (−): Amenazas</span></div>
        <div className="grid gap-3 @md:grid-cols-2">
          {(['FO', 'FA', 'DO', 'DA'] as K[]).map((k) => { const c = Q[k], on = k === active, dim = !!flt && flt !== k; return (
            <div key={k} className={`rounded-xl p-4 transition-all duration-300 ${on ? 'border-2 shadow-lg ring-4' : 'border border-stone-200'} ${dim ? 'scale-[.98] opacity-35' : ''}`} style={{ borderColor: on ? c.color : undefined, background: on ? 'var(--panel)' : 'var(--panel-2)', ['--tw-ring-color' as string]: `${c.color}33` }}>
              {on && <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white" style={{ background: c.color }}><i className="size-2 animate-pulse rounded-full bg-white" />Posición institucional actual: {c.mm} ({k}) <span className="font-mono normal-case">[X: {sg(pos[1])} · Y: {sg(pos[0])}]</span></div>}
              <div className="flex items-center gap-2"><span className="rounded-md px-2 py-0.5 font-mono text-xs font-bold text-white" style={{ background: c.color }}>{k}</span><b className="font-[family-name:var(--display)] text-base">{c.mm}</b><span className="ml-auto text-xs font-semibold" style={{ color: c.ink }}>{rows[k]?.tipo || c.kind}</span></div>
              <p className="m-0 mt-1.5 text-[13px] leading-snug text-stone-600">{c.desc}</p>
              <ul className="m-0 mt-2.5 grid list-none gap-1.5 p-0">{ids(k).map((id) => <li key={id} className="flex items-center gap-2 rounded-lg bg-[var(--panel)] px-2.5 py-1.5 text-sm shadow-sm"><span className="grid h-6 min-w-8 flex-none place-items-center rounded-md px-1 font-mono text-[11px] font-bold text-white" style={{ background: c.color }}>{id}</span><span className="min-w-0 leading-snug">{names[id] ?? '—'}</span>{vital.includes(id) && <span className="ml-auto flex-none rounded-full bg-[#F59E0B]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#B45309]">vital</span>}</li>)}</ul>
            </div>); })}
        </div>
        <p className="m-0 mt-3 text-xs font-semibold text-stone-500">{KS.map((k) => `${k}: ${Math.round((ids(k).length / total) * 100)}%`).join(' · ')} del catálogo de estrategias</p>
      </div>

      <div className="grid gap-4">
        <div className={`${card} p-4 sm:p-5`}>
          <h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Rigor cuantitativo</h3>
          <div className="mt-3 grid gap-3 @3xl:grid-cols-3">
            {([['Eje interno · Y (Fortalezas − Debilidades)', sums.F, sums.D, 'Fortalezas', 'Debilidades', p.ix], ['Eje externo · X (Oportunidades − Amenazas)', sums.O, sums.A, 'Oportunidades', 'Amenazas', p.ex]] as const).map(([t, a, b, la, lb, r]) => (
              <div key={t} className="flex flex-col justify-between gap-2 rounded-xl bg-[var(--panel-2)] p-3.5"><b className="font-[family-name:var(--display)] text-sm">{t}</b>
                {r != null && <span className="font-[family-name:var(--display)] text-2xl font-bold" style={{ color: r >= 0 ? '#059669' : '#DC2626' }}>{sg(r)} <span className="text-sm">{r >= 0 ? 'Favorable' : 'Desfavorable'}</span></span>}
                {a != null && b != null && <p className="m-0 text-sm text-stone-600">{la} {a} − {lb} {b} = <b className="text-[var(--text)]">{a - b}</b></p>}</div>))}
            {p.ix != null && p.ex != null && <div className="flex flex-col justify-between gap-2 rounded-xl bg-[#131b2e] p-4 text-white"><span className="block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#7c839b]">Coordenadas vectoriales finales</span><b className="font-mono text-lg text-white">(X: {sg(p.ix)}, Y: {sg(p.ex)})</b><span className="text-sm text-white/80">Cuadrante {Q[qOf(p.ix, p.ex)].mm}</span></div>}
          </div>
        </div>
        {reading.length > 0 && (
          <div className={`${card} p-4 sm:p-5`}>
            <h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Lectura de posicionamiento</h3>
            <div className={`mt-3 grid gap-3 ${reading.length > 1 ? '@3xl:grid-cols-3' : ''}`}>
              {reading.map(([ic, l, v]) => <div key={l} className="flex flex-col gap-2 rounded-xl bg-[var(--panel-2)] p-4"><div className="flex items-center gap-2.5"><span className="grid size-8 flex-none place-items-center rounded-lg bg-[#131b2e] text-white"><Ico d={ic} size={16} c="#fff" /></span><span className={lbl}>{l}</span></div><p className="m-0 text-sm leading-relaxed text-stone-700"><Rich t={v} /></p></div>)}
            </div>
          </div>
        )}
      </div>

      {p.recs.length > 0 && (
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold">Recomendaciones de alta dirección</h3>{p.years && <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-0.5 text-[11px] font-bold text-stone-600">Horizonte {p.years}</span>}</div>
          <div className="grid gap-3 @3xl:grid-cols-3">{p.recs.map((r, i) => <article key={r.n} className={`${card} flex flex-col overflow-hidden`}><div className="h-1" style={{ background: ['#0096C7', '#131b2e', '#5dcafd'][i % 3] }} />
            <div className="flex flex-1 flex-col gap-2.5 p-4"><div className="flex flex-wrap items-center gap-1.5">{r.codes.map((c) => <span key={c} className="rounded-md bg-[var(--panel-3)] px-1.5 py-0.5 font-mono text-[11px] font-bold">{c}</span>)}{r.impact != null && <span className="ml-auto rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-700">Impacto {r.impact}%</span>}</div>
              <h4 className="m-0 font-[family-name:var(--display)] text-base font-bold leading-snug">{r.n}. {r.title}</h4>{r.period && <span className="flex w-fit items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-0.5 text-[11px] font-bold"><Ico d={I.cal} size={12} />{r.period}</span>}
              <p className="m-0 text-sm leading-relaxed text-stone-600"><Rich t={r.body.replace(/\s*Hito:.*$/i, '').replace(/\s*Objetivo:.*$/i, '')} /></p>
              {(r.hito || r.goal) && <div className="mt-auto grid gap-1.5 text-xs">{r.hito && <p className="m-0 rounded-lg bg-[var(--panel-2)] p-2.5"><b>Hito:</b> {r.hito}</p>}{r.goal && <p className="m-0 rounded-lg bg-[var(--panel-2)] p-2.5"><b>Objetivo:</b> {r.goal}</p>}</div>}</div></article>)}</div>
        </div>
      )}

      {simOpen && (() => { const dq = qOf(draft[0], draft[1]), dc = Q[dq]; return (
        <DialogBox label="Simulador de sensibilidad" width="32rem" onClose={() => setSimOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl bg-[var(--panel)] p-5 shadow-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3"><span className="grid size-10 flex-none place-items-center rounded-xl bg-[#131b2e] text-white"><Ico d={I.tune} size={20} c="#fff" /></span><div className="min-w-0 flex-1"><h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold">Simulador de sensibilidad</h3><p className="m-0 mt-0.5 text-sm text-stone-600">Mueve los ejes y mira en qué cuadrante caería la institución.</p></div><button onClick={() => setSimOpen(false)} aria-label="Cerrar" className="cursor-pointer text-stone-500 hover:text-[var(--text)]"><Ico d={I.x} size={20} /></button></div>
            <div className="mt-4 grid gap-4">{([['Eje interno (Fortalezas − Debilidades)', 0], ['Eje externo (Oportunidades − Amenazas)', 1]] as const).map(([l, i]) => <label key={l} className="block text-sm font-semibold"><span className="flex justify-between"><span>{l}</span><b className="font-mono">{sg(draft[i])}</b></span><input type="range" min={-5} max={5} step={0.5} value={draft[i]} onChange={(e) => setDraft((d) => (i === 0 ? [+e.target.value, d[1]] : [d[0], +e.target.value]))} className="mt-1.5 w-full cursor-pointer" style={{ accentColor: dc.color }} /></label>)}</div>
            <div className="mt-4 rounded-xl p-4 transition-colors" style={{ background: dc.tint }}><span className="block text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Cuadrante resultante</span><b className="font-[family-name:var(--display)] text-xl" style={{ color: dc.ink }}>{dc.mm} · {dc.sim}</b><p className="m-0 mt-1 text-sm leading-snug text-stone-700">{dc.desc}</p>{dq !== qOf(baseI, baseE) && <span className="mt-2 inline-block rounded-full bg-[#F59E0B]/20 px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#B45309]">Distinto del análisis base</span>}</div>
            <div className="mt-4 flex flex-wrap justify-between gap-2"><button onClick={() => setDraft([baseI, baseE])} className="cursor-pointer rounded-lg border border-stone-300 px-3.5 py-2 text-[13px] font-semibold hover:bg-[var(--panel-2)]">Restablecer basal ({sg(baseI)}, {sg(baseE)})</button><button onClick={() => { setPos(draft); setSimOpen(false); }} className="cursor-pointer rounded-lg bg-[var(--solid-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--solid-ink)]">Aplicar a la vista</button></div>
          </div></DialogBox>); })()}
    </section>
  );
}
