import { useMemo, useState } from 'react';
import type { BrechaLineamiento, BrechasPnt } from '../lib/types';
import { ReportBody } from './ReportBody';

/** Pestaña «Brechas PNTD»: alineamiento de la empresa con los objetivos prioritarios de la Política Nacional de Transformación Digital al 2030.
 *  Cuatro vistas (Resumen, Objetivos, Brechas y plan, Matrices) en lugar de una sola página larga. */

const SHORT: Record<string, string> = { OP1: 'Acceso digital', OP2: 'Economía digital', OP3: 'Servicios públicos', OP4: 'Talento digital', OP5: 'Seguridad y confianza', OP6: 'Ética e innovación' };
const LEVEL_INK: Record<string, string> = { Alto: 'var(--ok)', Medio: 'var(--warn)', Bajo: 'var(--danger)', 'Sin evidencia': 'var(--faint)', 'No aplica': 'var(--line-strong)' };
const MAG_INK: Record<string, string> = { Alta: 'var(--danger)', Media: 'var(--warn)', Baja: 'var(--muted)' };
const MAG_ORDER: Record<string, number> = { Alta: 0, Media: 1, Baja: 2 };
const card = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)]';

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
          <g key={o.op} className="cursor-pointer" onClick={() => onPick(o.op)}>
            <circle cx={x} cy={y} r={on ? 6 : 4} fill={o.cumplimiento === null ? 'var(--panel)' : 'var(--accent)'} stroke="var(--accent)" strokeWidth={2} />
            <text x={lx} y={ly - 2} textAnchor={anchor} fontSize={11} fontWeight={700} fill={on ? 'var(--accent)' : 'var(--text)'}>{o.op}</text>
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

function Chip({ ink, children }: { ink: string; children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--panel-3)] px-2.5 py-1 text-[11px] font-semibold" style={{ color: ink }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: ink }} />{children}</span>;
}

function Stat({ label, value, ink, onClick }: { label: string; value: React.ReactNode; ink?: string; onClick?: () => void }) {
  const body = <><span className="block text-2xl font-bold leading-none" style={{ color: ink }}>{value}</span><span className="mt-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</span></>;
  return onClick
    ? <button type="button" onClick={onClick} className={`${card} cursor-pointer px-3.5 py-3 text-left hover:bg-[var(--panel-2)]`}>{body}</button>
    : <div className={`${card} px-3.5 py-3`}>{body}</div>;
}

