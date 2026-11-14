import { useMemo, useState } from 'react';
import type { BrechaLineamiento, BrechasPnt } from '../lib/types';
import { ReportBody } from './ReportBody';

/** Pestaña «Brechas PNTD»: alineamiento de la empresa con los objetivos prioritarios de la Política Nacional de Transformación Digital al 2030. */

const SHORT: Record<string, string> = { OP1: 'Acceso digital', OP2: 'Economía digital', OP3: 'Servicios públicos', OP4: 'Talento digital', OP5: 'Seguridad y confianza', OP6: 'Ética e innovación' };
const LEVEL_INK: Record<string, string> = { Alto: 'var(--ok)', Medio: 'var(--warn)', Bajo: 'var(--danger)', 'Sin evidencia': 'var(--faint)', 'No aplica': 'var(--line-strong)' };
const MAG_INK: Record<string, string> = { Alta: 'var(--danger)', Media: 'var(--warn)', Baja: 'var(--muted)' };
const MAG_ORDER: Record<string, number> = { Alta: 0, Media: 1, Baja: 2 };

const pct = (v: number | null) => (v === null ? 'n/a' : `${v} %`);

/** Radar: un eje por objetivo prioritario, 0-100 % de cumplimiento. */
function Radar({ data, active, onPick }: { data: BrechasPnt['objetivos']; active: string; onPick: (op: string) => void }) {
  const size = 320, c = size / 2, R = 108, n = data.length;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, f: number) => [c + Math.cos(ang(i)) * R * f, c + Math.sin(ang(i)) * R * f] as const;
  const poly = (f: (i: number) => number) => data.map((_, i) => pt(i, f(i)).join(',')).join(' ');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Cumplimiento por objetivo prioritario de la PNTD" className="mx-auto block w-full max-w-[360px]" style={{ height: 'auto', stroke: 'none' }}>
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
      {[1, 2, 3].map((s) => (
        <span key={s} className="h-2 w-6 rounded-full" style={{ background: l.puntaje !== null && l.puntaje >= s ? ink : 'var(--panel-3)' }} />
      ))}
    </div>
  );
}

function Chip({ ink, children }: { ink: string; children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--panel-3)] px-2.5 py-1 text-[11px] font-semibold" style={{ color: ink }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: ink }} />{children}</span>;
}

