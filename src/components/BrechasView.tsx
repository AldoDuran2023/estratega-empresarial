import { useMemo, useState } from 'react';
import type { BrechaLineamiento, BrechasPnt } from '../lib/types';
import { catVar, codeCat } from '../lib/cat';
import { ReportBody } from './ReportBody';

/** Pestaña «Brechas PNTD»: alineamiento de la empresa con los objetivos prioritarios de la Política Nacional de Transformación Digital al 2030. */

const SHORT: Record<string, string> = { OP1: 'Acceso digital', OP2: 'Economía digital', OP3: 'Servicios públicos', OP4: 'Talento digital', OP5: 'Seguridad y confianza', OP6: 'Ética e innovación' };
/** El color indica el valor: verde = madurez alta, ámbar = media, rojo = baja, gris = sin evidencia. */
const LEVEL_INK: Record<string, string> = { Alto: 'var(--c-green)', Medio: 'var(--c-amber)', Bajo: 'var(--c-red)', 'Sin evidencia': 'var(--faint)', 'No aplica': 'var(--line-strong)' };
const MAG_INK: Record<string, string> = { Alta: 'var(--c-red)', Media: 'var(--c-amber)', Baja: 'var(--muted)' };
const MAG_ORDER: Record<string, number> = { Alta: 0, Media: 1, Baja: 2 };
/** Un color categórico por objetivo, como los cuadrantes del FODA. */
const OPC: Record<string, string> = { OP1: 'var(--c-blue)', OP2: 'var(--c-green)', OP3: 'var(--c-violet)', OP4: 'var(--c-amber)', OP5: 'var(--c-red)', OP6: 'var(--c-teal)' };
const opc = (op: string) => OPC[op] ?? 'var(--muted)';
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
const pct = (v: number | null) => (v === null ? 'n/a' : `${v} %`);
/** Semáforo del porcentaje de cumplimiento. */
const scoreInk = (v: number | null) => (v === null ? 'var(--faint)' : v >= 67 ? 'var(--c-green)' : v >= 34 ? 'var(--c-amber)' : 'var(--c-red)');

