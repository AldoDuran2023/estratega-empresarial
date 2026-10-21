import { useMemo, useState } from 'react';
import { classifyNotes, parseCpm, parseReading } from '../lib/competitive';
import { download } from '../lib/utils';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';
import { ReportBody } from './ReportBody';

const COLORS = ['#0d9488', '#ea580c', '#64748b', '#4F46E5'];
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
  const lbl = 'block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500';
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const stCol: Record<string, string> = { ventaja: '#059669', paridad: '#D97706', brecha: '#DC2626' };
  const stTxt: Record<string, string> = { ventaja: 'Liderazgo', paridad: 'Paridad', brecha: 'Brecha' };

  const exportMd = () => download('perfil-competitivo.md', `## Perfil competitivo\n\n| Factor | Peso | ${entities.join(' | ')} |\n|---|---|${entities.map(() => '---').join('|')}|\n${factors.map((f) => `| ${f.name} | ${Math.round(f.weight * 100)}% | ${f.ratings.map((r, j) => `${r} / ${f2(f.weight * r)}`.replace(/^(\S+) \/ (\S+)$/, (_, a, b) => `${a} / ${f.scores[j] ? f2(f.scores[j]) : b}`)).join(' | ')} |`).join('\n')}\n| **Total** | 100% | ${cpm.totals.map(f2).join(' | ')} |\n\n${cpm.post}\n`);

  return (
    <section className="tw-iso @container my-4 space-y-5 text-[var(--text)]" aria-label="Perfil competitivo">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full border border-[#0096C7]/30 bg-[#00B4D8]/10 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#0096C7]"><i className="size-1.5 animate-pulse rounded-full bg-[#0096C7]" />Matriz de perfil competitivo (MPC)</span>
          <span className="rounded-full border border-stone-300 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-600">{factors.length} factores críticos de éxito</span>
          {cpm.pre && <button onClick={() => setNote((v) => !v)} aria-expanded={note} className="flex cursor-pointer items-center gap-1 rounded-full border border-stone-300 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-600 hover:bg-[var(--panel-2)]"><Ico d={I.info} size={12} />Nota metodológica</button>}
        </div>
        {note && cpm.pre && <div className="rounded-xl bg-[var(--panel-2)] p-3 text-sm leading-snug text-stone-700"><Markdown text={cpm.pre} /></div>}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-[1_1_24rem]">
            <h2 className="font-[family-name:var(--display)] text-2xl font-bold tracking-tight sm:text-3xl">Perfil competitivo</h2>
            <p className="mt-1 max-w-3xl text-sm text-stone-600">{read.pos[0] ? <Markdown text={read.pos[0]} /> : 'Benchmark de los factores críticos de éxito: calificación de 1 (debilidad mayor) a 4 (fortaleza mayor) ponderada por el peso de cada factor.'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {sectorIdx > 0 && <button onClick={() => setOn((o) => o.map((v, j) => (j === sectorIdx ? !v : v)))} aria-pressed={on[sectorIdx]} className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 px-3.5 py-2 font-[family-name:var(--display)] text-[13px] font-semibold hover:bg-[var(--panel-2)]"><Ico d={I.layers} size={16} />Benchmark sectorial</button>}
            <button onClick={toggleSim} aria-expanded={simOpen} className="flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--solid-bg)] px-3.5 py-2 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] active:scale-[.98]"><Ico d={I.tune} size={16} />Simulador de escenarios</button>
            <button onClick={exportMd} className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 px-3.5 py-2 font-[family-name:var(--display)] text-[13px] font-semibold hover:bg-[var(--panel-2)]"><Ico d={I.dl} size={16} />Exportar</button>
          </div>
        </div>
      </header>

      {simOpen && (
        <div className={`${card} p-4`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Simulador de escenarios</h3><p className="m-0 mt-0.5 text-sm text-stone-600">Marca los factores que {entities[0]} lograría llevar a calificación {max} y mira cómo cambia su puntaje.</p></div>
            <div className="flex items-center gap-3"><b className="font-[family-name:var(--display)] text-xl">{f2(base)} <span className="text-stone-400">→</span> <span style={{ color: totals[0] > base ? '#059669' : undefined }}>{f2(totals[0])}</span></b><button onClick={() => setSim([])} disabled={!sim.length} className="cursor-pointer rounded-lg border border-stone-300 px-3 py-1.5 text-[13px] font-semibold hover:bg-[var(--panel-2)] disabled:cursor-default disabled:opacity-40">Restablecer</button></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {factors.map((f, i) => f.ratings[0] < max && (
              <label key={i} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-colors ${sim.includes(i) ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700' : 'border-stone-300'}`}>
                <input type="checkbox" className="accent-emerald-600" checked={sim.includes(i)} onChange={() => setSim((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))} />{f.name} <span className="text-stone-500">({f.ratings[0]} → {max}, +{f2(f.weight * (max - f.ratings[0]))})</span>
              </label>))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-4">
        {entities.slice(0, 3).map((e, j) => { const sec = isSector(e), rk = rank(j); const delta = j === 0 ? (others.length ? totals[0] - Math.max(...others.map((k) => totals[k])) : 0) : totals[j] - totals[0]; return (
          <div key={e} className={`${card} overflow-hidden`}>
            <div className="h-1" style={{ background: j === 0 ? 'linear-gradient(90deg,#10B981,#0096C7)' : COLORS[j] }} />
            <div className="p-4">
              <div className="flex items-center justify-between gap-2"><span className={lbl}>{e}</span><span className="flex-none whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider" style={{ background: `${COLORS[j]}1f`, color: COLORS[j] }}>{sec ? 'Supuesto' : rk === 1 ? 'Líder' : rk === 2 ? 'Retador' : 'Seguidor'}</span></div>
              <div className="mt-1 flex items-baseline gap-1"><b className="font-[family-name:var(--display)] text-3xl">{f2(totals[j])}</b><span className="text-sm font-semibold text-stone-500">/ {f2(max)}</span></div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${(totals[j] / max) * 100}%`, background: COLORS[j] }} /></div>
              <p className="m-0 mt-1.5 text-xs font-semibold" style={{ color: delta >= 0 ? '#059669' : '#DC2626' }}>{sgn(delta)} {j === 0 ? 'vs. mejor rival' : `vs. ${entities[0]}`}</p>
            </div>
          </div>); })}
        <div className="rounded-2xl bg-[#131b2e] p-4 text-white shadow-lg">
          <span className="block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#7c839b]">Balance de factores</span>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">{(['ventaja', 'paridad', 'brecha'] as const).map((k) => <div key={k} className="rounded-lg bg-white/10 p-2"><b className="font-[family-name:var(--display)] text-2xl text-white">{count(k)}</b><span className="block text-[10px] font-semibold uppercase tracking-normal text-white/70">{k === 'ventaja' ? 'Ventajas' : k === 'paridad' ? 'Paridades' : 'Brechas'}</span></div>)}</div>
        </div>
      </div>

      <div className="grid gap-4 @4xl:grid-cols-12">
        <div className={`${card} p-4 @4xl:col-span-5`}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Radar de capacidades</h3>
            <div className="inline-flex gap-1 rounded-lg bg-[var(--panel-3)] p-1" role="group" aria-label="Modo del radar">{([[false, 'Todos'], [true, 'Solo brechas']] as const).map(([v, l]) => <button key={l} onClick={() => setGapsOnly(v)} aria-pressed={gapsOnly === v} className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${gapsOnly === v ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500'}`}>{l}</button>)}</div>
          </div>
          <div className="relative">
            <svg viewBox="-95 25 630 390" className="block h-auto w-full stroke-none" role="img" aria-label="Radar de calificaciones por factor">
              <defs><linearGradient id="cpmg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#10B981" stopOpacity=".55" /><stop offset="1" stopColor="#0d9488" stopOpacity=".35" /></linearGradient></defs>
              {[1, 2, 3, 4].map((l) => <polygon key={l} points={factors.map((_, i) => pt(i, l).join(',')).join(' ')} fill="none" style={{ stroke: 'var(--line-strong)' }} strokeWidth="1" opacity={l === 4 ? 1 : 0.6} />)}
              {factors.map((f, i) => { const [x, y] = pt(i, max), [lx, ly] = pt(i, max + 0.5), hot = hover === i; return (
                <g key={i}><line x1={cx} y1={cy} x2={x} y2={y} style={{ stroke: 'var(--line-strong)' }} strokeWidth={hot ? 2 : 1} />
                  <text x={lx} y={ly} fontSize="14" fontWeight={hot ? 800 : 600} textAnchor={Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end'} dominantBaseline="middle" style={{ fill: hot ? 'var(--text)' : 'var(--muted)' }}>{f.name.length > 18 ? `${f.name.slice(0, 17)}…` : f.name}<title>{f.name}</title></text></g>); })}
              {entities.map((_, j) => on[j] && (!gapsOnly || j === 0) && (
                <polygon key={j} points={poly(j)} fill={j === 0 ? 'url(#cpmg)' : COLORS[j]} fillOpacity={j === 0 ? 1 : dash(j) ? 0 : 0.18} stroke={COLORS[j]} strokeWidth={j === 0 ? 2.5 : 2} strokeDasharray={dash(j) ? '5 4' : undefined} strokeLinejoin="round" style={j === 0 ? { filter: 'drop-shadow(0 4px 8px rgba(13,148,136,.35))' } : undefined} />))}
              {on[0] && factors.map((f, i) => { const [x, y] = pt(i, rate(f, 0, i)), gap = status[i] === 'brecha'; return (
                <circle key={i} cx={x} cy={y} r={hover === i ? 8 : gapsOnly && !gap ? 4 : 6} fill={gap ? '#DC2626' : '#059669'} style={{ stroke: 'var(--panel)', cursor: 'pointer', transition: 'r .15s' }} strokeWidth="2" opacity={gapsOnly && !gap ? 0.35 : 1} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)}><title>{`${f.name}: ${entities.map((e, j) => `${e} ${rate(f, j, i)}`).join(' · ')}`}</title></circle>); })}
            </svg>
            {hover >= 0 && <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-xl bg-[#0F172A] px-3 py-2 text-xs text-white shadow-xl"><b className="block text-white">{factors[hover].name}</b>{entities.map((e, j) => <span key={j} className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: COLORS[j] }} />{e}: <b className="text-white">{rate(factors[hover], j, hover)}</b></span>)}</div>}
          </div>
          <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Capas del radar">{entities.map((e, j) => <button key={e} onClick={() => setOn((o) => o.map((v, k) => (k === j ? !v : v)))} aria-pressed={on[j]} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-opacity ${on[j] ? '' : 'opacity-40'}`} style={{ borderColor: COLORS[j], color: COLORS[j] }}><i className="size-2 rounded-full" style={{ background: COLORS[j] }} />{e}</button>)}</div>
        </div>

        <div className={`${card} overflow-hidden @4xl:col-span-7`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <thead><tr className="bg-[var(--panel-2)] text-left"><th className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Factor crítico</th><th className="px-2 py-2.5 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Peso</th>
                {entities.map((e, j) => <th key={e} className="px-2 py-2.5 text-[11px] font-bold uppercase tracking-[.1em]" style={{ color: COLORS[j], background: j === 0 ? 'rgba(13,148,136,.08)' : undefined }}>{e}</th>)}<th className="px-2 py-2.5 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Estado</th></tr></thead>
              <tbody>{factors.map((f, i) => (
                <tr key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)} className={`border-t border-stone-200 transition-colors ${hover === i ? 'bg-[var(--panel-2)]' : ''} ${status[i] === 'brecha' ? 'bg-rose-500/[.06]' : ''}`}>
                  <td className="px-3 py-2.5 font-semibold">{f.name}</td>
                  <td className="px-2 py-2.5 text-stone-600">{Math.round(f.weight * 100)}%</td>
                  {entities.map((_, j) => <td key={j} className="px-2 py-2.5" style={{ background: j === 0 ? 'rgba(13,148,136,.08)' : undefined }}><b className="font-[family-name:var(--display)]">{rate(f, j, i)}</b><span className="ml-1 text-xs text-stone-500">/ {f2(j === 0 && sim.includes(i) ? f.weight * max : f.scores[j])}</span></td>)}
                  <td className="px-2 py-2.5"><span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: `${stCol[status[i]]}1f`, color: stCol[status[i]] }}><i className={`size-1.5 rounded-full ${status[i] === 'brecha' ? 'animate-pulse' : ''}`} style={{ background: stCol[status[i]] }} />{stTxt[status[i]]}</span></td>
                </tr>))}</tbody>
              <tfoot><tr className="bg-[#131b2e] text-white"><td className="px-3 py-3 font-bold text-white">Total</td><td className="px-2 py-3 font-bold text-white">{Math.round(factors.reduce((s, f) => s + f.weight, 0) * 100)}%</td>
                {entities.map((e, j) => <td key={e} className="px-2 py-3 font-[family-name:var(--display)] text-base font-bold text-white" style={j === 0 ? { background: '#0d9488' } : undefined}>{f2(totals[j])}</td>)}
                <td className="px-2 py-3"><span className="whitespace-nowrap rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold text-white">{entities[best]} {best === 0 ? 'gana' : 'lidera'}</span></td></tr></tfoot>
            </table>
          </div>
          <p className="m-0 border-t border-stone-200 px-3 py-2 text-xs text-stone-500">Pasa el cursor sobre una fila para resaltar su vértice en el radar. Cada celda: calificación / puntaje ponderado.</p>
        </div>
      </div>

      <div className="grid gap-4 @3xl:grid-cols-3">
        <div className={`${card} border-t-[3px] p-4`} style={{ borderTopColor: '#10B981' }}>
          <h3 className="m-0 mb-2 font-[family-name:var(--display)] text-base font-bold" style={{ color: '#059669' }}>Ventajas competitivas</h3>
          <ul className="m-0 grid list-none gap-2 p-0">{(read.adv.length ? read.adv.map((t) => ({ t, p: '' })) : factors.map((f, i) => ({ f, i })).filter((x) => status[x.i] === 'ventaja').map((x) => ({ t: x.f.name, p: `+${f2(x.f.weight * (rate(x.f, 0, x.i) - avgOthers(x.f)))} pts` }))).map((x, k) => <li key={k} className="rounded-xl bg-emerald-500/10 p-3 text-sm leading-snug"><Markdown text={x.t} />{x.p && <b className="text-xs text-emerald-700">{x.p}</b>}</li>)}{!read.adv.length && count('ventaja') === 0 && <li className="text-sm text-stone-500">Sin ventajas frente al promedio de rivales.</li>}</ul>
        </div>
        <div className={`${card} border-t-[3px] p-4`} style={{ borderTopColor: '#DC2626' }}>
          <h3 className="m-0 mb-2 font-[family-name:var(--display)] text-base font-bold" style={{ color: '#DC2626' }}>Brechas críticas</h3>
          <ul className="m-0 grid list-none gap-2 p-0">{(read.gap.length ? read.gap.map((t) => ({ t, p: '' })) : gaps.map((g) => ({ t: g.f.name, p: `+${f2(g.pot)} pts potenciales` }))).map((x, k) => <li key={k} className="rounded-xl border-l-4 border-l-[#DC2626] bg-rose-500/10 p-3 text-sm leading-snug"><Markdown text={x.t} />{x.p && <b className="text-xs text-rose-700">{x.p}</b>}</li>)}{!read.gap.length && !gaps.length && <li className="text-sm text-stone-500">Sin brechas frente a los rivales.</li>}</ul>
        </div>
        <div className="rounded-2xl bg-[#131b2e] p-4 text-white shadow-lg">
          <span className="block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#7c839b]">Escenario objetivo</span>
          <b className="mt-1 block font-[family-name:var(--display)] text-3xl text-white">{f2(target)} <span className="text-base text-white/60">/ {f2(max)}</span></b>
          <p className="m-0 mt-1 text-sm text-white/80">{gaps.length ? `Cerrando ${gaps.length === 1 ? 'la brecha' : `las ${gaps.length} brechas`}, ${entities[0]} pasaría de ${f2(base)} a ${f2(target)}.` : `${entities[0]} ya no tiene brechas frente a los rivales.`}</p>
          {gaps.length > 0 && <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">{gaps.map((g) => <li key={g.i} className="flex items-center justify-between gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm"><span className="min-w-0 flex-1">{g.f.name}</span><b className="text-[#5dcafd]">+{f2(g.pot)}</b></li>)}</ul>}
          {gaps.length > 0 && <button onClick={() => { setSim(gaps.map((g) => g.i)); setSimOpen(true); }} className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[#131b2e] hover:bg-[#dae2fd]"><Ico d={I.up} size={16} />Simular este escenario</button>}
        </div>
      </div>
      {read.rest.length > 0 && <div className="md text-sm"><Markdown text={read.rest.join('\n')} /></div>}
    </section>
  );
}
