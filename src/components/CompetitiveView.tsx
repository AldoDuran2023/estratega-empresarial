import { useMemo, useState } from 'react';
import { classifyNotes, parseCpm, parseReading } from '../lib/competitive';
import { download } from '../lib/utils';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';
import { ReportBody } from './ReportBody';

const COLORS = ['var(--accent)', 'var(--warn)', 'var(--faint)', 'var(--accent)'];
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
  const dash = (j: number) => (j === sectorIdx || j >= 2);
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const stCol: Record<string, string> = { ventaja: 'var(--ok)', paridad: 'var(--warn)', brecha: 'var(--danger)' };
  const stTxt: Record<string, string> = { ventaja: 'Liderazgo', paridad: 'Paridad', brecha: 'Brecha' };

  const exportMd = () => download('perfil-competitivo.md', `## Perfil competitivo\n\n| Factor | Peso | ${entities.join(' | ')} |\n|---|---|${entities.map(() => '---').join('|')}|\n${factors.map((f) => `| ${f.name} | ${Math.round(f.weight * 100)}% | ${f.ratings.map((r, j) => `${r} / ${f2(f.weight * r)}`.replace(/^(\S+) \/ (\S+)$/, (_, a, b) => `${a} / ${f.scores[j] ? f2(f.scores[j]) : b}`)).join(' | ')} |`).join('\n')}\n| **Total** | 100% | ${cpm.totals.map(f2).join(' | ')} |\n\n${cpm.post}\n`);

  return (
    <section className="tw-iso @container my-2 space-y-3 text-[var(--text)]" aria-label="Perfil competitivo">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-[1_1_22rem]">
          
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Perfil competitivo</h2>
          <div className="mt-1 line-clamp-2 text-[13px] leading-snug text-[var(--muted)]">{read.pos[0] ? <Markdown text={read.pos[0]} /> : 'Calificación de 1 (debilidad mayor) a 4 (fortaleza mayor), ponderada por el peso de cada factor.'}</div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          {cpm.pre && <button onClick={() => setNote((v) => !v)} aria-expanded={note} className="flex cursor-pointer items-center gap-1 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]"><Ico d={I.info} size={13} />Metodología</button>}
          {sectorIdx > 0 && <button onClick={() => setOn((o) => o.map((v, j) => (j === sectorIdx ? !v : v)))} aria-pressed={on[sectorIdx]} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 hover:bg-[var(--panel-2)] ${on[sectorIdx] ? 'border-stone-400 bg-[var(--panel-3)]' : 'border-stone-300'}`}><Ico d={I.layers} size={13} />Sector</button>}
          <button onClick={toggleSim} aria-expanded={simOpen} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--solid-bg)] px-3 py-1 text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"><Ico d={I.tune} size={13} />Simulador</button>
          <button onClick={exportMd} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]"><Ico d={I.dl} size={13} />Exportar</button>
        </div>
      </header>
      {note && cpm.pre && <div className="rounded-xl bg-[var(--panel-2)] p-3 text-sm leading-snug text-stone-700"><Markdown text={cpm.pre} /></div>}

      {simOpen && (
        <div className={`${card} p-4`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Simulador de escenarios</h3><p className="m-0 mt-0.5 text-sm text-stone-600">Marca los factores que {entities[0]} lograría llevar a calificación {max} y mira cómo cambia su puntaje.</p></div>
            <div className="flex items-center gap-3"><b className="font-[family-name:var(--display)] text-xl">{f2(base)} <span className="text-stone-400">→</span> <span style={{ color: totals[0] > base ? 'var(--ok)' : undefined }}>{f2(totals[0])}</span></b><button onClick={() => setSim([])} disabled={!sim.length} className="cursor-pointer rounded-lg border border-stone-300 px-3 py-1.5 text-[13px] font-semibold hover:bg-[var(--panel-2)] disabled:cursor-default disabled:opacity-40">Restablecer</button></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {factors.map((f, i) => f.ratings[0] < max && (
              <label key={i} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-colors ${sim.includes(i) ? 'border-[var(--ok)]/15 bg-[var(--ok)]/10 text-[var(--ok)]' : 'border-stone-300'}`}>
                <input type="checkbox" className="accent-emerald-600" checked={sim.includes(i)} onChange={() => setSim((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))} />{f.name} <span className="text-stone-500">({f.ratings[0]} → {max}, +{f2(f.weight * (max - f.ratings[0]))})</span>
              </label>))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        {entities.slice(0, 3).map((e, j) => { const sec = isSector(e), rk = rank(j); const delta = j === 0 ? (others.length ? totals[0] - Math.max(...others.map((k) => totals[k])) : 0) : totals[j] - totals[0]; return (
          <div key={e} className={`${card} overflow-hidden`}>
            <div className="px-3 py-2">
              <div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-bold text-stone-600" title={e}>{e}</span><span className="flex-none whitespace-nowrap rounded-full px-1.5 py-px text-[11px] font-bold uppercase tracking-wider" style={{ background: `color-mix(in srgb, ${COLORS[j]} 12%, transparent)`, color: COLORS[j] }}>{sec ? 'Supuesto' : rk === 1 ? 'Líder' : rk === 2 ? 'Retador' : 'Seguidor'}</span></div>
              <div className="mt-0.5 flex items-baseline gap-2"><b className="font-[family-name:var(--display)] text-2xl leading-none">{f2(totals[j])}</b><span className="text-xs font-semibold text-stone-500">/ {f2(max)}</span><span className="ml-auto text-xs font-bold" style={{ color: delta >= 0 ? 'var(--ok)' : 'var(--danger)' }} title={j === 0 ? 'vs. mejor rival' : `vs. ${entities[0]}`}>{sgn(delta)}</span></div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${(totals[j] / max) * 100}%`, background: COLORS[j] }} /></div>
            </div>
          </div>); })}
        <div className="flex flex-col justify-center rounded-2xl bg-[var(--head-bg)] px-3 py-2 text-[var(--head-ink)] shadow-md">
          <span className="text-[11px] font-bold uppercase tracking-[.1em] text-[var(--head-ink)]/70">Balance de factores</span>
          <div className="mt-1 flex items-center gap-3 text-sm">{(['ventaja', 'paridad', 'brecha'] as const).map((k) => <span key={k} className="flex items-baseline gap-1"><b className="font-[family-name:var(--display)] text-xl text-[var(--accent-ink)]">{count(k)}</b><span className="text-[11px] font-semibold text-[var(--accent-ink)]/70">{k === 'ventaja' ? 'ventajas' : k === 'paridad' ? 'paridades' : 'brechas'}</span></span>)}</div>
        </div>
      </div>

      <div className="inline-flex gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas del perfil competitivo">
        {([['cmp', 'Comparativa'], ['read', `Ventajas y brechas · ${count('ventaja')}/${gaps.length}`]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`cursor-pointer rounded-lg px-3 py-1.5 font-[family-name:var(--display)] text-[13px] font-semibold transition-all ${view === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500 hover:text-[var(--text)]'}`}>{l}</button>
        ))}
      </div>

      {view === 'cmp' && (
      <div className="grid gap-3 @4xl:grid-cols-12">
        <div className={`${card} p-3 @4xl:col-span-5`}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 font-[family-name:var(--display)] text-sm font-bold">Radar de capacidades</h3>
            <div className="inline-flex gap-1 rounded-lg bg-[var(--panel-3)] p-1" role="group" aria-label="Modo del radar">{([[false, 'Todos'], [true, 'Solo brechas']] as const).map(([v, l]) => <button key={l} onClick={() => setGapsOnly(v)} aria-pressed={gapsOnly === v} className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${gapsOnly === v ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500'}`}>{l}</button>)}</div>
          </div>
          <div className="relative">
            <svg viewBox="-95 25 630 390" className="mx-auto block h-auto max-h-80 w-full stroke-none" role="img" aria-label="Radar de calificaciones por factor">
              <defs><linearGradient id="cpmg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--ok)" stopOpacity=".55" /><stop offset="1" stopColor="var(--accent)" stopOpacity=".35" /></linearGradient></defs>
              {[1, 2, 3, 4].map((l) => <polygon key={l} points={factors.map((_, i) => pt(i, l).join(',')).join(' ')} fill="none" style={{ stroke: 'var(--line-strong)' }} strokeWidth="1" opacity={l === 4 ? 1 : 0.6} />)}
              {factors.map((f, i) => { const [x, y] = pt(i, max), [lx, ly] = pt(i, max + 0.5), hot = hover === i; return (
                <g key={i}><line x1={cx} y1={cy} x2={x} y2={y} style={{ stroke: 'var(--line-strong)' }} strokeWidth={hot ? 2 : 1} />
                  <text x={lx} y={ly} fontSize="14" fontWeight={hot ? 800 : 600} textAnchor={Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end'} dominantBaseline="middle" style={{ fill: hot ? 'var(--text)' : 'var(--muted)' }}>{f.name.length > 18 ? `${f.name.slice(0, 17)}…` : f.name}<title>{f.name}</title></text></g>); })}
              {entities.map((_, j) => on[j] && (!gapsOnly || j === 0) && (
                <polygon key={j} points={poly(j)} fill={j === 0 ? 'url(#cpmg)' : COLORS[j]} fillOpacity={j === 0 ? 1 : dash(j) ? 0 : 0.18} stroke={COLORS[j]} strokeWidth={j === 0 ? 2.5 : 2} strokeDasharray={dash(j) ? '5 4' : undefined} strokeLinejoin="round" style={j === 0 ? { filter: 'drop-shadow(0 4px 8px color-mix(in srgb, var(--accent) 35%, transparent))' } : undefined} />))}
              {on[0] && factors.map((f, i) => { const [x, y] = pt(i, rate(f, 0, i)), gap = status[i] === 'brecha'; return (
                <circle key={i} cx={x} cy={y} r={hover === i ? 8 : gapsOnly && !gap ? 4 : 6} fill={gap ? 'var(--danger)' : 'var(--ok)'} style={{ stroke: 'var(--panel)', cursor: 'pointer', transition: 'r .15s' }} strokeWidth="2" opacity={gapsOnly && !gap ? 0.35 : 1} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)}><title>{`${f.name}: ${entities.map((e, j) => `${e} ${rate(f, j, i)}`).join(' · ')}`}</title></circle>); })}
            </svg>
            {hover >= 0 && <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-xl bg-[var(--text)] px-3 py-2 text-xs text-[var(--bg)] shadow-xl"><b className="block text-[var(--accent-ink)]">{factors[hover].name}</b>{entities.map((e, j) => <span key={j} className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: COLORS[j] }} />{e}: <b className="text-[var(--accent-ink)]">{rate(factors[hover], j, hover)}</b></span>)}</div>}
          </div>
          <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Capas del radar">{entities.map((e, j) => <button key={e} onClick={() => setOn((o) => o.map((v, k) => (k === j ? !v : v)))} aria-pressed={on[j]} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-opacity ${on[j] ? '' : 'opacity-40'}`} style={{ borderColor: COLORS[j], color: COLORS[j] }}><i className="size-2 rounded-full" style={{ background: COLORS[j] }} />{e}</button>)}</div>
        </div>

        <div className={`${card} overflow-hidden @4xl:col-span-7`}>
          <div>
            <table className="w-full table-fixed border-collapse text-[13px]">
              <thead><tr className="bg-[var(--panel-2)] text-left"><th className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Factor crítico</th><th className="px-2 py-2 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Peso</th>
                {entities.map((e, j) => <th key={e} className="px-2 py-2 text-[11px] font-bold uppercase tracking-[.1em]" style={{ color: COLORS[j], background: j === 0 ? 'color-mix(in srgb, var(--accent) 8%, transparent)' : undefined }}>{e}</th>)}<th className="px-2 py-2 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Estado</th></tr></thead>
              <tbody>{factors.map((f, i) => (
                <tr key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)} className={`border-t border-stone-200 transition-colors ${hover === i ? 'bg-[var(--panel-2)]' : ''} ${status[i] === 'brecha' ? 'bg-[var(--danger)]/15/[.06]' : ''}`}>
                  <td className="px-3 py-2 font-semibold leading-snug">{f.name}</td>
                  <td className="px-2 py-2 text-stone-600">{Math.round(f.weight * 100)}%</td>
                  {entities.map((_, j) => <td key={j} className="px-2 py-2" style={{ background: j === 0 ? 'color-mix(in srgb, var(--accent) 8%, transparent)' : undefined }}><b className="font-[family-name:var(--display)]">{rate(f, j, i)}</b><span className="ml-1 text-xs text-stone-500">/ {f2(j === 0 && sim.includes(i) ? f.weight * max : f.scores[j])}</span></td>)}
                  <td className="px-2 py-2"><span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: `color-mix(in srgb, ${stCol[status[i]]} 12%, transparent)`, color: stCol[status[i]] }}><i className={`size-1.5 rounded-full ${status[i] === 'brecha' ? 'animate-pulse' : ''}`} style={{ background: stCol[status[i]] }} />{stTxt[status[i]]}</span></td>
                </tr>))}</tbody>
              <tfoot><tr className="bg-[var(--head-bg)] text-[var(--head-ink)]"><td className="px-3 py-3 font-bold text-[var(--accent-ink)]">Total</td><td className="px-2 py-3 font-bold text-[var(--accent-ink)]">{Math.round(factors.reduce((s, f) => s + f.weight, 0) * 100)}%</td>
                {entities.map((e, j) => <td key={e} className="px-2 py-3 font-[family-name:var(--display)] text-base font-bold text-[var(--accent-ink)]" style={j === 0 ? { background: 'var(--accent)' } : undefined}>{f2(totals[j])}</td>)}
                <td className="px-2 py-3"><span className="whitespace-nowrap rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold text-[var(--head-ink)]">{entities[best]} {best === 0 ? 'gana' : 'lidera'}</span></td></tr></tfoot>
            </table>
          </div>
          <p className="m-0 border-t border-stone-200 px-3 py-1.5 text-[11px] text-stone-500">Cada celda: calificación / puntaje ponderado. Pasa el cursor por una fila para verla en el radar.</p>
        </div>
      </div>
      )}

      {view === 'read' && (
      <div className="grid gap-3 @3xl:grid-cols-3">
        <div className={`${card} p-3`}>
          <h3 className="m-0 mb-2 font-[family-name:var(--display)] text-base font-bold" style={{ color: 'var(--ok)' }}>Ventajas competitivas</h3>
          <ul className="m-0 grid list-none gap-2 p-0">{(read.adv.length ? read.adv.map((t) => ({ t, p: '' })) : factors.map((f, i) => ({ f, i })).filter((x) => status[x.i] === 'ventaja').map((x) => ({ t: x.f.name, p: `+${f2(x.f.weight * (rate(x.f, 0, x.i) - avgOthers(x.f)))} pts` }))).map((x, k) => <li key={k} className="rounded-lg bg-[var(--ok)]/10 px-3 py-2 text-[13px] leading-snug"><Markdown text={x.t} />{x.p && <b className="text-xs text-[var(--ok)]">{x.p}</b>}</li>)}{!read.adv.length && count('ventaja') === 0 && <li className="text-sm text-stone-500">Sin ventajas frente al promedio de rivales.</li>}</ul>
        </div>
        <div className={`${card} p-3`}>
          <h3 className="m-0 mb-2 font-[family-name:var(--display)] text-base font-bold" style={{ color: 'var(--danger)' }}>Brechas críticas</h3>
          <ul className="m-0 grid list-none gap-2 p-0">{(read.gap.length ? read.gap.map((t) => ({ t, p: '' })) : gaps.map((g) => ({ t: g.f.name, p: `+${f2(g.pot)} pts potenciales` }))).map((x, k) => <li key={k} className="rounded-lg bg-[var(--danger)]/10 px-3 py-2 text-[13px] leading-snug"><Markdown text={x.t} />{x.p && <b className="text-xs text-[var(--danger)]">{x.p}</b>}</li>)}{!read.gap.length && !gaps.length && <li className="text-sm text-stone-500">Sin brechas frente a los rivales.</li>}</ul>
        </div>
        <div className="rounded-2xl bg-[var(--head-bg)] p-3 text-[var(--head-ink)] shadow-md">
          <span className="block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[var(--head-ink)]/70">Escenario objetivo</span>
          <b className="mt-1 block font-[family-name:var(--display)] text-3xl text-[var(--accent-ink)]">{f2(target)} <span className="text-base text-[var(--accent-ink)]/60">/ {f2(max)}</span></b>
          <p className="m-0 mt-1 text-sm text-[var(--accent-ink)]/80">{gaps.length ? `Cerrando ${gaps.length === 1 ? 'la brecha' : `las ${gaps.length} brechas`}, ${entities[0]} pasaría de ${f2(base)} a ${f2(target)}.` : `${entities[0]} ya no tiene brechas frente a los rivales.`}</p>
          {gaps.length > 0 && <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">{gaps.map((g) => <li key={g.i} className="flex items-center justify-between gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm"><span className="min-w-0 flex-1">{g.f.name}</span><b className="text-[var(--accent)]">+{f2(g.pot)}</b></li>)}</ul>}
          {gaps.length > 0 && <button onClick={() => { setSim(gaps.map((g) => g.i)); setSimOpen(true); }} className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-3 py-1.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--head-bg)] hover:bg-[var(--accent)]"><Ico d={I.up} size={16} />Simular este escenario</button>}
        </div>
      </div>
      )}
      {view === 'read' && read.rest.length > 0 && <div className="md text-sm"><Markdown text={read.rest.join('\n')} /></div>}
    </section>
  );
}
