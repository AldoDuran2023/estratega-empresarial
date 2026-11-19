import { useMemo, useState } from 'react';
import { classifyNotes, parseCpm, parseReading } from '../lib/competitive';
import { download } from '../lib/utils';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';
import { ReportBody } from './ReportBody';

/* La empresa usa el acento; cada rival, un color categórico distinto (el sector, gris). */
const RIVAL = ['var(--c-blue)', 'var(--c-amber)', 'var(--c-violet)', 'var(--c-teal)', 'var(--c-red)', 'var(--c-green)'];
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
const I = { dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14', tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6', layers: 'm12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01', up: 'M7 17 17 7M9 7h8v8', check: 'M5 12.5 9.5 17 19 7.5' };
const f2 = (n: number) => (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? n.toFixed(2) : n.toFixed(3));
const sgn = (n: number) => (n > 0 ? `+${f2(n)}` : f2(n));
const isSector = (n: string) => /sector|promedio|industria/i.test(n);

export function CompetitiveView({ md }: { md: string }) {
  const cpm = useMemo(() => parseCpm(md), [md]);
  if (!cpm) return <div className="md"><ReportBody md={md} /></div>;
  return <Inner cpm={cpm} />;
}

function Inner({ cpm }: { cpm: NonNullable<ReturnType<typeof parseCpm>> }) {
  const { entities, factors } = cpm;
  const read = useMemo(() => { const r = parseReading(cpm.post), n = classifyNotes(cpm.notes); return { ...r, adv: r.adv.length ? r.adv : n.adv, gap: r.gap.length ? r.gap : n.gap }; }, [cpm.post, cpm.notes]);
  const [on, setOn] = useState<boolean[]>(() => entities.map(() => true));
  const [gapsOnly, setGapsOnly] = useState(false);
  const [hover, setHover] = useState(-1);
  const [simOpen, setSimOpen] = useState(false);
  const [sim, setSim] = useState<number[]>([]);
  const [note, setNote] = useState(false);
  const [view, setView] = useState<'cmp' | 'read'>('cmp');

  const max = 4;
  /* Calificación efectiva de la empresa (índice 0): con el simulador, los factores elegidos suben a 4. */
  const rate = (f: (typeof factors)[number], j: number, i: number) => (j === 0 && sim.includes(i) ? max : f.ratings[j]);
  const totals = entities.map((_, j) => (j === 0 && sim.length ? factors.reduce((s, f, i) => s + f.weight * rate(f, 0, i), 0) : cpm.totals[j]));
  const base = cpm.totals[0];
  const others = entities.map((_, j) => j).filter((j) => j > 0);
  const avgOthers = (f: (typeof factors)[number]) => (others.length ? others.reduce((s, j) => s + f.ratings[j], 0) / others.length : f.ratings[0]);
  const status = factors.map((f, i) => { const r = rate(f, 0, i), a = avgOthers(f); return r > a + 0.01 ? 'ventaja' : r < a - 0.01 ? 'brecha' : 'paridad'; });
  const count = (k: string) => status.filter((s) => s === k).length;
  const gaps = factors.map((f, i) => ({ f, i, pot: f.weight * (max - f.ratings[0]) })).filter((x) => x.f.ratings[0] < Math.max(...others.map((j) => x.f.ratings[j]), 0) || x.f.ratings[0] < max && status[x.i] === 'brecha').sort((a, b) => b.pot - a.pot);
  const rank = (j: number) => 1 + totals.filter((t) => t > totals[j] + 1e-9).length;
  const best = totals.indexOf(Math.max(...totals));
  const target = base + gaps.reduce((s, g) => s + g.pot, 0);

  const toggleSim = () => { if (!simOpen && !sim.length && gaps[0]) setSim([gaps[0].i]); setSimOpen((o) => !o); };

  /* radar */
  const n = factors.length, cx = 220, cy = 220, R = 150;
  const ang = (i: number) => (-90 + (360 / n) * i) * (Math.PI / 180);
  const pt = (i: number, v: number) => [cx + R * (v / max) * Math.cos(ang(i)), cy + R * (v / max) * Math.sin(ang(i))];
  const poly = (j: number) => factors.map((f, i) => pt(i, rate(f, j, i)).join(',')).join(' ');
  const sectorIdx = entities.findIndex(isSector);
  const dash = (j: number) => j === sectorIdx && j > 0;
  let ri = 0;
  const COLORS = entities.map((_, j) => (j === 0 ? 'var(--accent)' : j === sectorIdx ? 'var(--faint)' : RIVAL[ri++ % RIVAL.length]));
  const card = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)]';
  const pill = 'flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line-strong)] px-3 py-1 text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]';
  const stCol: Record<string, string> = { ventaja: 'var(--c-green)', paridad: 'var(--c-amber)', brecha: 'var(--c-red)' };
  const stTxt: Record<string, string> = { ventaja: 'Liderazgo', paridad: 'Paridad', brecha: 'Brecha' };

  const exportMd = () => download('perfil-competitivo.md', `## Perfil competitivo\n\n| Factor | Peso | ${entities.join(' | ')} |\n|---|---|${entities.map(() => '---').join('|')}|\n${factors.map((f) => `| ${f.name} | ${Math.round(f.weight * 100)}% | ${f.ratings.map((r, j) => `${r} / ${f2(f.weight * r)}`.replace(/^(\S+) \/ (\S+)$/, (_, a, b) => `${a} / ${f.scores[j] ? f2(f.scores[j]) : b}`)).join(' | ')} |`).join('\n')}\n| **Total** | 100% | ${cpm.totals.map(f2).join(' | ')} |\n\n${cpm.post}\n`);

  return (
    <section className="tw-iso @container my-0 space-y-3 text-[var(--text)]" aria-label="Perfil competitivo">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="line-clamp-2 min-w-0 flex-[1_1_22rem] text-[13px] leading-snug text-[var(--muted)]">{read.pos[0] ? <Markdown text={read.pos[0]} /> : 'Calificación de 1 (debilidad mayor) a 4 (fortaleza mayor), ponderada por el peso de cada factor.'}</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {cpm.pre && <button onClick={() => setNote((v) => !v)} aria-expanded={note} className={pill}><Ico d={I.info} size={13} />Metodología</button>}
          {sectorIdx > 0 && <button onClick={() => setOn((o) => o.map((v, j) => (j === sectorIdx ? !v : v)))} aria-pressed={on[sectorIdx]} className={`${pill} ${on[sectorIdx] ? '!bg-[var(--panel-3)] !text-[var(--text)]' : ''}`}><Ico d={I.layers} size={13} />Sector</button>}
          <button onClick={toggleSim} aria-expanded={simOpen} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--solid-bg)] px-3 py-1 text-xs font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"><Ico d={I.tune} size={13} />Simulador</button>
          <button onClick={exportMd} className={pill}><Ico d={I.dl} size={13} />Exportar</button>
        </div>
      </div>
      {note && cpm.pre && <div className="rounded-xl bg-[var(--panel-2)] p-3 text-sm leading-snug text-[var(--muted)]"><Markdown text={cpm.pre} /></div>}

      {simOpen && (
        <div className={`${card} p-3.5`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Simulador de escenarios</h3><p className="m-0 mt-0.5 text-sm text-[var(--muted)]">Marca los factores que {entities[0]} lograría llevar a calificación {max} y mira cómo cambia su puntaje.</p></div>
            <div className="flex items-center gap-3"><b className="font-[family-name:var(--display)] text-xl">{f2(base)} <span className="text-[var(--faint)]">→</span> <span style={{ color: totals[0] > base ? 'var(--c-green)' : undefined }}>{f2(totals[0])}</span></b><button onClick={() => setSim([])} disabled={!sim.length} className="cursor-pointer rounded-lg border border-[var(--line-strong)] px-3 py-1.5 text-[13px] font-semibold text-[var(--muted)] hover:text-[var(--text)] disabled:cursor-default disabled:opacity-40">Restablecer</button></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {factors.map((f, i) => f.ratings[0] < max && (
              <label key={i} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-colors ${sim.includes(i) ? 'border-[var(--c-green)] bg-[var(--c-green)]/10 text-[var(--c-green)]' : 'border-[var(--line-strong)]'}`}>
                <input type="checkbox" className="accent-[var(--accent)]" checked={sim.includes(i)} onChange={() => setSim((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))} />{f.name} <span className="text-[var(--muted)]">({f.ratings[0]} → {max}, +{f2(f.weight * (max - f.ratings[0]))})</span>
              </label>))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        {entities.slice(0, 3).map((e, j) => { const sec = isSector(e), rk = rank(j); const delta = j === 0 ? (others.length ? totals[0] - Math.max(...others.map((k) => totals[k])) : 0) : totals[j] - totals[0]; return (
          <div key={e} className={`${card} px-3 py-2.5`} style={j === 0 ? { background: tint(COLORS[0], 8), borderColor: tint(COLORS[0], 38) } : undefined}>
            <div className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[var(--muted)]" title={e}><i className="size-2 flex-none rounded-full" style={{ background: COLORS[j] }} /><span className="truncate">{e}</span></span><span className="flex-none whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">{sec ? 'Supuesto' : rk === 1 ? 'Líder' : rk === 2 ? 'Retador' : 'Seguidor'}</span></div>
            <div className="mt-1 flex items-baseline gap-2"><b className="font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums leading-none">{f2(totals[j])}</b><span className="text-xs text-[var(--muted)]">/ {f2(max)}</span><span className="ml-auto text-xs font-bold" style={{ color: delta >= 0 ? 'var(--c-green)' : 'var(--c-red)' }} title={j === 0 ? 'vs. mejor rival' : `vs. ${entities[0]}`}>{sgn(delta)}</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${(totals[j] / max) * 100}%`, background: COLORS[j] }} /></div>
          </div>); })}
        <div className={`${card} flex flex-col justify-center px-3 py-2.5`}>
          <span className={lbl}>Balance de factores</span>
          <div className="mt-1 flex items-center gap-3">{(['ventaja', 'paridad', 'brecha'] as const).map((k) => <span key={k} className="flex items-baseline gap-1"><b className="font-[family-name:var(--display)] text-2xl font-extrabold tabular-nums leading-none" style={{ color: stCol[k] }}>{count(k)}</b><span className="text-[11px] text-[var(--muted)]">{k === 'ventaja' ? 'ventajas' : k === 'paridad' ? 'paridades' : 'brechas'}</span></span>)}</div>
        </div>
      </div>

      <div className="inline-flex gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas del perfil competitivo">
        {([['cmp', 'Comparativa'], ['read', `Ventajas y brechas · ${count('ventaja')}/${gaps.length}`]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${view === k ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>{l}</button>
        ))}
      </div>

      {view === 'cmp' && (
      <div className="grid gap-3 @4xl:grid-cols-12">
        <div className={`${card} p-3.5 @4xl:col-span-5`}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 font-[family-name:var(--display)] text-sm font-bold">Radar de capacidades</h3>
            <div className="inline-flex gap-0.5 rounded-lg bg-[var(--panel-3)] p-0.5" role="group" aria-label="Modo del radar">{([[false, 'Todos'], [true, 'Solo brechas']] as const).map(([v, l]) => <button key={l} onClick={() => setGapsOnly(v)} aria-pressed={gapsOnly === v} className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${gapsOnly === v ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)]'}`}>{l}</button>)}</div>
          </div>
          <div className="relative">
            <svg viewBox="-95 25 630 390" className="mx-auto block h-auto max-h-80 w-full stroke-none" role="img" aria-label="Radar de calificaciones por factor">
              {[1, 2, 3, 4].map((l) => <polygon key={l} points={factors.map((_, i) => pt(i, l).join(',')).join(' ')} fill="none" style={{ stroke: 'var(--line-strong)' }} strokeWidth="1" opacity={l === 4 ? 1 : 0.6} />)}
              {factors.map((f, i) => { const [x, y] = pt(i, max), [lx, ly] = pt(i, max + 0.5), hot = hover === i; return (
                <g key={i}><line x1={cx} y1={cy} x2={x} y2={y} style={{ stroke: 'var(--line-strong)' }} strokeWidth={hot ? 2 : 1} />
                  <text x={lx} y={ly} fontSize="14" fontWeight={hot ? 800 : 600} textAnchor={Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end'} dominantBaseline="middle" style={{ fill: hot ? 'var(--text)' : 'var(--muted)' }}>{f.name.length > 18 ? `${f.name.slice(0, 17)}…` : f.name}<title>{f.name}</title></text></g>); })}
              {entities.map((_, j) => on[j] && (!gapsOnly || j === 0) && (
                <polygon key={j} points={poly(j)} fill={COLORS[j]} fillOpacity={j === 0 ? 0.22 : dash(j) ? 0 : 0.08} stroke={COLORS[j]} strokeWidth={j === 0 ? 2.5 : 2} strokeDasharray={dash(j) ? '5 4' : undefined} strokeLinejoin="round" />))}
              {on[0] && factors.map((f, i) => { const [x, y] = pt(i, rate(f, 0, i)), gap = status[i] === 'brecha'; return (
                <circle key={i} cx={x} cy={y} r={hover === i ? 8 : gapsOnly && !gap ? 4 : 6} fill={gap ? 'var(--c-red)' : 'var(--c-green)'} style={{ stroke: 'var(--panel)', cursor: 'pointer', transition: 'r .15s' }} strokeWidth="2" opacity={gapsOnly && !gap ? 0.35 : 1} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)}><title>{`${f.name}: ${entities.map((e, j) => `${e} ${rate(f, j, i)}`).join(' · ')}`}</title></circle>); })}
            </svg>
            {hover >= 0 && <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-xl border border-[var(--line-strong)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--text)]"><b className="block">{factors[hover].name}</b>{entities.map((e, j) => <span key={j} className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: COLORS[j] }} />{e}: <b>{rate(factors[hover], j, hover)}</b></span>)}</div>}
          </div>
          <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Capas del radar">{entities.map((e, j) => <button key={e} onClick={() => setOn((o) => o.map((v, k) => (k === j ? !v : v)))} aria-pressed={on[j]} className={`flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line-strong)] px-2.5 py-1 text-xs font-semibold text-[var(--muted)] transition-opacity ${on[j] ? '' : 'opacity-40'}`}><i className="size-2 rounded-full" style={{ background: COLORS[j] }} />{e}</button>)}</div>
        </div>

        <div className={`${card} overflow-hidden @4xl:col-span-7`}>
          <div className="custom-scrollbar overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-[13px]">
              <thead><tr className="bg-[var(--panel-2)] text-left"><th className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">Factor crítico</th><th className="px-2 py-2 text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">Peso</th>
                {entities.map((e, j) => <th key={e} className="px-2 py-2 text-[11px] font-bold uppercase tracking-[.1em]" style={{ background: j === 0 ? tint('var(--accent)', 8) : undefined }}><span className="inline-flex items-center gap-1.5"><i className="size-2 flex-none rounded-full" style={{ background: COLORS[j] }} />{e}</span></th>)}<th className="px-2 py-2 text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">Estado</th></tr></thead>
              <tbody>{factors.map((f, i) => (
                <tr key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)} className={`border-t border-[var(--line)] transition-colors ${hover === i ? 'bg-[var(--panel-2)]' : ''}`}>
                  <td className="px-3 py-2 font-semibold leading-snug">{f.name}</td>
                  <td className="px-2 py-2 text-[var(--muted)]">{Math.round(f.weight * 100)}%</td>
                  {entities.map((_, j) => <td key={j} className="px-2 py-2" style={{ background: j === 0 ? 'color-mix(in srgb, var(--accent) 8%, transparent)' : undefined }}><b className="font-[family-name:var(--display)]">{rate(f, j, i)}</b><span className="ml-1 text-xs text-[var(--muted)]">/ {f2(j === 0 && sim.includes(i) ? f.weight * max : f.scores[j])}</span></td>)}
                  <td className="px-2 py-2"><span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(stCol[status[i]], 16), color: stCol[status[i]] }}><i className={`size-1.5 rounded-full ${status[i] === 'brecha' ? 'animate-pulse' : ''}`} style={{ background: stCol[status[i]] }} />{stTxt[status[i]]}</span></td>
                </tr>))}</tbody>
              <tfoot><tr className="border-t border-[var(--line-strong)] bg-[var(--panel-2)]"><td className="px-3 py-2.5 font-bold">Total</td><td className="px-2 py-2.5 font-semibold text-[var(--muted)]">{Math.round(factors.reduce((s, f) => s + f.weight, 0) * 100)}%</td>
                {entities.map((e, j) => <td key={e} className="px-2 py-2.5 font-[family-name:var(--display)] text-base font-extrabold tabular-nums" style={j === 0 ? { background: tint('var(--accent)', 14) } : undefined}>{f2(totals[j])}</td>)}
                <td className="px-2 py-2.5"><span className="whitespace-nowrap text-[11px] font-semibold text-[var(--muted)]">{entities[best]} {best === 0 ? 'gana' : 'lidera'}</span></td></tr></tfoot>
            </table>
          </div>
          <p className="m-0 border-t border-[var(--line)] px-3 py-1.5 text-[11px] text-[var(--muted)]">Cada celda: calificación / puntaje ponderado. Pasa el cursor por una fila para verla en el radar.</p>
        </div>
      </div>
      )}

      {view === 'read' && (
      <div className="grid gap-3 @3xl:grid-cols-3">
        <div className={`${card} p-3.5`}>
          <h3 className="m-0 mb-2 flex items-center gap-2 font-[family-name:var(--display)] text-base font-bold"><i className="size-2.5 rounded-full" style={{ background: 'var(--c-green)' }} />Ventajas competitivas</h3>
          <ul className="m-0 grid list-none gap-2 p-0">{(read.adv.length ? read.adv.map((t) => ({ t, p: '' })) : factors.map((f, i) => ({ f, i })).filter((x) => status[x.i] === 'ventaja').map((x) => ({ t: x.f.name, p: `+${f2(x.f.weight * (rate(x.f, 0, x.i) - avgOthers(x.f)))} pts` }))).map((x, k) => <li key={k} className="rounded-lg px-3 py-2 text-[13px] leading-snug text-[var(--muted)]" style={{ background: tint('var(--c-green)', 10) }}><Markdown text={x.t} />{x.p && <b className="text-xs" style={{ color: 'var(--c-green)' }}>{x.p}</b>}</li>)}{!read.adv.length && count('ventaja') === 0 && <li className="text-sm text-[var(--muted)]">Sin ventajas frente al promedio de rivales.</li>}</ul>
        </div>
        <div className={`${card} p-3.5`}>
          <h3 className="m-0 mb-2 flex items-center gap-2 font-[family-name:var(--display)] text-base font-bold"><i className="size-2.5 rounded-full" style={{ background: 'var(--c-red)' }} />Brechas críticas</h3>
          <ul className="m-0 grid list-none gap-2 p-0">{(read.gap.length ? read.gap.map((t) => ({ t, p: '' })) : gaps.map((g) => ({ t: g.f.name, p: `+${f2(g.pot)} pts potenciales` }))).map((x, k) => <li key={k} className="rounded-lg px-3 py-2 text-[13px] leading-snug text-[var(--muted)]" style={{ background: tint('var(--c-red)', 10) }}><Markdown text={x.t} />{x.p && <b className="text-xs" style={{ color: 'var(--c-red)' }}>{x.p}</b>}</li>)}{!read.gap.length && !gaps.length && <li className="text-sm text-[var(--muted)]">Sin brechas frente a los rivales.</li>}</ul>
        </div>
        <div className="rounded-2xl border p-3.5" style={{ background: tint('var(--accent)', 8), borderColor: tint('var(--accent)', 38) }}>
          <span className={lbl}>Escenario objetivo</span>
          <b className="mt-1 block font-[family-name:var(--display)] text-4xl font-extrabold tabular-nums leading-none">{f2(target)} <span className="text-base font-semibold text-[var(--muted)]">/ {f2(max)}</span></b>
          <p className="m-0 mt-2 text-[13px] leading-snug text-[var(--muted)]">{gaps.length ? `Cerrando ${gaps.length === 1 ? 'la brecha' : `las ${gaps.length} brechas`}, ${entities[0]} pasaría de ${f2(base)} a ${f2(target)}.` : `${entities[0]} ya no tiene brechas frente a los rivales.`}</p>
          {gaps.length > 0 && <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">{gaps.map((g) => <li key={g.i} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--panel)] px-3 py-2 text-[13px]"><span className="min-w-0 flex-1">{g.f.name}</span><b className="tabular-nums">+{f2(g.pot)}</b></li>)}</ul>}
          {gaps.length > 0 && <button onClick={() => { setSim(gaps.map((g) => g.i)); setSimOpen(true); }} className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--solid-bg)] px-3 py-1.5 text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"><Ico d={I.up} size={16} c="currentColor" />Simular este escenario</button>}
        </div>
      </div>
      )}
      {view === 'read' && read.rest.length > 0 && <div className="md text-sm"><Markdown text={read.rest.join('\n')} /></div>}
    </section>
  );
}
