import { useMemo, useState } from 'react';
import type { BrechaLineamiento, BrechasPnt } from '../lib/types';
import { catVar, codeCat } from '../lib/cat';
import { ReportBody } from './ReportBody';

/** Pestaña «Brechas PNTD»: alineamiento de la empresa con los objetivos prioritarios de la Política Nacional de Transformación Digital al 2030.
 *  Cuatro vistas (Resumen, Objetivos, Brechas y plan, Matrices) en lugar de una sola página larga. */

const SHORT: Record<string, string> = { OP1: 'Acceso digital', OP2: 'Economía digital', OP3: 'Servicios públicos', OP4: 'Talento digital', OP5: 'Seguridad y confianza', OP6: 'Ética e innovación' };
const LEVEL_INK: Record<string, string> = { Alto: 'var(--ok)', Medio: 'var(--warn)', Bajo: 'var(--danger)', 'Sin evidencia': 'var(--faint)', 'No aplica': 'var(--line-strong)' };
const MAG_INK: Record<string, string> = { Alta: 'var(--danger)', Media: 'var(--warn)', Baja: 'var(--muted)' };
const MAG_ORDER: Record<string, number> = { Alta: 0, Media: 1, Baja: 2 };
/** Un color categórico por objetivo, como los cuadrantes del FODA. */
const OPC: Record<string, string> = { OP1: 'var(--c-blue)', OP2: 'var(--c-green)', OP3: 'var(--c-violet)', OP4: 'var(--c-amber)', OP5: 'var(--c-red)', OP6: 'var(--c-teal)' };
const opc = (op: string) => OPC[op] ?? 'var(--muted)';

const pct = (v: number | null) => (v === null ? 'n/a' : `${v} %`);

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

function LevelBar({ l }: { l: BrechaLineamiento }) {
  const ink = LEVEL_INK[l.nivel] ?? 'var(--faint)';
  return (
    <div className="flex items-center gap-1" aria-label={`${l.nivel}${l.puntaje === null ? '' : `, ${l.puntaje} de 3`}`}>
      {[1, 2, 3].map((s) => <span key={s} className="h-1.5 w-5 rounded-full" style={{ background: l.puntaje !== null && l.puntaje >= s ? ink : 'var(--panel-3)' }} />)}
    </div>
  );
}

const Dot = ({ ink, children }: { ink: string; children: React.ReactNode }) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-[var(--muted)]"><i className="size-1.5 rounded-full" style={{ background: ink }} />{children}</span>;
const OpCode = ({ op }: { op: string }) => <span className="w-10 flex-none font-mono text-xs font-semibold" style={{ color: opc(op) }}>{op}</span>;