/** Radar: un eje por objetivo prioritario, 0-100 % de cumplimiento. */
function Radar({ data, active, onPick }: { data: BrechasPnt['objetivos']; active: string; onPick: (op: string) => void }) {
  const size = 320, c = size / 2, R = 108, n = data.length;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, f: number) => [c + Math.cos(ang(i)) * R * f, c + Math.sin(ang(i)) * R * f] as const;
  const poly = (f: (i: number) => number) => data.map((_, i) => pt(i, f(i)).join(',')).join(' ');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Cumplimiento por objetivo prioritario de la PNTD" className="mx-auto block w-full max-w-[340px]" style={{ height: 'auto', stroke: 'none' }}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={poly(() => f)} fill="none" stroke="var(--line)" strokeWidth={f === 1 ? 1.5 : 1} strokeDasharray={f === 1 ? undefined : '3 3'} />
      ))}
      {data.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--line)" />; })}
      <polygon points={poly((i) => (data[i].cumplimiento ?? 0) / 100)} fill="var(--accent)" fillOpacity={0.22} stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
      {data.map((o, i) => {
        const [x, y] = pt(i, (o.cumplimiento ?? 0) / 100);
        const [lx, ly] = pt(i, 1.2);
        const anchor = Math.abs(lx - c) < 6 ? 'middle' : lx > c ? 'start' : 'end';
        const on = active === o.op;
        return (
          <g key={o.op} className="cursor-pointer" onClick={() => onPick(o.op)} role="button" aria-label={`${o.op}: ver detalle`}>
            <circle cx={x} cy={y} r={on ? 7 : 5} fill={o.cumplimiento === null ? 'var(--panel)' : opc(o.op)} stroke={opc(o.op)} strokeWidth={2} />
            <text x={lx} y={ly - 2} textAnchor={anchor} fontSize={11} fontWeight={600} fill={opc(o.op)}>{o.op}</text>
            <text x={lx} y={ly + 11} textAnchor={anchor} fontSize={10} fill="var(--muted)">{pct(o.cumplimiento)}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Tres segmentos: puntaje del lineamiento sobre 3. */
function LevelBar({ l }: { l: BrechaLineamiento }) {
  const ink = LEVEL_INK[l.nivel] ?? 'var(--faint)';
  return (
    <div className="flex items-center gap-1" aria-label={`${l.nivel}${l.puntaje === null ? '' : `, ${l.puntaje} de 3`}`}>
      {[1, 2, 3].map((n) => <span key={n} className="h-2 w-6 rounded-full" style={{ background: l.puntaje !== null && l.puntaje >= n ? ink : 'var(--panel-3)' }} />)}
    </div>
  );
}
const LevelPill = ({ n }: { n: string }) => <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(LEVEL_INK[n] ?? 'var(--faint)', 16), color: LEVEL_INK[n] ?? 'var(--faint)' }}><i className="size-1.5 rounded-full" style={{ background: 'currentColor' }} />{n}</span>;
const OpChip = ({ op }: { op: string }) => <b className="inline-block flex-none rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: tint(opc(op), 20), color: opc(op) }}>{op}</b>;

/** Texto largo recortado a unas líneas, con «Leer más». */
function Clamp({ text, lines = 2, className = '' }: { text: string; lines?: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > lines * 95;
  return (
    <p className={`m-0 ${className}`}>
      <span className={open || !long ? '' : lines === 2 ? 'line-clamp-2' : 'line-clamp-3'}>{text}</span>
      {long && <button type="button" onClick={() => setOpen((v) => !v)} className="ml-1 cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-[var(--accent)] underline underline-offset-2">{open ? 'Ver menos' : 'Leer más'}</button>}
    </p>
  );
}

type Tab = 'resumen' | 'objetivos' | 'brechas' | 'matrices';

export function BrechasView({ md, data }: { md: string; data?: BrechasPnt | null }) {
  const [tab, setTab] = useState<Tab>('resumen');
  const [op, setOp] = useState('');
  const [mag, setMag] = useState('');
  const [fop, setFop] = useState('');
  const [showNo, setShowNo] = useState(false);
  const objetivos = data?.objetivos ?? [];
  const current = objetivos.find((o) => o.op === op) ?? objetivos.find((o) => o.aplicables > 0) ?? objetivos[0];
  /* Una tabla cortada deja filas a medias (sin magnitud): no se pintan y se avisa. */
  const incompleta = !!data && (data.brechas.length === 0 || data.brechas.some((b) => !b.magnitud));
  const brechas = useMemo(() => [...(data?.brechas ?? [])].filter((b) => b.magnitud).sort((a, b) => (MAG_ORDER[a.magnitud] ?? 3) - (MAG_ORDER[b.magnitud] ?? 3)), [data]);
  if (!data || objetivos.length < 3) return <div className="md"><ReportBody md={md} /></div>;
  const r = data.resumen;
  const pick = (o: string) => { setOp(o); setTab('objetivos'); };
  const shown = brechas.filter((b) => (!mag || b.magnitud === mag) && (!fop || b.op === fop));
  const detalle = current?.detalle ?? [];
  const aplican = detalle.filter((l) => l.aplica), noAplican = detalle.filter((l) => !l.aplica);
  const weakest = [...objetivos].filter((o) => o.cumplimiento !== null).sort((a, b) => (a.cumplimiento ?? 0) - (b.cumplimiento ?? 0))[0];
  const atMin = weakest ? objetivos.filter((o) => o.cumplimiento === weakest.cumplimiento) : [];
  const tabs: [Tab, string][] = [['resumen', 'Panorama'], ['objetivos', 'Objetivos'], ['brechas', `Brechas y plan${brechas.length ? ` · ${brechas.length}` : ''}`], ['matrices', 'Matrices']];
  const levels = [['Alto', r.alto], ['Medio', r.medio], ['Bajo', r.bajo], ['Sin evidencia', r.sinEvidencia]] as const;
  const levelTotal = levels.reduce((a, [, n]) => a + n, 0) || 1;
  const gapsBy = (o: string) => ({ Alta: brechas.filter((b) => b.op === o && b.magnitud === 'Alta').length, Media: brechas.filter((b) => b.op === o && b.magnitud === 'Media').length, Baja: brechas.filter((b) => b.op === o && b.magnitud === 'Baja').length });
  const maxGaps = Math.max(1, ...objetivos.map((o) => brechas.filter((b) => b.op === o.op).length));
  const chip = (on: boolean) => `cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${on ? 'border-transparent bg-[var(--solid-bg)] text-[var(--solid-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--text)]'}`;
  const seg = (on: boolean) => `cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${on ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;

  return (
    <section className="tw-iso @container my-2 space-y-4 text-[var(--text)]" aria-label="Brechas frente a la Política Nacional de Transformación Digital">
      <header>
        <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Brechas frente a la PNTD 2030</h2>
        <p className="m-0 mt-1 max-w-[62ch] text-sm leading-snug text-[var(--muted)]">Qué tan alineada está la empresa con los objetivos de la Política Nacional de Transformación Digital, dónde están las brechas y cómo cerrarlas.</p>
      </header>

      {/* Veredicto global */}
      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border p-4 sm:p-5" style={{ background: tint(scoreInk(data.cumplimientoGlobal), 9), borderColor: tint(scoreInk(data.cumplimientoGlobal), 38) }}>
          <span className={lbl}>Alineamiento global</span>
          <div className="mt-1 flex items-end gap-3"><b className="font-[family-name:var(--display)] text-5xl font-extrabold tabular-nums leading-none" style={{ color: scoreInk(data.cumplimientoGlobal) }}>{pct(data.cumplimientoGlobal)}</b><span className="pb-1 text-sm font-semibold text-[var(--muted)]">{data.cumplimientoGlobal === null ? 'sin datos' : data.cumplimientoGlobal >= 67 ? 'madurez alta' : data.cumplimientoGlobal >= 34 ? 'madurez media' : 'madurez baja'}</span></div>
          <p className="m-0 mt-2 text-sm leading-snug text-[var(--muted)]">Aplican {r.aplicables} de {r.lineamientos} lineamientos{weakest ? <>; el punto más débil es {atMin.length > 1 ? <b className="text-[var(--text)]">{atMin.map((o) => o.op).join(', ')}</b> : <b className="text-[var(--text)]">{weakest.op} · {SHORT[weakest.op] ?? weakest.nombre}</b>} ({pct(weakest.cumplimiento)})</> : null}.</p>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 sm:p-5">
          <span className={lbl}>Nivel de los lineamientos</span>
          <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label={levels.map(([l, n]) => `${l}: ${n}`).join(', ')}>
            {levels.filter(([, n]) => n > 0).map(([l, n]) => <i key={l} className="block h-full" style={{ width: `${(n / levelTotal) * 100}%`, background: LEVEL_INK[l] }} />)}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{levels.map(([l, n]) => <span key={l} className="flex items-center gap-1.5 text-xs text-[var(--muted)]"><i className="size-2 rounded-full" style={{ background: LEVEL_INK[l] }} /><b className="text-[var(--text)]">{n}</b> {l}</span>)}</div>
          <span className={`${lbl} mt-4`}>Brechas por magnitud</span>
          <div className="mt-2 grid grid-cols-3 gap-2">{([['Alta', r.brechasAlta], ['Media', r.brechasMedia], ['Baja', r.brechasBaja]] as const).map(([m, n]) => (
            <button key={m} type="button" onClick={() => { setMag(mag === m ? '' : m); setTab('brechas'); }} className="cursor-pointer rounded-xl p-2 text-center transition-transform hover:-translate-y-0.5" style={{ background: tint(MAG_INK[m], 12) }}>
              <b className="block font-[family-name:var(--display)] text-2xl font-extrabold tabular-nums leading-none" style={{ color: MAG_INK[m] }}>{n}</b><span className="mt-0.5 block text-[11px] font-semibold text-[var(--muted)]">{m}</span>
            </button>))}</div>
        </div>
      </div>

      <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas de brechas">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={seg(tab === k)}>{l}</button>)}
      </div>

      {tab === 'resumen' && (
        <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(260px,360px)_minmax(0,1fr)]">
          <figure className="m-0 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3">
            <Radar data={objetivos} active={current?.op ?? ''} onPick={pick} />
            <figcaption className="mt-2 text-center text-xs text-[var(--muted)]">100 % = lineamientos con nivel Alto. Pulsa un vértice para ver el objetivo.</figcaption>
          </figure>
          <div className="space-y-3">
            <ul className="m-0 grid list-none gap-2 p-0">
              {objetivos.map((o) => { const g = gapsBy(o.op), n = g.Alta + g.Media + g.Baja, weak = weakest?.cumplimiento === o.cumplimiento && o.cumplimiento !== null; return (
                <li key={o.op}>
                  <button type="button" onClick={() => pick(o.op)} className="block w-full cursor-pointer rounded-2xl border bg-[var(--panel)] p-3 text-left transition-all hover:-translate-y-0.5" style={{ borderColor: weak ? tint(scoreInk(o.cumplimiento), 55) : 'var(--line)' }}>
                    <span className="flex items-center gap-2.5"><OpChip op={o.op} /><span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{SHORT[o.op] ?? o.nombre}</span>
                      {n > 0 && <span className="flex-none rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(g.Alta ? 'var(--c-red)' : 'var(--c-amber)', 16), color: g.Alta ? 'var(--c-red)' : 'var(--c-amber)' }}>{n} {n === 1 ? 'brecha' : 'brechas'}</span>}
                      <b className="w-14 flex-none text-right font-[family-name:var(--display)] text-lg font-extrabold tabular-nums" style={{ color: scoreInk(o.cumplimiento) }}>{pct(o.cumplimiento)}</b></span>
                    <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${o.cumplimiento ?? 0}%`, background: opc(o.op) }} /></span>
                    {/* mapa de calor: un cuadro por lineamiento, coloreado por nivel */}
                    <span className="mt-2 flex flex-wrap gap-1" aria-label={`Lineamientos de ${o.op}`}>{o.detalle.map((l) => <i key={l.codigo} title={`${l.codigo} · ${l.nombre} · ${l.aplica ? l.nivel : 'No aplica'}`} className="block size-3 rounded-[4px]" style={{ background: l.aplica ? LEVEL_INK[l.nivel] : 'transparent', border: l.aplica ? 0 : '1.5px dashed var(--line-strong)' }} />)}</span>
                  </button>
                </li>); })}
            </ul>
            <p className="m-0 text-xs text-[var(--muted)]">Cada cuadro pequeño es un lineamiento: verde Alto, ámbar Medio, rojo Bajo, gris sin evidencia, punteado no aplica.</p>
          </div>
        </div>
      )}

      {tab === 'objetivos' && current && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-6" role="tablist" aria-label="Objetivos prioritarios">
            {objetivos.map((o) => { const on = current.op === o.op; return (
              <button key={o.op} role="tab" aria-selected={on} onClick={() => setOp(o.op)} title={o.nombre} className="cursor-pointer rounded-2xl border p-2.5 text-left transition-colors" style={{ background: tint(opc(o.op), on ? 16 : 6), borderColor: on ? opc(o.op) : tint(opc(o.op), 28) }}>
                <span className="flex items-center justify-between gap-1"><OpChip op={o.op} /><b className="font-[family-name:var(--display)] text-base font-extrabold tabular-nums" style={{ color: scoreInk(o.cumplimiento) }}>{pct(o.cumplimiento)}</b></span>
                <span className="mt-1 block truncate text-xs font-semibold text-[var(--muted)]">{SHORT[o.op] ?? o.nombre}</span>
              </button>); })}
          </div>
          <div className="rounded-2xl border p-4" style={{ background: tint(opc(current.op), 8), borderColor: tint(opc(current.op), 35) }}>
            <h3 className="m-0 flex flex-wrap items-center gap-2 font-[family-name:var(--display)] text-base font-bold leading-snug"><OpChip op={current.op} />{current.nombre}</h3>
            <p className="m-0 mt-1 text-sm text-[var(--muted)]">{current.aplicables} de {current.lineamientos} lineamientos aplican a la empresa.</p>
          </div>
          {detalle.length === 0 && <p className="m-0 text-sm text-[var(--muted)]">El analista no evaluó lineamientos de este objetivo.</p>}
          <ul className="m-0 grid list-none gap-2.5 p-0 @3xl:grid-cols-2">
            {aplican.map((l) => (
              <li key={l.codigo} className="flex flex-col gap-2 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
                <div className="flex items-center gap-2"><b className="rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: tint(opc(current.op), 20), color: opc(current.op) }}>{l.codigo}</b><LevelPill n={l.nivel} /><span className="ml-auto"><LevelBar l={l} /></span></div>
                <h4 className="m-0 font-[family-name:var(--display)] text-[14.5px] font-bold leading-snug">{l.nombre}</h4>
                {l.situacion && <Clamp text={l.situacion} lines={3} className="text-[13px] leading-relaxed text-[var(--muted)]" />}
              </li>
            ))}
          </ul>
          {noAplican.length > 0 && (
            <div>
              <button type="button" className="btn ghost sm" onClick={() => setShowNo((v) => !v)} aria-expanded={showNo}>{showNo ? 'Ocultar' : 'Ver'} los {noAplican.length} que no aplican</button>
              {showNo && <ul className="m-0 mt-2 grid list-none gap-1.5 p-0 @3xl:grid-cols-2">{noAplican.map((l) => <li key={l.codigo} className="rounded-xl border border-dashed border-[var(--line-strong)] px-3 py-2 text-sm text-[var(--muted)]"><span className="mr-2 font-mono text-xs">{l.codigo}</span>{l.nombre}</li>)}</ul>}
            </div>
          )}
        </div>
      )}

      {tab === 'brechas' && (
        <div className="space-y-4">
          {incompleta && (
            <p role="status" className="m-0 max-w-[75ch] rounded-xl px-3 py-2 text-sm leading-relaxed" style={{ background: tint('var(--warn)', 12) }}>
              La matriz de brechas llegó {data.brechas.length === 0 ? 'vacía' : 'cortada'}: el alineamiento por lineamiento es válido, pero {brechas.length ? 'faltan brechas por mostrar' : 'no hay brechas que listar'}. Usa «Regenerar» para completarla.
            </p>
          )}
          {brechas.length > 0 && (
            <>
              {/* Brechas por objetivo, apiladas por magnitud */}
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4">
                <span className={lbl}>Brechas por objetivo</span>
                <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
                  {objetivos.map((o) => { const g = gapsBy(o.op), n = g.Alta + g.Media + g.Baja; return (
                    <li key={o.op}><button type="button" onClick={() => setFop(fop === o.op ? '' : o.op)} aria-pressed={fop === o.op} className="grid w-full cursor-pointer grid-cols-[3rem_1fr_2rem] items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-[var(--panel-2)]" style={fop === o.op ? { background: tint(opc(o.op), 12) } : undefined}>
                      <OpChip op={o.op} />
                      <span className="flex h-3 overflow-hidden rounded-full bg-[var(--panel-3)]">{(['Alta', 'Media', 'Baja'] as const).map((m) => g[m] > 0 && <i key={m} className="block h-full" style={{ width: `${(g[m] / maxGaps) * 100}%`, background: MAG_INK[m] }} title={`${m}: ${g[m]}`} />)}</span>
                      <b className="text-right text-sm tabular-nums">{n}</b>
                    </button></li>); })}
                </ul>
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por magnitud">
                {([['', `Todas ${brechas.length}`], ['Alta', `Alta ${r.brechasAlta}`], ['Media', `Media ${r.brechasMedia}`], ['Baja', `Baja ${r.brechasBaja}`]] as const).map(([k, l]) => (
                  <button key={k || 'all'} onClick={() => setMag(k)} aria-pressed={mag === k} className={chip(mag === k)}>{k && <i className="mr-1.5 inline-block size-2 rounded-full" style={{ background: MAG_INK[k] }} />}{l}</button>
                ))}
                {fop && <button onClick={() => setFop('')} className="cursor-pointer rounded-full border border-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)]">Objetivo {fop} ×</button>}
              </div>
              {shown.length === 0 ? <p className="m-0 rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center text-sm text-[var(--muted)]">Ninguna brecha cumple los filtros.</p> : (
                <ul className="m-0 grid list-none gap-3 p-0">
                  {shown.map((b) => { const mi = MAG_INK[b.magnitud] ?? 'var(--muted)'; return (
                    <li key={b.id + b.lineamiento} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
                      <div className="flex flex-wrap items-center gap-2 px-4 pb-1 pt-3.5">
                        <b className="font-mono text-xs">{b.id}</b>
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide" style={{ background: tint(mi, 16), color: mi }}>Magnitud {b.magnitud}</span>
                        {b.op && <OpChip op={b.op} />}
                        {b.lineamiento && <span className="text-xs text-[var(--muted)]">Lineamiento {b.lineamiento}</span>}
                        {b.vital && !/sin (vital|estrategia)/i.test(b.vital) && <span className="ml-auto rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold" style={/^(FO|FA|DO|DA)\d/i.test(b.vital) ? { background: tint(catVar(codeCat(b.vital)), 20), color: catVar(codeCat(b.vital)) } : { background: 'var(--panel-3)', color: 'var(--muted)' }}>{b.vital}</span>}
                      </div>
                      <Clamp text={b.brecha} lines={3} className="max-w-[78ch] px-4 pb-3 text-[14.5px] font-semibold leading-snug" />
                      {(b.accion || b.std || b.plazo) && (
                        <div className="border-t border-[var(--line)] bg-[var(--panel-2)] px-4 py-3">
                          {b.accion && <p className="m-0 max-w-[78ch] text-sm leading-relaxed"><span className={`${lbl} mb-0.5`} style={{ color: 'var(--c-green)' }}>Plan de cierre</span>{b.accion}</p>}
                          {(b.std || b.plazo) && <div className="mt-2 flex flex-wrap gap-1.5">{b.std && <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-0.5 text-xs font-semibold">S/TD: {b.std}</span>}{b.plazo && <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: tint('var(--c-blue)', 16), color: 'var(--c-blue)' }}>Plazo: {b.plazo}</span>}</div>}
                        </div>
                      )}
                    </li>); })}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'matrices' && <div className="md"><ReportBody md={md} /></div>}
    </section>
  );
}
