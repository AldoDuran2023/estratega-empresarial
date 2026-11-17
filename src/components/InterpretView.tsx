import { catVar, codeCat } from '../lib/cat';
import { useMemo, useState } from 'react';
import { parseInterp } from '../lib/interp';
import { splitQuadrants } from '../lib/quadrants';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { ReportBody } from './ReportBody';

type K = 'FO' | 'FA' | 'DO' | 'DA';
const Q: Record<K, { mm: string; kind: string; sim: string; color: string; ink: string; tint: string; desc: string }> = {
  FO: { mm: 'MAXI-MAXI', kind: 'Ofensivas', sim: 'Ofensivo', color: 'var(--c-green)', ink: 'var(--c-green)', tint: 'color-mix(in srgb, var(--c-green) 12%, transparent)', desc: 'Aprovechar fortalezas y oportunidades para crecer y diferenciarse.' },
  FA: { mm: 'MAXI-MINI', kind: 'Defensivas', sim: 'Defensivo', color: 'var(--c-blue)', ink: 'var(--c-blue)', tint: 'color-mix(in srgb, var(--c-blue) 12%, transparent)', desc: 'Usar fortalezas para neutralizar amenazas y proteger la posición.' },
  DO: { mm: 'MINI-MAXI', kind: 'Adaptativas', sim: 'Adaptativo', color: 'var(--c-amber)', ink: 'var(--c-amber)', tint: 'color-mix(in srgb, var(--c-amber) 14%, transparent)', desc: 'Corregir debilidades para capturar oportunidades.' },
  DA: { mm: 'MINI-MINI', kind: 'Supervivencia', sim: 'Supervivencia / crisis', color: 'var(--c-red)', ink: 'var(--c-red)', tint: 'color-mix(in srgb, var(--c-red) 10%, transparent)', desc: 'Reducir debilidades y mitigar amenazas para minimizar el daño.' },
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
  return <>{t.split(/(\b(?:[A-Z]{2}\d|BCG|Pareto|MPC|vitales?)\b)/g).map((x, i) => (/^(?:[A-Z]{2}\d|BCG|Pareto|MPC|vitales?)$/.test(x) ? (codeCat(x) ? <span key={i} className="cchip" data-c={codeCat(x)!}>{x}</span> : <b key={i}>{x}</b>) : <span key={i}>{x}</span>))}</>;
}

export function InterpretView({ md, extra }: { md: string; extra?: string }) {
  const p = useMemo(() => parseInterp(md), [md]);
  if (!p || (!p.statement && !p.recs.length)) return <div className="md"><ReportBody md={md} /></div>;
  return <Inner md={md} extra={extra} p={p} />;
}

const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
const codeColor = (c: string) => (codeCat(c) ? catVar(codeCat(c)) : 'var(--accent)');