/** Texto largo recortado a unas líneas, con «Leer más». */
function Clamp({ text, lines = 2, className = '' }: { text: string; lines?: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > lines * 95;
  return (
    <p className={`m-0 ${className}`}>
      <span className={open || !long ? '' : lines === 2 ? 'line-clamp-2' : 'line-clamp-3'}>{text}</span>
      {long && <button type="button" onClick={() => setOpen((v) => !v)} className="ml-1 cursor-pointer border-0 bg-transparent p-0 text-xs text-[var(--accent)] underline underline-offset-2">{open ? 'Ver menos' : 'Leer más'}</button>}
    </p>
  );
}

type Tab = 'resumen' | 'objetivos' | 'brechas' | 'matrices';

export function BrechasView({ md, data }: { md: string; data?: BrechasPnt | null }) {
  const [tab, setTab] = useState<Tab>('resumen');
  const [op, setOp] = useState('');
  const [mag, setMag] = useState('');
  const [showNo, setShowNo] = useState(false);
  const objetivos = data?.objetivos ?? [];
  const current = objetivos.find((o) => o.op === op) ?? objetivos.find((o) => o.aplicables > 0) ?? objetivos[0];
  /* Una tabla cortada deja filas a medias (sin magnitud): no se pintan y se avisa. */
  const incompleta = !!data && (data.brechas.length === 0 || data.brechas.some((b) => !b.magnitud));
  const brechas = useMemo(() => [...(data?.brechas ?? [])].filter((b) => b.magnitud).sort((a, b) => (MAG_ORDER[a.magnitud] ?? 3) - (MAG_ORDER[b.magnitud] ?? 3)), [data]);
  if (!data || objetivos.length < 3) return <div className="md"><ReportBody md={md} /></div>;
  const r = data.resumen;
  const pick = (o: string) => { setOp(o); setTab('objetivos'); };
  const shown = mag ? brechas.filter((b) => b.magnitud === mag) : brechas;
  const detalle = current?.detalle ?? [];
  const aplican = detalle.filter((l) => l.aplica), noAplican = detalle.filter((l) => !l.aplica);
  const weakest = [...objetivos].filter((o) => o.cumplimiento !== null).sort((a, b) => (a.cumplimiento ?? 0) - (b.cumplimiento ?? 0))[0];
  const atMin = weakest ? objetivos.filter((o) => o.cumplimiento === weakest.cumplimiento) : [];
  const tabs: [Tab, string][] = [['resumen', 'Resumen'], ['objetivos', 'Objetivos'], ['brechas', `Brechas${brechas.length ? ` · ${brechas.length}` : ''}`], ['matrices', 'Matrices']];
  const link = (on: boolean) => `cursor-pointer rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${on ? 'bg-[var(--panel-3)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;

  return (
    <section className="space-y-5 text-[var(--text)]" aria-label="Brechas frente a la Política Nacional de Transformación Digital">
      <header>
        <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-semibold tracking-tight">Brechas frente a la PNTD 2030</h2>
        <p className="m-0 mt-1 max-w-[62ch] text-sm leading-snug text-[var(--muted)]">Alineamiento global de {pct(data.cumplimientoGlobal)}: aplican {r.aplicables} de {r.lineamientos} lineamientos{r.brechasAlta ? ` y hay ${r.brechasAlta} ${r.brechasAlta === 1 ? 'brecha alta' : 'brechas altas'}` : ''}.</p>
      </header>

      <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas de brechas">
        {tabs.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-[13px] transition-colors ${tab === k ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>{l}</button>
        ))}
      </div>

      {tab === 'resumen' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <Dot ink={LEVEL_INK.Alto}>{r.alto} Alto</Dot><Dot ink={LEVEL_INK.Medio}>{r.medio} Medio</Dot><Dot ink={LEVEL_INK.Bajo}>{r.bajo} Bajo</Dot><Dot ink={LEVEL_INK['Sin evidencia']}>{r.sinEvidencia} Sin evidencia</Dot>
          </div>
          <div className="grid items-start gap-8 md:grid-cols-[minmax(240px,340px)_1fr]">
            <figure className="m-0">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3"><Radar data={objetivos} active={current?.op ?? ''} onPick={pick} /></div>
              <figcaption className="mt-2 text-center text-xs text-[var(--muted)]">100 % = lineamientos con nivel Alto. Toca un vértice para ver el objetivo.</figcaption>
            </figure>
            <div>
              <ul className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
                {objetivos.map((o) => (
                  <li key={o.op}>
                    <button type="button" onClick={() => pick(o.op)} className="grid w-full cursor-pointer grid-cols-[2.5rem_1fr_auto] items-center gap-x-3 gap-y-1.5 px-1 py-3 text-left transition-colors hover:bg-[var(--panel-2)]">
                      <OpCode op={o.op} />
                      <span className="min-w-0 truncate text-[15px]">{SHORT[o.op] ?? o.nombre}</span>
                      <span className="w-12 text-right font-mono text-xs text-[var(--muted)]">{pct(o.cumplimiento)}</span>
                      <span className="col-start-2 col-end-4 block h-1 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${o.cumplimiento ?? 0}%`, background: opc(o.op) }} /></span>
                    </button>
                  </li>
                ))}
              </ul>
              {weakest && <p className="m-0 mt-3 text-sm leading-relaxed text-[var(--muted)]">{atMin.length > 1 ? `${atMin.length} objetivos comparten el menor cumplimiento (${pct(weakest.cumplimiento)}): ${atMin.map((o) => o.op).join(', ')}.` : `El objetivo más débil es ${weakest.op} (${SHORT[weakest.op] ?? weakest.nombre}), con ${pct(weakest.cumplimiento)}.`}</p>}
              {brechas.length > 0 && <button onClick={() => setTab('brechas')} className="btn ghost sm mt-3">Ver las {brechas.length} brechas</button>}
            </div>
          </div>
        </div>
      )}

      {tab === 'objetivos' && current && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Objetivos prioritarios">
            {objetivos.map((o) => (
              <button key={o.op} role="tab" aria-selected={current.op === o.op} onClick={() => setOp(o.op)} title={o.nombre} className={link(current.op === o.op)}>
                <span className="font-mono text-xs" style={{ color: opc(o.op) }}>{o.op}</span> <span className="text-xs">{pct(o.cumplimiento)}</span>
              </button>
            ))}
          </div>
          <div>
            <h3 className="m-0 font-[family-name:var(--display)] text-lg font-medium leading-snug"><span className="font-mono text-xs" style={{ color: opc(current.op) }}>{current.op}</span> {current.nombre}</h3>
            <p className="m-0 mt-1 text-sm text-[var(--muted)]">{current.aplicables} de {current.lineamientos} lineamientos aplican a la empresa.</p>
          </div>
          {detalle.length === 0 && <p className="m-0 text-sm text-[var(--muted)]">El analista no evaluó lineamientos de este objetivo.</p>}
          <ul className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
            {aplican.map((l) => (
              <li key={l.codigo} className="py-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="min-w-0 flex-[1_1_18rem] text-[15px] leading-snug"><span className="mr-2 font-mono text-xs" style={{ color: opc(current.op) }}>{l.codigo}</span>{l.nombre}</span>
                  <span className="flex flex-none items-center gap-2"><LevelBar l={l} /><span className="w-20 text-xs text-[var(--muted)]">{l.nivel}</span></span>
                </div>
                {l.situacion && <Clamp text={l.situacion} lines={2} className="mt-1 max-w-[75ch] text-sm leading-relaxed text-[var(--muted)]" />}
              </li>
            ))}
          </ul>
          {noAplican.length > 0 && (
            <div>
              <button type="button" className="btn ghost sm" onClick={() => setShowNo((v) => !v)} aria-expanded={showNo}>{showNo ? 'Ocultar' : 'Ver'} los {noAplican.length} que no aplican</button>
              {showNo && <ul className="m-0 mt-2 list-none space-y-1 p-0">{noAplican.map((l) => <li key={l.codigo} className="text-sm text-[var(--muted)]"><span className="mr-2 font-mono text-xs">{l.codigo}</span>{l.nombre}</li>)}</ul>}
            </div>
          )}
        </div>
      )}

      {tab === 'brechas' && (
        <div className="space-y-4">
          {incompleta && (
            <p role="status" className="m-0 max-w-[75ch] text-sm leading-relaxed text-[var(--muted)]">
              La matriz de brechas llegó {data.brechas.length === 0 ? 'vacía' : 'cortada'}: el alineamiento por lineamiento es válido, pero {brechas.length ? 'faltan brechas por mostrar' : 'no hay brechas que listar'}. Usa «Regenerar» para completarla.
            </p>
          )}
          {brechas.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrar por magnitud">
                {([['', `Todas ${brechas.length}`], ['Alta', `Alta ${r.brechasAlta}`], ['Media', `Media ${r.brechasMedia}`], ['Baja', `Baja ${r.brechasBaja}`]] as const).map(([k, l]) => (
                  <button key={k || 'all'} onClick={() => setMag(k)} aria-pressed={mag === k} className={link(mag === k)}>{l}</button>
                ))}
              </div>
              <ul className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
                {shown.map((b) => (
                  <li key={b.id + b.lineamiento} className="py-4">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                      <span className="font-mono font-semibold text-[var(--text)]">{b.id}</span>
                      <Dot ink={MAG_INK[b.magnitud] ?? 'var(--muted)'}>{b.magnitud}</Dot>
                      {b.lineamiento && <span>Lineamiento {b.lineamiento}</span>}
                      {b.vital && !/sin (vital|estrategia)/i.test(b.vital) && <span className="font-mono" style={{ color: /^(FO|FA|DO|DA)\d/i.test(b.vital) ? catVar(codeCat(b.vital)) : undefined }}>{b.vital}</span>}
                    </div>
                    <Clamp text={b.brecha} lines={3} className="mt-1.5 max-w-[75ch] text-[15px] leading-snug" />
                    {b.accion && <p className="m-0 mt-2 max-w-[75ch] text-sm leading-relaxed text-[var(--muted)]"><span className="text-[var(--text)]">Plan de cierre:</span> {b.accion}</p>}
                    {(b.std || b.plazo) && <p className="m-0 mt-1.5 text-xs text-[var(--muted)]">{[b.std && `S/TD: ${b.std}`, b.plazo && `Plazo: ${b.plazo}`].filter(Boolean).join(' · ')}</p>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {tab === 'matrices' && <div className="md"><ReportBody md={md} /></div>}
    </section>
  );
}
