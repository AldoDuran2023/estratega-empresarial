import { useMemo, useState } from 'react';
import type { ParetoRow, PlanRow } from '../lib/quadrants';
import { download } from '../lib/utils';
import { Ico } from './PestelView';

type K = 'FO' | 'FA' | 'DO' | 'DA';
const QC: Record<K, { kind: string; color: string; tint: string }> = {
  FO: { kind: 'Ofensiva', color: '#059669', tint: 'rgba(16,185,129,.12)' }, FA: { kind: 'Defensiva', color: '#0096C7', tint: 'rgba(0,180,216,.12)' },
  DO: { kind: 'Adaptativa', color: '#D97706', tint: 'rgba(245,158,11,.14)' }, DA: { kind: 'Supervivencia', color: '#DC2626', tint: 'rgba(239,68,68,.1)' },
};
const qOf = (id: string) => QC[id.slice(0, 2) as K];
const fmtId = (id: string) => `${id.slice(0, 2)}-${id.slice(2)}`;
const I = { dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14', bolt: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z', arrow: 'M5 12h14m0 0-6-6m6 6-6 6', radio: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1' };

/* ------------------------------------------------------------ periodos del cronograma */
const MON: Record<string, number> = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11 };
type Span = { a: number; b: number; abs: boolean };
function parseSpan(periodo: string, plazo: string): Span {
  const first = periodo.trim() ? parseText(periodo) : null;
  return first ?? parseText(plazo) ?? { a: 0, b: 6, abs: false };
}
function parseText(src: string): Span | null {
  const t = src.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const rel = t.match(/(\d+)\s*(?:-|–|—|a|al)\s*(\d+)\s*mes/) ?? t.match(/mes(?:es)?\s*(\d+)\s*(?:-|–|—|a|al)\s*(?:mes\s*)?(\d+)/);
  if (rel) return { a: +rel[1], b: +rel[2], abs: false };
  const qs = [...t.matchAll(/q([1-4])\s*(?:de\s*)?(\d{4})?/g)];
  if (qs.length) {
    const y0 = +(qs.find((x) => x[2])?.[2] ?? new Date().getFullYear());
    const at = (x: RegExpMatchArray, d: number) => (+(x[2] ?? y0)) * 12 + (+x[1] - 1) * 3 + d;
    return { a: at(qs[0], 0), b: at(qs[qs.length - 1], 3), abs: true };
  }
  const ms = [...t.matchAll(/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?\s*(?:de\s*)?(\d{4})?/g)];
  if (ms.length) {
    const ys = ms.map((x) => x[2]).filter(Boolean).map(Number);
    const y0 = ys[0] ?? new Date().getFullYear(), y1 = ys[ys.length - 1] ?? y0;
    return { a: y0 * 12 + MON[ms[0][1]], b: (ms.length > 1 ? y1 : y0) * 12 + MON[ms[ms.length - 1][1]] + 1, abs: true };
  }
  const yr = [...t.matchAll(/\b(20\d\d)\b/g)].map((x) => +x[1]);
  if (yr.length) return { a: yr[0] * 12, b: yr[yr.length - 1] * 12 + 12, abs: true };
  return /corto/.test(t) ? { a: 0, b: 6, abs: false } : /mediano/.test(t) ? { a: 6, b: 18, abs: false } : /largo/.test(t) ? { a: 18, b: 30, abs: false } : null;
}
const depKind = (d: string) => (/financ|presupuest|capital|inversi|fondos/i.test(d) ? 'FINANCIERA' : /t[eé]cnic|tecnol|sistema|integraci|infraestruct/i.test(d) ? 'TÉCNICA' : /bloque|aprobaci|regulat|legal|normativ|licenc/i.test(d) ? 'BLOQUEANTE' : 'DEPENDENCIA');
const splitDeps = (d: string) => d.split(/;|\s\|\s|\n/).map((x) => x.trim()).filter(Boolean);
const splitRoles = (r: string) => { const t = r.replace(/^[A-ZÁÉÍÓÚ]{2,5}\b[\s:·–—-]+/, '').trim() || r; return t.split(/\s*[/·]\s*|\s+y\s+(?=[A-Z])/).map((x) => x.trim()).filter(Boolean); };
const plazoParts = (t: string): [string, string] => { const m = t.match(/^\s*([^\d]*?)[\s(:·-]*(\d[\d\s–>-]*)?\)?\s*$/); if (!m) return [t, '']; const lab = m[1].replace(/\bplazo\b/i, '').replace(/[-\s]+$/, '').trim(); const rng = (m[2] ?? '').trim(); return [lab ? lab.replace(/(^|-)([a-záéíóú])/gi, (_, a, c) => a + c.toUpperCase()) : '', rng ? `${rng.replace(/\s+/g, '')} meses` : '']; };
const initials = (r: string) => (r.match(/\b[A-ZÁÉÍÓÚ]{2,5}\b/)?.[0] ?? r.split(/\s+/).filter((w) => w.length > 2).slice(0, 2).map((w) => w[0].toUpperCase()).join('')) || '·';