function Inner({ md, extra, p }: { md: string; extra?: string; p: NonNullable<ReturnType<typeof parseInterp>> }) {
  const [more, setMore] = useState(false);
  const [flt, setFlt] = useState<'' | K>('');
  const [tab, setTab] = useState<'syn' | 'recs' | 'tows' | 'rigor'>('syn');
  const [simOpen, setSimOpen] = useState(false);
  const baseI = p.ix ?? 0, baseE = p.ex ?? 0;
  const [pos, setPos] = useState<[number, number]>([baseI, baseE]); // [interno, externo] aplicados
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
  const vital = Object.keys(p.impacts);
  const star = p.bcg.find((b) => b.q === 'estrella'), quest = p.bcg.find((b) => b.q === 'interrogante');
  const sums = p.sums;
  /* Lectura del analista (cuadrante, perfil competitivo, portafolio, brechas): sirve a cualquier empresa. */
  const reading = ([[I.target, 'Cuadrante', p.quadText, 'var(--c-green)'], [I.users, 'Posición competitiva', p.cpmText, 'var(--c-blue)'], [I.pin, 'Portafolio de negocio', p.bcgText, 'var(--c-amber)'], [I.shield, 'Brechas de política digital', p.brechasText, 'var(--c-violet)']] as const).filter((x) => x[2]);
  const exportMd = () => download('interpretacion-estrategica.md', md.trim() + '\n');
  const q = Q[active];
  const adv = p.cpm.main != null && p.cpm.rival != null ? p.cpm.main - p.cpm.rival : null;
  const seg = (on: boolean) => `cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${on ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;
  const card = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)]';
  const facts = ([[I.shield, 'Licencia SUNEDU', p.facts.licencia && `${p.facts.licencia} años`], [I.build, 'Estructura académica', p.facts.facultades && `${p.facts.facultades} facultades`], [I.users, 'Planta docente', p.facts.docentes], [I.trend, 'Entorno regional', p.facts.pbi]] as const).filter((x) => x[2]);
  /* Eje divergente: el relleno parte del centro hacia el lado que gana. */
  const Gauge = ({ title, a, b, la, lb, res, ca, cb }: { title: string; a: number | null; b: number | null; la: string; lb: string; res: number | null; ca: string; cb: string }) => {
    const half = Math.min(50, (Math.abs(res ?? 0) / Math.max(1, Math.abs(res ?? 0) * 1.4, 5)) * 50), up = (res ?? 0) >= 0;
    return (
      <div className={`${card} p-4`}>
        <div className="flex items-baseline justify-between gap-2"><span className={lbl}>{title}</span>{res != null && <b className="font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums" style={{ color: up ? ca : cb }}>{sg(res)}</b>}</div>
        <div className="relative mt-3 h-3 rounded-full bg-[var(--panel-3)]"><i className="absolute inset-y-0 left-1/2 w-px bg-[var(--line-strong)]" />{res != null && <i className="absolute inset-y-0 rounded-full transition-all duration-500" style={up ? { left: '50%', width: `${half}%`, background: ca } : { right: '50%', width: `${half}%`, background: cb }} />}</div>
        <div className="mt-2 flex justify-between text-xs font-semibold"><span style={{ color: cb }}>← {lb}{b != null ? ` · ${b}` : ''}</span><span style={{ color: ca }}>{la}{a != null ? ` · ${a}` : ''} →</span></div>
        {a != null && b != null && <p className="m-0 mt-2 text-xs text-[var(--muted)]">{la} {a} − {lb} {b} = <b className="text-[var(--text)]">{a - b}</b></p>}
      </div>
    );
  };

  return (
    <section className="tw-iso @container my-2 space-y-4 text-[var(--text)]" aria-label="Interpretación estratégica">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_20rem]">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Interpretación estratégica</h2>
          <p className="m-0 mt-1 max-w-[62ch] text-sm leading-snug text-[var(--muted)]">La lectura de alta dirección: qué estrategia seguir, qué recomienda el análisis y cómo se sostiene con los números.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setSimOpen((o) => !o)} aria-expanded={simOpen} className="btn solid sm"><Ico d={I.tune} size={14} />Simulador</button>
          <button onClick={exportMd} className="btn ghost sm"><Ico d={I.dl} size={14} />Descargar lectura</button>
        </div>
      </header>

      {/* Simulador de sensibilidad, en línea */}
      {simOpen && (
        <div className="rounded-2xl border p-4 sm:p-5" style={{ background: tint(q.color, 7), borderColor: tint(q.color, 40) }}>
          <div className="flex flex-wrap items-start justify-between gap-2"><div><b className="font-[family-name:var(--display)] text-base">Simulador de sensibilidad</b><p className="m-0 mt-0.5 text-sm text-[var(--muted)]">Mueve los ejes y mira en qué cuadrante caería la institución. Todo el informe se actualiza al instante.</p></div>
            <button onClick={() => setSimOpen(false)} aria-label="Cerrar simulador" className="cursor-pointer text-[var(--muted)] hover:text-[var(--text)]"><Ico d={I.x} size={18} /></button></div>
          <div className="mt-4 grid gap-4 @2xl:grid-cols-2">{([['Eje interno (Fortalezas − Debilidades)', 0, 'var(--c-green)'], ['Eje externo (Oportunidades − Amenazas)', 1, 'var(--c-blue)']] as const).map(([l, i, c]) => (
            <label key={l} className="block text-sm font-semibold"><span className="flex justify-between"><span>{l}</span><b className="font-mono" style={{ color: c }}>{sg(pos[i])}</b></span>
              <input type="range" min={-5} max={5} step={0.5} value={pos[i]} onChange={(e) => setPos((d) => (i === 0 ? [+e.target.value, d[1]] : [d[0], +e.target.value]))} className="mt-2 w-full cursor-pointer" style={{ accentColor: c }} /></label>))}</div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><span className="rounded-full px-3 py-1 text-sm font-bold" style={{ background: tint(q.color, 20), color: q.color }}>{q.mm} ({active}) · {q.sim}</span>
            {active !== qOf(baseI, baseE) && <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase" style={{ background: tint('var(--warn)', 20), color: 'var(--warn)' }}>Distinto del análisis base</span>}
            <button onClick={() => setPos([baseI, baseE])} className="btn ghost sm ml-auto">Restablecer ({sg(baseI)}, {sg(baseE)})</button></div>
        </div>
      )}

      {/* Indicadores clave */}
      <div className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-4">
        <button type="button" onClick={() => setTab('rigor')} className="cursor-pointer rounded-2xl border p-3.5 text-left transition-transform hover:-translate-y-0.5" style={{ background: tint(q.color, 10), borderColor: tint(q.color, 40) }} title={`Interno ${sg(pos[0])} | Externo ${sg(pos[1])}`}>
          <span className={lbl}>Cuadrante</span>
          <span className="mt-1.5 flex items-center gap-2.5"><span className="grid size-10 flex-none place-items-center rounded-xl font-[family-name:var(--display)] text-base font-extrabold" style={{ background: q.color, color: 'var(--accent-ink)' }}>{active}</span><span className="min-w-0"><b className="block font-[family-name:var(--display)] text-[15px] leading-tight">{q.mm}</b><span className="block text-xs text-[var(--muted)]">Postura {q.sim.toLowerCase()}</span></span></span>
        </button>
        {p.cpm.main != null && (
          <div className={`${card} p-3.5`} title={[p.cpm.rival != null && `Rival ${p.cpm.rival.toFixed(2)}`, p.cpm.sector != null && `Sector ${p.cpm.sector.toFixed(2)}`].filter(Boolean).join(' · ')}>
            <span className={lbl}>Posición competitiva (MPC)</span>
            <div className="mt-1 flex items-baseline gap-1.5"><b className="font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums" style={{ color: adv == null ? 'var(--accent)' : adv > 0 ? 'var(--c-green)' : 'var(--c-red)' }}>{p.cpm.main.toFixed(2)}</b><span className="text-sm text-[var(--muted)]">/ 4</span>{adv != null && <span className="ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(adv > 0 ? 'var(--c-green)' : 'var(--c-red)', 16), color: adv > 0 ? 'var(--c-green)' : 'var(--c-red)' }}>{adv > 0 ? 'Ventaja' : adv < 0 ? 'Desventaja' : 'Empate'} {adv > 0 ? '+' : ''}{adv.toFixed(2)}</span>}</div>
            <div className="relative mt-2 h-2 rounded-full bg-[var(--panel-3)]"><i className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(p.cpm.main / 4) * 100}%`, background: 'var(--accent)' }} />{p.cpm.rival != null && <i className="absolute -top-1 h-4 w-0.5 rounded bg-[var(--text)]" style={{ left: `${(p.cpm.rival / 4) * 100}%` }} title={`Rival ${p.cpm.rival.toFixed(2)}`} />}</div>
            <span className="mt-1 block text-[11px] text-[var(--muted)]">{p.cpm.rival != null ? `Marca vertical = rival (${p.cpm.rival.toFixed(2)})` : 'Perfil competitivo'}</span>
          </div>
        )}
        {(star || quest) && (
          <div className={`${card} p-3.5`}>
            <span className={lbl}>Portafolio BCG</span>
            <div className="mt-2 grid gap-1.5">{star && <span className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-6 place-items-center rounded-lg text-sm" style={{ background: tint('var(--c-amber)', 22), color: 'var(--c-amber)' }}>★</span>{star.name}<small className="font-normal text-[var(--muted)]">Estrella</small></span>}{quest && <span className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-6 place-items-center rounded-lg text-sm" style={{ background: tint('var(--c-blue)', 22), color: 'var(--c-blue)' }}>?</span>{quest.name}<small className="font-normal text-[var(--muted)]">Interrogante</small></span>}</div>
          </div>
        )}
        {vital.length > 0 && (
          <div className={`${card} p-3.5`}>
            <span className={lbl}>{vital.length} estrategias vitales</span>
            <div className="mt-2 grid gap-1.5">{vital.map((v) => <span key={v} className="flex items-center gap-2 text-xs"><span className="cchip" data-c={codeCat(v) ?? undefined}>{v}</span><span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, p.impacts[v] * 2)}%`, background: codeColor(v) }} /></span><b className="w-10 text-right tabular-nums">{p.impacts[v]}%</b></span>)}</div>
          </div>
        )}
      </div>

      <div className="inline-flex flex-wrap gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Secciones de la interpretación">
        {([['syn', 'Estrategia general'], ['recs', `Recomendaciones${p.recs.length ? ` · ${p.recs.length}` : ''}`], ['tows', 'Matriz TOWS'], ['rigor', 'Rigor cuantitativo']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={seg(tab === k)}>{l}</button>)}
      </div>

      {tab === 'syn' && (
        <div className="space-y-4">
          {p.statement && (
            <div className={`${card} overflow-hidden`}>
              <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5" style={{ background: tint('var(--accent)', 10) }}>
                <span className="grid size-9 flex-none place-items-center rounded-xl" style={{ background: tint('var(--accent)', 22), color: 'var(--accent)' }}><Ico d={I.bulb} size={18} c="var(--accent)" /></span>
                <div className="min-w-0 flex-1"><span className={lbl}>Declaración de estrategia general</span>{p.statementTitle && <b className="block font-[family-name:var(--display)] text-lg font-bold leading-snug">{p.statementTitle}</b>}</div>
              </div>
              <div className="space-y-3 p-4 sm:p-5">
                <p className={`m-0 max-w-[78ch] text-[15px] leading-relaxed ${more ? '' : 'line-clamp-5'}`}><Rich t={p.statement} /></p>
                {p.statement.length > 420 && <button type="button" onClick={() => setMore((v) => !v)} className="cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-[var(--accent)] underline underline-offset-2">{more ? 'Ver menos' : 'Leer declaración completa'}</button>}
                {facts.length > 0 && <div className="grid grid-cols-2 gap-2 pt-1 @3xl:grid-cols-4">{facts.map(([ic, l, v]) => <div key={l} className="flex items-center gap-2.5 rounded-xl bg-[var(--panel-2)] p-3"><span style={{ color: 'var(--accent)' }}><Ico d={ic} size={20} /></span><div className="min-w-0"><span className={lbl}>{l}</span><b className="text-sm leading-snug">{v}</b></div></div>)}</div>}
              </div>
            </div>
          )}
          {reading.length > 0 && (
            <div>
              <h3 className="m-0 mb-2 font-[family-name:var(--display)] text-sm font-bold">Lectura de posicionamiento</h3>
              <div className="grid gap-2.5 @3xl:grid-cols-2">
                {reading.map(([ic, l, v, c]) => <div key={l} className="flex flex-col gap-2 rounded-2xl border p-3.5" style={{ background: tint(c, 6), borderColor: tint(c, 30) }}><div className="flex items-center gap-2.5"><span className="grid size-8 flex-none place-items-center rounded-lg" style={{ background: tint(c, 22), color: c }}><Ico d={ic} size={16} c={c} /></span><span className="text-[11px] font-bold uppercase tracking-[.1em]" style={{ color: c }}>{l}</span></div><p className="m-0 text-[13.5px] leading-relaxed"><Rich t={v} /></p></div>)}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'tows' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-sm font-bold">Matriz TOWS · {total} estrategias</h3>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtro de cuadrantes">{(['', ...KS] as const).map((k) => <button key={k || 'all'} onClick={() => setFlt(k)} aria-pressed={flt === k} className="cursor-pointer rounded-full border px-2.5 py-1 text-xs font-bold transition-colors" style={flt === k ? { background: k ? Q[k].color : 'var(--solid-bg)', color: k ? 'var(--accent-ink)' : 'var(--solid-ink)', borderColor: 'transparent' } : { background: 'var(--panel)', borderColor: 'var(--line-strong)', color: 'var(--muted)' }}>{k ? `${k} · ${Q[k].kind} (${ids(k).length})` : `Todos (${total})`}</button>)}</div></div>
          <div className="grid grid-cols-2 gap-3 text-center text-[11px] font-bold uppercase tracking-wider max-md:hidden"><span style={{ color: 'var(--c-blue)' }}>Oportunidades (+)</span><span style={{ color: 'var(--c-red)' }}>Amenazas (−)</span></div>
          <div className="grid gap-3 @md:grid-cols-2">
            {(['FO', 'FA', 'DO', 'DA'] as K[]).map((k) => { const c = Q[k], on = k === active, dim = !!flt && flt !== k; return (
              <section key={k} className={`rounded-2xl border p-3.5 transition-all duration-300 ${dim ? 'scale-[.98] opacity-35' : ''}`} style={{ background: tint(c.color, on ? 13 : 6), borderColor: on ? c.color : tint(c.color, 32), boxShadow: on ? `0 0 0 2px ${tint(c.color, 30)}` : undefined }} aria-label={`${c.mm} (${k})`}>
                <div className="flex items-center gap-2.5"><span className="grid size-9 flex-none place-items-center rounded-xl font-[family-name:var(--display)] text-sm font-extrabold" style={{ background: c.color, color: 'var(--accent-ink)' }}>{k}</span><div className="min-w-0 flex-1"><b className="block font-[family-name:var(--display)] text-[15px] leading-tight">{c.mm}</b><span className="text-xs font-semibold" style={{ color: c.ink }}>{rows[k]?.tipo || c.kind}</span></div>
                  {on && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide" style={{ background: c.color, color: 'var(--accent-ink)' }}>Posición actual</span>}</div>
                <p className="m-0 mt-1.5 text-xs leading-snug text-[var(--muted)]">{c.desc}</p>
                {on && <p className="m-0 mt-1.5 font-mono text-[11px] font-bold" style={{ color: c.color }}>X: {sg(pos[1])} · Y: {sg(pos[0])}</p>}
                <ul className="m-0 mt-2.5 grid list-none gap-1.5 p-0">{ids(k).map((id) => <li key={id} className="flex items-center gap-2 rounded-xl bg-[var(--panel)] px-2.5 py-1.5 text-[13px]"><span className="cchip" data-c={codeCat(id) ?? undefined}>{id}</span><span className="min-w-0 flex-1 leading-snug">{names[id] ?? '—'}</span>{vital.includes(id) && <span className="flex-none rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase" style={{ background: tint('var(--c-green)', 20), color: 'var(--c-green)' }}>vital</span>}</li>)}</ul>
              </section>); })}
          </div>
          <p className="m-0 text-xs font-semibold text-[var(--muted)]">{KS.map((k) => `${k}: ${Math.round((ids(k).length / total) * 100)}%`).join(' · ')} del catálogo de estrategias</p>
        </div>
      )}

      {tab === 'rigor' && (
        <div className="space-y-3">
          <div className="grid gap-3 @3xl:grid-cols-2">
            <Gauge title="Eje interno · fortalezas − debilidades" a={sums.F} b={sums.D} la="Fortalezas" lb="Debilidades" res={p.ix} ca="var(--c-green)" cb="var(--c-amber)" />
            <Gauge title="Eje externo · oportunidades − amenazas" a={sums.O} b={sums.A} la="Oportunidades" lb="Amenazas" res={p.ex} ca="var(--c-blue)" cb="var(--c-red)" />
          </div>
          {p.ix != null && p.ex != null && (
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border p-4" style={{ background: tint(Q[qOf(p.ix, p.ex)].color, 10), borderColor: tint(Q[qOf(p.ix, p.ex)].color, 40) }}>
              <span className="grid size-12 flex-none place-items-center rounded-2xl font-[family-name:var(--display)] text-lg font-extrabold" style={{ background: Q[qOf(p.ix, p.ex)].color, color: 'var(--accent-ink)' }}>{qOf(p.ix, p.ex)}</span>
              <div className="min-w-0 flex-1"><span className={lbl}>Coordenadas vectoriales finales</span><b className="font-mono text-lg">(X: {sg(p.ix)}, Y: {sg(p.ex)})</b><span className="block text-sm text-[var(--muted)]">Cuadrante {Q[qOf(p.ix, p.ex)].mm}</span></div>
              <button onClick={() => setSimOpen(true)} className="btn ghost sm"><Ico d={I.tune} size={14} />Probar otros valores</button>
            </div>
          )}
        </div>
      )}

      {tab === 'recs' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-sm font-bold">Recomendaciones de alta dirección</h3>{p.years && <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--muted)]">Horizonte {p.years}</span>}</div>
          {p.recs.length === 0 ? <p className="m-0 rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center text-sm text-[var(--muted)]">El informe no trae recomendaciones.</p> : (
            <ol className="m-0 grid list-none gap-3 p-0 @3xl:grid-cols-3">
              {p.recs.map((r) => { const c = codeColor(r.codes[0] ?? ''); return (
                <li key={r.n}><article className="flex h-full flex-col gap-2.5 rounded-2xl border bg-[var(--panel)] p-4" style={{ borderColor: tint(c, 35) }}>
                  <div className="flex items-center gap-2"><span className="grid size-8 flex-none place-items-center rounded-xl font-[family-name:var(--display)] text-sm font-extrabold" style={{ background: c, color: 'var(--accent-ink)' }}>{r.n}</span>
                    <span className="flex flex-wrap gap-1">{r.codes.map((cd) => <span key={cd} className="cchip" data-c={codeCat(cd) ?? undefined}>{cd}</span>)}</span>
                    {r.impact != null && <span className="ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold uppercase" style={{ background: tint('var(--c-green)', 18), color: 'var(--c-green)' }}>Impacto {r.impact}%</span>}</div>
                  <h4 className="m-0 font-[family-name:var(--display)] text-[15.5px] font-bold leading-snug">{r.title}</h4>
                  {r.period && <span className="flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold" style={{ background: tint('var(--c-blue)', 16), color: 'var(--c-blue)' }}><Ico d={I.cal} size={12} />{r.period}</span>}
                  <p className="m-0 line-clamp-5 text-[13px] leading-relaxed text-[var(--muted)]" title={r.body}><Rich t={r.body.replace(/\s*Hito:.*$/i, '').replace(/\s*Objetivo:.*$/i, '')} /></p>
                  {(r.hito || r.goal) && <div className="mt-auto grid gap-1.5 text-xs">{r.hito && <p className="m-0 rounded-xl p-2.5" style={{ background: tint('var(--c-amber)', 11) }}><b style={{ color: 'var(--c-amber)' }}>Hito:</b> {r.hito}</p>}{r.goal && <p className="m-0 rounded-xl p-2.5" style={{ background: tint('var(--c-green)', 11) }}><b style={{ color: 'var(--c-green)' }}>Objetivo:</b> {r.goal}</p>}</div>}
                </article></li>); })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