/** Texto largo recortado a unas líneas, con «Leer más». */
function Clamp({ text, lines = 2, className = '' }: { text: string; lines?: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > lines * 95;
  return (
    <p className={`m-0 ${className}`}>
      <span className={open || !long ? '' : lines === 2 ? 'line-clamp-2' : 'line-clamp-3'}>{text}</span>
      {long && <button type="button" onClick={() => setOpen((v) => !v)} className="mt-0.5 cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold text-[var(--text)] underline underline-offset-2">{open ? 'Ver menos' : 'Leer más'}</button>}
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
  /* Una tabla cortada deja filas a medias (sin magnitud): no se pintan como tarjetas y se avisa. */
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
  const tabs: [Tab, string][] = [['resumen', 'Resumen'], ['objetivos', 'Objetivos'], ['brechas', `Brechas y plan${brechas.length ? ` · ${brechas.length}` : ''}`], ['matrices', 'Matrices y referencias']];

  return (
    <section className="space-y-4 text-[var(--text)]" aria-label="Brechas frente a la Política Nacional de Transformación Digital">
      <header>
        <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Brechas frente a la PNTD 2030</h2>
        <p className="m-0 mt-1 text-[13px] text-[var(--muted)]">{data.politica}</p>
      </header>

      <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas de brechas">
        {tabs.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-all ${tab === k ? 'bg-[var(--panel)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>{l}</button>
        ))}
      </div>

      {tab === 'resumen' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <Stat label="Alineamiento global" value={pct(data.cumplimientoGlobal)} />
            <Stat label={`Lineamientos que aplican (de ${r.lineamientos})`} value={r.aplicables} />
            <Stat label="Sin evidencia" value={r.sinEvidencia} ink={LEVEL_INK['Sin evidencia']} />
            <Stat label="Brechas altas" value={r.brechasAlta} ink={r.brechasAlta ? 'var(--danger)' : undefined} onClick={brechas.length ? () => { setMag('Alta'); setTab('brechas'); } : undefined} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip ink={LEVEL_INK.Alto}>{r.alto} Alto</Chip><Chip ink={LEVEL_INK.Medio}>{r.medio} Medio</Chip><Chip ink={LEVEL_INK.Bajo}>{r.bajo} Bajo</Chip><Chip ink={LEVEL_INK['Sin evidencia']}>{r.sinEvidencia} Sin evidencia</Chip>
          </div>
          <div className="grid items-start gap-4 md:grid-cols-[minmax(240px,340px)_1fr]">
            <div className={`${card} p-3`}>
              <Radar data={objetivos} active={current?.op ?? ''} onPick={pick} />
              <p className="m-0 mt-1 text-center text-[11px] text-[var(--muted)]">100 % = lineamientos con nivel Alto</p>
            </div>
            <div className={`${card} p-3.5`}>
              <h3 className="m-0 mb-2 text-[13px] font-bold uppercase tracking-wide text-[var(--muted)]">Cumplimiento por objetivo</h3>
              <ul className="m-0 grid list-none gap-1 p-0">
                {objetivos.map((o) => (
                  <li key={o.op}>
                    <button type="button" onClick={() => pick(o.op)} className="grid w-full cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-lg border-0 bg-transparent px-2 py-1.5 text-left hover:bg-[var(--panel-2)]">
                      <b className="text-[12px]">{o.op}</b>
                      <span className="min-w-0"><span className="block truncate text-[13px]">{SHORT[o.op] ?? o.nombre}</span><span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${o.cumplimiento ?? 0}%` }} /></span></span>
                      <span className="w-12 text-right text-[13px] font-semibold">{pct(o.cumplimiento)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {weakest && <p className="m-0 mt-2.5 rounded-lg bg-[var(--panel-2)] px-3 py-2 text-[12px] leading-snug text-[var(--muted)]">{atMin.length > 1 ? <><b className="text-[var(--text)]">{atMin.length} objetivos</b> comparten el menor cumplimiento ({pct(weakest.cumplimiento)}): {atMin.map((o) => o.op).join(', ')}.</> : <>Objetivo más débil: <b className="text-[var(--text)]">{weakest.op} · {SHORT[weakest.op] ?? weakest.nombre}</b> ({pct(weakest.cumplimiento)}).</>}</p>}
            </div>
          </div>
        </div>
      )}

      {tab === 'objetivos' && current && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Objetivos prioritarios">
            {objetivos.map((o) => (
              <button key={o.op} role="tab" aria-selected={current.op === o.op} onClick={() => setOp(o.op)} title={o.nombre}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12px] font-semibold ${current.op === o.op ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel)] text-[var(--text)] hover:bg-[var(--hover)]'}`}>
                {o.op} <span className="opacity-70">{pct(o.cumplimiento)}</span>
              </button>
            ))}
          </div>
          <div className={`${card} p-3.5`}>
            <h3 className="m-0 text-[15px] font-bold">{current.op}. {current.nombre}</h3>
            <p className="m-0 mb-3 text-[12px] text-[var(--muted)]">{current.aplicables} de {current.lineamientos} lineamientos aplican a la empresa</p>
            {detalle.length === 0 && <p className="m-0 text-[13px] text-[var(--muted)]">El analista no evaluó lineamientos de este objetivo.</p>}
            <ul className="m-0 grid list-none gap-2 p-0">
              {aplican.map((l) => (
                <li key={l.codigo} className="rounded-xl bg-[var(--panel-2)] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 text-[13px] font-semibold"><span className="mr-1.5 text-[var(--muted)]">{l.codigo}</span>{l.nombre}</span>
                    <span className="flex shrink-0 items-center gap-2 whitespace-nowrap"><LevelBar l={l} /><span className="w-[84px] text-[11px] font-semibold" style={{ color: LEVEL_INK[l.nivel] }}>{l.nivel}</span></span>
                  </div>
                  {l.situacion && <Clamp text={l.situacion} lines={2} className="mt-1 text-[12px] leading-snug text-[var(--muted)]" />}
                </li>
              ))}
            </ul>
            {noAplican.length > 0 && (
              <div className="mt-3">
                <button type="button" className="btn ghost sm" onClick={() => setShowNo((v) => !v)} aria-expanded={showNo}>{showNo ? 'Ocultar' : 'Ver'} los {noAplican.length} que no aplican</button>
                {showNo && <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">{noAplican.map((l) => <li key={l.codigo} className="rounded-lg px-3 py-1.5 text-[12px] text-[var(--muted)]"><b className="mr-1.5">{l.codigo}</b>{l.nombre}</li>)}</ul>}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'brechas' && (
        <div className="space-y-3">
          {incompleta && (
            <p role="status" className="m-0 rounded-xl border border-[var(--line-strong)] bg-[var(--panel-2)] px-3.5 py-2.5 text-[13px] leading-snug text-[var(--muted)]">
              La matriz de brechas y su plan de cierre llegó {data.brechas.length === 0 ? 'vacía' : 'cortada'}: el alineamiento por lineamiento es válido, pero {brechas.length ? 'faltan brechas por mostrar' : 'no hay brechas que listar'}. Usa «Regenerar» para completarla.
            </p>
          )}
          {brechas.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por magnitud">
                {([['', `Todas · ${brechas.length}`], ['Alta', `Alta · ${r.brechasAlta}`], ['Media', `Media · ${r.brechasMedia}`], ['Baja', `Baja · ${r.brechasBaja}`]] as const).map(([k, l]) => (
                  <button key={k || 'all'} onClick={() => setMag(k)} aria-pressed={mag === k}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[12px] font-semibold ${mag === k ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel)] hover:bg-[var(--hover)]'}`}>{l}</button>
                ))}
              </div>
              <div className="grid gap-2.5 md:grid-cols-2">
                {shown.map((b) => (
                  <article key={b.id + b.lineamiento} className={`${card} flex flex-col gap-1.5 p-3.5`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <b className="text-[13px]">{b.id}</b>
                      <Chip ink={MAG_INK[b.magnitud] ?? 'var(--muted)'}>{b.magnitud}</Chip>
                      {b.lineamiento && <span className="text-[12px] text-[var(--muted)]">Lineamiento {b.lineamiento}</span>}
                      {b.vital && !/sin (vital|estrategia)/i.test(b.vital) && <span className="rounded-full bg-[var(--panel-3)] px-2 py-0.5 text-[11px] font-semibold">{/^(FO|FA|DO|DA)\d/i.test(b.vital) ? 'Vital' : 'Estrategia'} {b.vital}</span>}
                    </div>
                    <Clamp text={b.brecha} lines={3} className="text-[13px] leading-snug" />
                    {b.accion && <div className="rounded-lg bg-[var(--panel-2)] px-3 py-2"><span className="block text-[10.5px] font-bold uppercase tracking-wide text-[var(--muted)]">Plan de cierre</span><Clamp text={b.accion} lines={2} className="mt-0.5 text-[12px] leading-snug" /></div>}
                    {(b.std || b.plazo) && <p className="m-0 mt-auto text-[11.5px] text-[var(--muted)]">{[b.std && `S/TD: ${b.std}`, b.plazo && `Plazo: ${b.plazo}`].filter(Boolean).join(' · ')}</p>}
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'matrices' && <div className="md"><ReportBody md={md} /></div>}
    </section>
  );
}