export function BrechasView({ md, data }: { md: string; data?: BrechasPnt | null }) {
  const [op, setOp] = useState('');
  const [full, setFull] = useState(false);
  const objetivos = data?.objetivos ?? [];
  const current = objetivos.find((o) => o.op === op) ?? objetivos.find((o) => o.aplicables > 0) ?? objetivos[0];
  /* Una tabla cortada deja filas a medias (sin magnitud): no se pintan como tarjetas y se avisa. */
  const incompleta = !!data && (data.brechas.length === 0 || data.brechas.some((b) => !b.magnitud));
  const brechas = useMemo(() => [...(data?.brechas ?? [])].filter((b) => b.magnitud).sort((a, b) => (MAG_ORDER[a.magnitud] ?? 3) - (MAG_ORDER[b.magnitud] ?? 3)), [data]);
  if (!data || objetivos.length < 3) return <div className="md"><ReportBody md={md} /></div>;
  const r = data.resumen;
  return (
    <section className="space-y-4 text-[var(--text)]" aria-label="Brechas frente a la Política Nacional de Transformación Digital">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Brechas frente a la PNTD 2030</h2>
          <p className="m-0 mt-1 text-[13px] text-[var(--muted)]">{data.politica}</p>
        </div>
        <div className="text-right">
          <div className="text-4xl font-bold leading-none">{pct(data.cumplimientoGlobal)}</div>
          <div className="text-[11px] uppercase tracking-wide text-[var(--muted)]">alineamiento global</div>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <Chip ink="var(--text)">{r.aplicables} de {r.lineamientos} lineamientos aplican</Chip>
        <Chip ink={LEVEL_INK.Alto}>{r.alto} Alto</Chip>
        <Chip ink={LEVEL_INK.Medio}>{r.medio} Medio</Chip>
        <Chip ink={LEVEL_INK.Bajo}>{r.bajo} Bajo</Chip>
        <Chip ink={LEVEL_INK['Sin evidencia']}>{r.sinEvidencia} Sin evidencia</Chip>
      </div>

      <div className="grid gap-4 @container md:grid-cols-[minmax(240px,360px)_1fr]">
        <div className="self-start rounded-2xl bg-[var(--panel-2)] p-3 md:sticky md:top-2">
          <Radar data={objetivos} active={current?.op ?? ''} onPick={setOp} />
          <p className="m-0 mt-1 text-center text-[11px] text-[var(--muted)]">Cumplimiento por objetivo prioritario (100 % = lineamientos con nivel Alto)</p>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Objetivos prioritarios">
            {objetivos.map((o) => (
              <button key={o.op} role="tab" aria-selected={current?.op === o.op} onClick={() => setOp(o.op)}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold ${current?.op === o.op ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel-2)] text-[var(--text)] hover:bg-[var(--hover)]'}`}>
                {o.op} · {SHORT[o.op] ?? o.nombre} <span className="opacity-70">{pct(o.cumplimiento)}</span>
              </button>
            ))}
          </div>
          {current && (
            <div className="rounded-2xl bg-[var(--panel-2)] p-3.5">
              <h3 className="m-0 text-[15px] font-bold">{current.op}. {current.nombre}</h3>
              <p className="m-0 mb-2 text-[12px] text-[var(--muted)]">{current.aplicables} de {current.lineamientos} lineamientos aplican a la empresa</p>
              {current.detalle.length === 0 && <p className="m-0 text-[13px] text-[var(--muted)]">El analista no evaluó lineamientos de este objetivo.</p>}
              <ul className="m-0 list-none space-y-2 p-0">
                {current.detalle.map((l) => (
                  <li key={l.codigo} className={`rounded-xl bg-[var(--panel)] p-2.5 ${l.aplica ? '' : 'opacity-60'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold"><span className="mr-1.5 text-[var(--muted)]">{l.codigo}</span>{l.nombre}</span>
                      <span className="flex shrink-0 items-center gap-2 whitespace-nowrap"><LevelBar l={l} /><span className="w-[84px] text-[11px] font-semibold" style={{ color: LEVEL_INK[l.nivel] }}>{l.nivel}</span></span>
                    </div>
                    {l.situacion && <p className="m-0 mt-1 text-[12px] leading-snug text-[var(--muted)]">{l.situacion}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {incompleta && (
        <p role="status" className="m-0 rounded-xl border border-[var(--line-strong)] bg-[var(--panel-2)] px-3.5 py-2.5 text-[13px] leading-snug text-[var(--muted)]">
          La matriz de brechas y su plan de cierre llegó {data.brechas.length === 0 ? 'vacía' : 'cortada'}: el alineamiento por lineamiento es válido, pero {brechas.length ? 'faltan brechas por mostrar' : 'no hay brechas que listar'}. Usa «Regenerar» para completarla.
        </p>
      )}

      {brechas.length > 0 && (
        <div>
          <h3 className="m-0 mb-2 text-[15px] font-bold">Brechas y plan de cierre <span className="font-normal text-[var(--muted)]">· {r.brechasAlta} alta · {r.brechasMedia} media · {r.brechasBaja} baja</span></h3>
          <div className="grid gap-2.5 md:grid-cols-2">
            {brechas.map((b) => (
              <article key={b.id + b.lineamiento} className="rounded-2xl bg-[var(--panel-2)] p-3.5" style={{ borderLeft: `4px solid ${MAG_INK[b.magnitud] ?? 'var(--line-strong)'}` }}>
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-[13px]">{b.id}</b>
                  <Chip ink={MAG_INK[b.magnitud] ?? 'var(--muted)'}>{b.magnitud}</Chip>
                  {b.lineamiento && <span className="text-[12px] text-[var(--muted)]">Lineamiento {b.lineamiento}</span>}
                  {b.vital && !/sin (vital|estrategia)/i.test(b.vital) && <span className="rounded-full bg-[var(--panel-3)] px-2 py-0.5 text-[11px] font-semibold">{/^(FO|FA|DO|DA)\d/i.test(b.vital) ? 'Vital' : 'Estrategia'} {b.vital}</span>}
                </div>
                <p className="m-0 mt-1.5 text-[13px] leading-snug">{b.brecha}</p>
                {b.accion && <p className="m-0 mt-1.5 text-[12px] leading-snug text-[var(--muted)]"><b className="text-[var(--text)]">Acción:</b> {b.accion}</p>}
                <p className="m-0 mt-1 text-[12px] text-[var(--muted)]">{[b.std && `S/TD: ${b.std}`, b.plazo && `Plazo: ${b.plazo}`].filter(Boolean).join(' · ')}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      <div>
        <button className="btn sm" onClick={() => setFull((v) => !v)} aria-expanded={full}>{full ? 'Ocultar matrices y referencias' : 'Ver matrices completas y referencias'}</button>
        {full && <div className="md mt-3"><ReportBody md={md} /></div>}
      </div>
    </section>
  );
}