export function ParetoView({ pareto, plan, catalog }: { pareto: ParetoRow[]; plan: PlanRow[]; catalog: { id: string; tipo: string; estrategia: string }[] }) {
  const [hit, setHit] = useState('FO2');
  const [sel, setSel] = useState('');
  const rows = useMemo(() => {
    const sum = pareto.reduce((s, r) => s + (r.score || 0), 0);
    const r = [...pareto].sort((x, y) => x.rank - y.rank).map((x) => ({ ...x, pct: isNaN(x.pct) ? (sum ? (x.score / sum) * 100 : 0) : x.pct }));
    let nv = r.filter((x) => x.vital).length;
    if (!nv) { nv = r.findIndex((x) => x.cum >= 80) + 1 || Math.min(3, r.length); }
    return { r, nv, sum };
  }, [pareto]);
  const { r, nv, sum } = rows;
  const vitals = r.slice(0, nv);
  const cover = vitals.length ? vitals[vitals.length - 1].cum : 0;
  const vitalScore = vitals.reduce((s, x) => s + (x.score || 0), 0);
  const lever = r.length ? cover / ((nv / r.length) * 100) : 0;
  const name = (id: string) => catalog.find((c) => c.id === id)?.estrategia || plan.find((p) => p.id === id)?.estrategia || '';
  const planOf = (id: string, i: number) => plan.find((p) => p.id === id) ?? (plan.every((p) => !p.id) ? plan[i] : undefined);

  const spans = vitals.map((v, i) => { const p = planOf(v.id, i); return p ? parseSpan(p.periodo, p.plazo) : null; });
  const real = spans.filter((x): x is Span => !!x);
  const anyAbs = real.some((x) => x.abs);
  const absMin = Math.min(...real.filter((x) => x.abs).map((x) => x.a));
  const norm = real.map((x) => (anyAbs && !x.abs ? { a: absMin + x.a, b: absMin + x.b, abs: true } : x));
  const t0 = norm.length ? Math.min(...norm.map((x) => x.a)) : 0, t1 = norm.length ? Math.max(...norm.map((x) => x.b)) : 1, tw = Math.max(1, t1 - t0);
  const MFULL = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  /* Marcas en límites naturales (inicio de semestre o trimestre); sin fechas absolutas, cada 6 meses. */
  const step = tw <= 9 ? (anyAbs ? 3 : 2) : 6;
  const ticks: { pos: number; label: string }[] = [];
  for (let m = anyAbs ? Math.ceil(t0 / step) * step : Math.ceil(t0 / step) * step; m <= t1; m += step) {
    const pos = ((m - t0) / tw) * 100;
    if (pos > 97) break;
    ticks.push({ pos, label: anyAbs ? `${MFULL[((m % 12) + 12) % 12]} ${Math.floor(m / 12)}` : `Mes ${m}` });
  }
  const fmtM = (m: number) => (anyAbs ? `${MFULL[((Math.floor(m) % 12) + 12) % 12]} ${Math.floor(Math.floor(m) / 12)}` : `Mes ${Math.round(m)}`);
  const tickStart = fmtM(t0), tickEnd = fmtM(t1 - (anyAbs ? 1 : 0));
  const years = anyAbs ? `${Math.floor(t0 / 12)}–${Math.floor((t1 - 1) / 12)}` : '';

  /* gráfico */
  const W = 1000, H = 290, L = 56, R = 56, T = 22, B = 44, n = r.length || 1, bw = (W - L - R) / n;
  const maxP = Math.max(10, Math.ceil(Math.max(...r.map((x) => x.pct), 1) / 10) * 10);
  const yL = (v: number) => T + (H - T - B) * (1 - v / maxP), yR = (v: number) => T + (H - T - B) * (1 - v / 100);
  const cx = (i: number) => L + bw * i + bw / 2;
  const line = r.map((x, i) => `${i ? 'L' : 'M'}${cx(i)} ${yR(x.cum)}`).join('');

  const exportMd = () => {
    const a = `### Pareto 80/20\n\n| Rank | ID | Puntaje | % individual | % acumulado | |\n|---|---|---|---|---|---|\n${r.map((x, i) => `| ${x.rank} | ${fmtId(x.id)} | ${x.score} | ${x.pct.toFixed(1)}% | ${x.cum}% | ${i < nv ? 'VITAL' : ''} |`).join('\n')}\n`;
    const b = plan.length ? `\n### Cronograma de las estrategias vitales\n\n| Estrategia | Plazo | Periodo | Hitos | Responsable | Dependencia |\n|---|---|---|---|---|---|\n${plan.map((p) => `| ${p.estrategia} | ${p.plazo} | ${p.periodo} | ${p.hitos.join('; ')} | ${p.responsable} | ${p.dependencia} |`).join('\n')}\n` : '';
    download('pareto-hoja-de-ruta.md', `## Pareto 80/20 y hoja de ruta\n\n${a}${b}`);
  };
  const cur = sel || vitals[0]?.id || '';
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const lbl = 'block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500';
  const rowsG = vitals.map((v, i) => {
    const p = planOf(v.id, i);
    const sp = (p && norm[real.indexOf(spans[i] as Span)]) || { a: t0, b: t1 };
    return { v, p, left: ((sp.a - t0) / tw) * 100, width: Math.max(8, ((sp.b - sp.a) / tw) * 100) };
  });
  const selRow = rowsG.find((r) => r.v.id === cur) ?? rowsG[0];
  const selQ = selRow ? qOf(selRow.v.id) : undefined;
  const refs = selRow?.p ? [...new Set((selRow.p.dependencia.toUpperCase().match(/\b(FO|FA|DO|DA)\s*-?\s*\d\b/g) ?? []).map((x) => x.replace(/[\s-]/g, '')))].filter((x) => x !== selRow.v.id) : [];

  return (
    <section id="sec-pareto" className="tw-iso my-6 scroll-mt-4 space-y-5 text-[var(--text)]" aria-label="Análisis de Pareto 80/20">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-[1_1_30rem]">
          <div className="mb-2 flex flex-wrap gap-2">
            {[`Metodología Pareto 80/20`, `${nv} ${nv === 1 ? 'estrategia vital' : 'estrategias vitales'}`, `Cobertura ${cover}%`, years && `Horizonte ${years}`].filter(Boolean).map((c, i) => (
              <span key={i} className={`rounded-full border px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] ${i === 2 ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700' : i === 0 ? 'border-[#0096C7]/30 bg-[#00B4D8]/10 text-[#0096C7]' : 'border-stone-300 text-stone-600'}`}>{c}</span>
            ))}
          </div>
          <h2 className="font-[family-name:var(--display)] text-2xl font-bold tracking-tight sm:text-3xl">Análisis de Pareto 80/20</h2>
          <p className="mt-1 max-w-3xl text-sm text-stone-600">{nv} de {r.length} estrategias ({r.length ? Math.round((nv / r.length) * 100) : 0}% del catálogo) concentran el {cover}% del puntaje: son las vitales y las que se calendarizan.</p>
        </div>
        <button onClick={exportMd} className="flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--solid-bg)] px-4 py-2.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] active:scale-[.98]"><Ico d={I.dl} size={16} />Exportar hoja de ruta</button>
      </header>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className={`${card} p-4`}><span className={lbl}>Concentración</span><div className="mt-1 flex items-center gap-1.5"><b className="font-[family-name:var(--display)] text-2xl text-[#0096C7]">{cover}%</b><span className="text-[#F59E0B]"><Ico d={I.bolt} size={18} /></span></div><p className="m-0 mt-0.5 text-xs text-stone-600">en {nv} estrategias</p></div>
          <div className={`${card} p-4`}><span className={lbl}>Puntaje vital</span><b className="font-[family-name:var(--display)] text-2xl">{vitalScore}</b><span className="text-xs font-semibold text-stone-500"> de {sum}</span><span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><span className="block h-full rounded-full bg-[#10B981]" style={{ width: `${sum ? (vitalScore / sum) * 100 : 0}%` }} /></span></div>
          <div className={`${card} p-4`}><span className={lbl}>Triviales</span><b className="font-[family-name:var(--display)] text-2xl">{r.length - nv}</b><p className="m-0 mt-0.5 text-xs text-stone-600">aportan {Math.max(0, 100 - cover).toFixed(1).replace(/\.0$/, '')}%</p></div>
          <div className="rounded-2xl bg-[#131b2e] p-4 text-white shadow-lg"><span className="block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#7c839b]">Eficiencia</span><b className="font-[family-name:var(--display)] text-2xl text-white">{lever.toFixed(1)}x</b><p className="m-0 mt-0.5 text-xs text-white/70">vs. reparto uniforme</p></div>
        </div>

        <div className={`${card} p-4 sm:p-5`}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><h3 className="font-[family-name:var(--display)] text-base font-bold">Diagrama de Pareto</h3><span className="rounded-full bg-[#0096C7]/10 px-2 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-wider text-[#0096C7]">Vitales vs. triviales</span></div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-stone-600">
              <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#0096C7]" />Individual %</span>
              <span className="flex items-center gap-1.5"><i className="h-0.5 w-3.5 bg-[#10B981]" />Acumulado %</span>
              <span className="flex items-center gap-1.5"><i className="w-3.5 border-t-2 border-dashed border-[#EF4444]" />80%</span>
            </div>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full stroke-none" role="img" aria-label={`Pareto: ${nv} estrategias vitales concentran ${cover}% del impacto`}>
            <defs><linearGradient id="vb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0096C7" /><stop offset="1" stopColor="#0369a1" /></linearGradient></defs>
            {[0, 25, 50, 75, 100].map((g) => <g key={g}><line x1={L} x2={W - R} y1={yR(g)} y2={yR(g)} style={{ stroke: 'var(--line)' }} strokeWidth="1" /><text x={W - R + 8} y={yR(g) + 4} fontSize="12" style={{ fill: 'var(--faint)' }}>{g}%</text><text x={L - 8} y={yL((g / 100) * maxP) + 4} fontSize="12" textAnchor="end" style={{ fill: 'var(--faint)' }}>{Math.round((g / 100) * maxP)}%</text></g>)}
            <rect x={L} y={T} width={bw * nv} height={H - T - B} fill="#0096C7" opacity=".08" />
            {r.map((x, i) => <g key={x.id}><title>{`${fmtId(x.id)} · puntaje ${x.score} · ${x.pct.toFixed(1)}% del total · ${x.cum}% acumulado`}</title><rect x={cx(i) - bw * 0.3} y={yL(x.pct)} width={bw * 0.6} height={H - B - yL(x.pct)} rx="4" fill={i < nv ? 'url(#vb)' : '#94a3b8'} opacity={i < nv ? 1 : 0.55} /><text x={cx(i)} y={yL(x.pct) - 6} textAnchor="middle" fontSize="12" fontWeight="700" style={{ fill: 'var(--text)' }}>{x.pct.toFixed(1)}%</text><text x={cx(i)} y={H - B + 20} textAnchor="middle" fontSize="12" fontWeight="700" style={{ fill: i < nv ? 'var(--text)' : 'var(--faint)' }}>{fmtId(x.id)}</text></g>)}
            <line x1={L} x2={W - R} y1={yR(80)} y2={yR(80)} stroke="#EF4444" strokeWidth="1.5" strokeDasharray="6 5" />
            <line x1={L + bw * nv} x2={L + bw * nv} y1={T} y2={H - B} style={{ stroke: 'var(--faint)' }} strokeWidth="1.5" strokeDasharray="3 4" />
            <path d={line} fill="none" stroke="#10B981" strokeWidth="3" strokeLinejoin="round" />
            {r.map((x, i) => <circle key={x.id} cx={cx(i)} cy={yR(x.cum)} r="4.5" fill="#10B981" style={{ stroke: 'var(--panel)' }} strokeWidth="2" />)}
            {vitals.length > 0 && <g><rect x={L + bw * nv + 10} y={T + 6} width="112" height="26" rx="13" fill="#0F172A" /><text x={L + bw * nv + 66} y={T + 23} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{cover}% acumulado</text></g>}
          </svg>
                  <p className="m-0 mt-1 text-xs text-stone-500">Pasa el cursor sobre una barra para ver su puntaje y % acumulado.</p>
        </div>


      {plan.length > 0 && selRow && (
        <div id="cronograma" className={`${card} scroll-mt-4 overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2"><h3 className="font-[family-name:var(--display)] text-lg font-bold">Cronograma de estrategias vitales</h3>{years && <span className="rounded-full bg-[#0096C7]/10 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-wider text-[#0096C7]">{years}</span>}</div>
            <span className="text-xs text-stone-500">Toca una fila para ver su detalle · los rombos son hitos</span>
          </div>

          <div className="@container"><div className="grid @md:grid-cols-[minmax(0,1fr)_clamp(14rem,36%,21rem)]">
          <div className="min-w-0 space-y-2 px-4 py-4 sm:px-5">
            <div className="relative mx-3 mb-2 h-6 text-[11px] font-semibold text-stone-500" aria-hidden="true">
              <span className="absolute left-0 top-0 rounded bg-[var(--panel-3)] px-1.5 py-0.5 text-stone-700">{tickStart}</span>
              <span className="absolute right-0 top-0 rounded bg-[var(--panel-3)] px-1.5 py-0.5 text-stone-700">{tickEnd}</span>
              {ticks.filter((t) => t.pos > 14 && t.pos < 86).map((t) => <span key={t.label} className="absolute top-0.5 whitespace-nowrap" style={{ left: `${t.pos}%`, transform: 'translateX(-50%)' }}>{t.label}</span>)}
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
              {rowsG.map(({ v, p, left, width }) => { if (!p) return null; const q = qOf(v.id), on = v.id === cur; return (
                <div key={v.id} role="button" tabIndex={0} aria-pressed={on} onClick={() => setSel(v.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(v.id))}
                  className={`min-w-0 cursor-pointer space-y-2 rounded-xl p-3 outline-none transition-all focus-visible:ring-2 focus-visible:ring-[#0096C7] ${on ? 'bg-[var(--panel-2)] ring-2 ring-[#0096C7]/40' : 'hover:bg-[var(--panel-2)]'}`}>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex-none rounded-md px-2 py-1 font-mono text-xs font-bold text-white" style={{ background: q?.color }}>{fmtId(v.id)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold" title={name(v.id) || p.estrategia}>{name(v.id) || p.estrategia}</span>
                    <span className="hidden flex-none text-[11px] font-semibold text-stone-500 sm:block">{q?.kind} · {r.find((x) => x.id === v.id)?.score}/25</span>
                  </div>
                  <div className="relative h-9 rounded-lg bg-[var(--panel-3)]" style={{ overflow: 'visible' }}>
                    {ticks.map((t) => <i key={t.label} className="absolute inset-y-0 w-px" style={{ left: `${t.pos}%`, background: 'var(--line-strong)' }} />)}
                    <div className="absolute top-1 h-7 rounded-md shadow-sm" style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, background: q?.color }} title={p.periodo || p.plazo}>
                      {p.hitos.map((h, k) => { const pos = p.hitos.length > 1 ? (k / (p.hitos.length - 1)) * 88 + 6 : 50; const key = `${v.id}-${k}`; return (
                        <span key={k} onMouseEnter={() => setHit(key)} onMouseLeave={() => setHit('')} aria-label={`Hito ${k + 1}: ${h}`}
                          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] border-2 border-white bg-[#0F172A] transition-transform hover:scale-125" style={{ left: `${pos}%` }}>
                          {hit === key && <span className="absolute bottom-5 left-1/2 z-20 w-52 -translate-x-1/2 -rotate-45 rounded-lg bg-[#0F172A] px-3 py-2 text-left text-xs font-semibold leading-snug text-white shadow-xl">H{k + 1} · {h}</span>}
                        </span>); })}
                    </div>
                  </div>
                </div>); })}
            </div>
            {selRow.p && selRow.p.hitos.length > 0 && (
              <div className="mt-2 rounded-xl border border-stone-200 p-3">
                <span className={`${lbl} mb-2.5`}>Hitos de {fmtId(selRow.v.id)}</span>
                <ol className="m-0 grid list-none gap-2 p-0" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(9.5rem, 1fr))' }}>
                  {selRow.p.hitos.map((h, k) => (
                    <li key={k} className="flex items-start gap-2 rounded-lg bg-[var(--panel-2)] p-2.5">
                      <span className="grid size-6 flex-none place-items-center rounded-full font-[family-name:var(--display)] text-[11px] font-bold text-white" style={{ background: selQ?.color }}>{k + 1}</span>
                      <div className="min-w-0"><p className="m-0 text-[13px] leading-snug">{h}</p><span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Programado</span></div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          {selRow.p && (() => {
            const p = selRow.p, [pk, pr] = plazoParts(p.plazo), per = p.periodo.split(/\s*[–—]\s*|\s+-\s+|\s+a\s+/).filter(Boolean), roles = splitRoles(p.responsable), deps = splitDeps(p.dependencia);
            const box = 'rounded-xl bg-[var(--panel)] p-3';
            return (
              <aside className="space-y-2.5 border-t-4 bg-[var(--panel-2)] p-3 @md:border-l @md:border-l-stone-200" style={{ borderTopColor: selQ?.color }}>
                <div className="flex flex-wrap items-start gap-3">
                  <span className="rounded-md px-2 py-1 font-mono text-xs font-bold text-white" style={{ background: selQ?.color }}>{fmtId(selRow.v.id)}</span>
                  <div className="min-w-0 flex-[1_1_20rem]"><span className={lbl}>Estrategia · {selQ?.kind}</span><p className="m-0 mt-1 text-sm font-semibold leading-snug">{name(selRow.v.id) || p.estrategia}</p></div>
                </div>
                <div className="grid gap-2.5">
                  <div className={box}>
                    <span className={lbl}>Plazo</span>
                    <div className="mt-2 flex flex-wrap items-center gap-2"><span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: selQ?.color }}>{pk || '—'}</span>{pr && <b className="text-sm">{pr}</b>}</div>
                    {per.length > 0 && <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold">{per.map((x, k) => <span key={k} className="contents">{k > 0 && <span className="text-stone-400">→</span>}<span className="rounded-md bg-[var(--panel-2)] px-2 py-1 capitalize">{x}</span></span>)}</div>}
                  </div>
                  <div className={box}>
                    <span className={lbl}>Responsable</span>
                    <div className="mt-2 flex items-center gap-2.5"><span className="grid size-10 flex-none place-items-center rounded-full bg-[#0F172A] font-[family-name:var(--display)] text-xs font-bold text-white">{initials(p.responsable)}</span><b className="text-sm leading-snug">{roles[0] || p.responsable || '—'}</b></div>
                    {roles.length > 1 && <div className="mt-2.5 flex flex-wrap gap-1.5">{roles.slice(1).map((x, k) => <span key={k} className="rounded-full border border-stone-300 px-2.5 py-0.5 text-xs font-semibold text-stone-700">{x}</span>)}</div>}
                  </div>
                  <div className={box}>
                    <span className={lbl}>Dependencias</span>
                    {deps.length ? <ul className="m-0 mt-2 grid list-none gap-2 p-0">{deps.map((d, k) => <li key={k} className="flex flex-col items-start gap-1"><span className="flex-none rounded-full bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#b45309]">{depKind(d)}</span><span className="text-sm leading-snug">{d}</span></li>)}</ul> : <b className="mt-2 block text-sm">Sin dependencias declaradas</b>}
                    {refs.length > 0 && <span className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-stone-600"><Ico d={I.link} size={13} />Depende de {refs.map((x) => <b key={x} className="rounded-full border border-stone-300 px-2 py-0.5">{fmtId(x)}</b>)}</span>}
                  </div>
                </div>
              </aside>
            );
          })()}
          </div></div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#131b2e] px-5 py-4 text-white shadow-lg">
        <div className="min-w-0 flex-[1_1_22rem]"><span className="block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#7c839b]">Dictamen de despliegue</span><p className="m-0 mt-0.5 text-sm leading-snug text-white">{nv} {nv === 1 ? 'estrategia vital' : 'estrategias vitales'} ({vitals.map((v) => fmtId(v.id)).join(', ')}) concentran el {cover}% del impacto; el resto queda en seguimiento.</p></div>
      </div>
    </section>
  );
}
