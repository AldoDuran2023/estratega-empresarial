import { catVar, codeCat } from '../lib/cat';
import { useMemo, useState } from 'react';
import type { ParetoRow, PlanRow } from '../lib/quadrants';
import { download } from '../lib/utils';
import { Ico } from './PestelView';

type K = 'FO' | 'FA' | 'DO' | 'DA';
const QC: Record<K, { kind: string; color: string; tint: string }> = {
  FO: { kind: 'Ofensiva', color: 'var(--c-green)', tint: 'color-mix(in srgb, var(--c-green) 12%, transparent)' }, FA: { kind: 'Defensiva', color: 'var(--c-blue)', tint: 'color-mix(in srgb, var(--c-blue) 12%, transparent)' },
  DO: { kind: 'Adaptativa', color: 'var(--c-amber)', tint: 'color-mix(in srgb, var(--c-amber) 14%, transparent)' }, DA: { kind: 'Supervivencia', color: 'var(--c-red)', tint: 'color-mix(in srgb, var(--c-red) 10%, transparent)' },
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

export function ParetoView({ pareto, plan, catalog }: { pareto: ParetoRow[]; plan: PlanRow[]; catalog: { id: string; tipo: string; estrategia: string }[] }) {
  const [hit, setHit] = useState('FO2');
  const [sel, setSel] = useState('');
  const [tab, setTab] = useState<'chart' | 'plan'>('chart');
  const rows = useMemo(() => {
    const sum = pareto.reduce((s, r) => s + (r.score || 0), 0);
    const r = [...pareto].sort((x, y) => x.rank - y.rank).map((x) => ({ ...x, pct: isNaN(x.pct) ? (sum ? (x.score / sum) * 100 : 0) : x.pct }));
    let nv = r.filter((x) => x.vital).length;
    if (!nv) { nv = r.findIndex((x) => x.cum >= 80) + 1 || Math.min(3, r.length); }
    return { r, nv, sum };
  }, [pareto]);
  const { r, nv } = rows;
  const vitals = r.slice(0, nv);
  const cover = vitals.length ? vitals[vitals.length - 1].cum : 0;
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
  const card = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)]';
  const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
  const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
  const rowsG = vitals.map((v, i) => {
    const p = planOf(v.id, i);
    const sp = (p && norm[real.indexOf(spans[i] as Span)]) || { a: t0, b: t1 };
    return { v, p, left: ((sp.a - t0) / tw) * 100, width: Math.max(8, ((sp.b - sp.a) / tw) * 100) };
  });
  const selRow = rowsG.find((r) => r.v.id === cur);
  const ficha = r.find((x) => x.id === cur) ?? vitals[0];
  const selQ = ficha ? qOf(ficha.id) : undefined;
  const isVital = !!ficha && vitals.some((v) => v.id === ficha.id);
  const refs = selRow?.p ? [...new Set((selRow.p.dependencia.toUpperCase().match(/\b(FO|FA|DO|DA)\s*-?\s*\d\b/g) ?? []).map((x) => x.replace(/[\s-]/g, '')))].filter((x) => x !== selRow.v.id) : [];
  const idx = ficha ? r.findIndex((x) => x.id === ficha.id) : -1;
  const hop = (d: number) => { const n = r[idx + d]; if (n) setSel(n.id); };

  return (
    <section id="sec-pareto" className="tw-iso my-2 scroll-mt-4 space-y-4 text-[var(--text)]" aria-label="Análisis de Pareto 80/20">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Estrategias vitales</h2>
          <p className="m-0 mt-1 max-w-[62ch] text-sm leading-snug text-[var(--muted)]">Pareto 80/20: {nv} de {r.length} estrategias concentran el {cover}% del puntaje. Esas se calendarizan; el resto queda en seguimiento.</p>
        </div>
        <button onClick={exportMd} className="btn ghost sm"><Ico d={I.dl} size={14} />Exportar</button>
      </header>

      {/* Las vitales, a la vista */}
      <ol className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2 xl:grid-cols-4" aria-label="Estrategias vitales">
        {vitals.map((v, i) => {
          const q = qOf(v.id), on = v.id === cur, c = q?.color ?? 'var(--accent)';
          return (
            <li key={v.id}>
              <button type="button" onClick={() => setSel(v.id)} aria-pressed={on} className="flex h-full w-full cursor-pointer flex-col gap-2 rounded-2xl border p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5"
                style={{ background: tint(c, on ? 15 : 7), borderColor: on ? c : tint(c, 30), boxShadow: on ? `0 0 0 2px ${tint(c, 30)}` : undefined }}>
                <span className="flex items-center gap-2">
                  <span className="grid size-6 flex-none place-items-center rounded-full text-[11px] font-extrabold" style={{ background: c, color: 'var(--accent-ink)' }}>{i + 1}</span>
                  <b className="rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: tint(c, 22), color: c }}>{fmtId(v.id)}</b>
                  <span className="ml-auto text-[11px] font-bold uppercase tracking-wide" style={{ color: c }}>{q?.kind}</span>
                </span>
                <span className="line-clamp-3 text-[13.5px] font-semibold leading-snug">{name(v.id) || fmtId(v.id)}</span>
                <span className="mt-auto flex items-baseline justify-between gap-2 pt-1">
                  <span><b className="font-[family-name:var(--display)] text-2xl font-extrabold tabular-nums" style={{ color: c }}>{v.pct.toFixed(1)}%</b><span className="ml-1 text-[11px] text-[var(--muted)]">del total</span></span>
                  <span className="text-[11px] font-semibold tabular-nums text-[var(--muted)]">acum. {v.cum}%</span>
                </span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, v.cum)}%`, background: c }} /></span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="inline-flex gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas de Pareto">
        {([['chart', 'Diagrama de Pareto'], ...(plan.length ? [['plan', 'Cronograma']] : [])] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k as 'chart' | 'plan')} className={`cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${tab === k ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>{l}</button>
        ))}
      </div>

      {(tab === 'chart' || !plan.length) && (
        <div className={`${card} p-3 sm:p-4`}>
          <div className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[var(--accent)]" />Vital</span>
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[var(--faint)] opacity-50" />En seguimiento</span>
            <span className="flex items-center gap-1.5"><i className="h-0.5 w-3.5 bg-[var(--text)]" />Acumulado</span>
            <span className="flex items-center gap-1.5"><i className="w-3.5 border-t-2 border-dashed border-[var(--danger)]" />80%</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto max-h-72 w-full stroke-none" role="img" aria-label={`Pareto: ${nv} estrategias vitales concentran ${cover}% del impacto`}>
            {[0, 25, 50, 75, 100].map((g) => <g key={g}><line x1={L} x2={W - R} y1={yR(g)} y2={yR(g)} style={{ stroke: 'var(--line)' }} strokeWidth="1" /><text x={W - R + 8} y={yR(g) + 4} fontSize="12" style={{ fill: 'var(--faint)' }}>{g}%</text><text x={L - 8} y={yL((g / 100) * maxP) + 4} fontSize="12" textAnchor="end" style={{ fill: 'var(--faint)' }}>{Math.round((g / 100) * maxP)}%</text></g>)}
            <rect x={L} y={T} width={bw * nv} height={H - T - B} fill="var(--accent)" opacity=".09" rx="6" />
            {r.map((x, i) => { const on = x.id === cur; return (
              <g key={x.id} className="cursor-pointer" onClick={() => setSel(x.id)}><title>{`${fmtId(x.id)} · puntaje ${x.score} · ${x.pct.toFixed(1)}% del total · ${x.cum}% acumulado`}</title>
                <rect x={cx(i) - bw * 0.36} y={T} width={bw * 0.72} height={H - T - B + 28} fill="transparent" />
                <rect x={cx(i) - bw * 0.3} y={yL(x.pct)} width={bw * 0.6} height={H - B - yL(x.pct)} rx="4" fill={catVar(codeCat(fmtId(x.id).replace('-', '')))} opacity={i < nv ? 1 : 0.4} style={on ? { stroke: 'var(--text)' } : undefined} strokeWidth={on ? 2.5 : 0} />
                <text x={cx(i)} y={yL(x.pct) - 6} textAnchor="middle" fontSize="12" fontWeight="700" style={{ fill: 'var(--text)' }}>{x.pct.toFixed(1)}%</text>
                <text x={cx(i)} y={H - B + 20} textAnchor="middle" fontSize="12" fontWeight={on ? 800 : 700} style={{ fill: i < nv || on ? 'var(--text)' : 'var(--faint)' }}>{fmtId(x.id)}</text></g>); })}
            <line x1={L} x2={W - R} y1={yR(80)} y2={yR(80)} stroke="var(--danger)" strokeWidth="1.5" strokeDasharray="6 5" />
            <line x1={L + bw * nv} x2={L + bw * nv} y1={T} y2={H - B} style={{ stroke: 'var(--faint)' }} strokeWidth="1.5" strokeDasharray="3 4" />
            <path d={line} fill="none" stroke="var(--text)" strokeWidth="3" strokeLinejoin="round" />
            {r.map((x, i) => <circle key={x.id} cx={cx(i)} cy={yR(x.cum)} r="4.5" fill="var(--text)" style={{ stroke: 'var(--panel)' }} strokeWidth="2" />)}
            {vitals.length > 0 && <g><rect x={L + bw * nv + 10} y={T + 6} width="112" height="26" rx="13" fill="var(--text)" /><text x={L + bw * nv + 66} y={T + 23} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--bg)">{cover}% acumulado</text></g>}
          </svg>
          {r.length > nv && (
            <div className="mt-2 border-t border-[var(--line)] pt-3">
              <span className={`${lbl} mb-2`}>En seguimiento · {r.length - nv}</span>
              <div className="flex flex-wrap gap-1.5">{r.slice(nv).map((x) => { const c = qOf(x.id)?.color ?? 'var(--muted)', on = x.id === cur; return (
                <button key={x.id} type="button" onClick={() => setSel(x.id)} aria-pressed={on} title={name(x.id)} className="cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors" style={on ? { background: c, color: 'var(--accent-ink)', borderColor: c } : { background: tint(c, 10), color: c, borderColor: tint(c, 30) }}>{fmtId(x.id)} <span className="font-normal opacity-80">{x.pct.toFixed(1)}%</span></button>); })}</div>
            </div>
          )}
          <p className="m-0 mt-2 text-xs text-[var(--muted)]">Pulsa una barra o una estrategia en seguimiento para ver su ficha.</p>
        </div>
      )}

      {plan.length > 0 && rowsG.length > 0 && tab === 'plan' && (
        <div id="cronograma" className={`${card} scroll-mt-4 p-4 sm:p-5`}>
          <p className="m-0 mb-3 text-sm text-[var(--muted)]">{years ? `${years}. ` : ''}Pulsa una fila para ver su ficha; los rombos son hitos.</p>
          <div className="relative mx-3 mb-2 h-6 text-[11px] text-[var(--muted)]" aria-hidden="true">
            <span className="absolute left-0 top-0 rounded bg-[var(--panel-3)] px-1.5 py-0.5">{tickStart}</span>
            <span className="absolute right-0 top-0 rounded bg-[var(--panel-3)] px-1.5 py-0.5">{tickEnd}</span>
            {ticks.filter((t) => t.pos > 14 && t.pos < 86).map((t) => <span key={t.label} className="absolute top-0.5 whitespace-nowrap" style={{ left: `${t.pos}%`, transform: 'translateX(-50%)' }}>{t.label}</span>)}
          </div>
          <div className="grid gap-2">
            {rowsG.map(({ v, p, left, width }) => { if (!p) return null; const q = qOf(v.id), on = v.id === cur; return (
              <div key={v.id} role="button" tabIndex={0} aria-pressed={on} onClick={() => setSel(v.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(v.id))}
                className={`min-w-0 cursor-pointer space-y-2 rounded-xl p-3 outline-none transition-all focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${on ? 'bg-[var(--panel-2)]' : 'hover:bg-[var(--panel-2)]'}`}>
                <div className="flex min-w-0 items-center gap-2.5">
                  <b className="flex-none rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: tint(q?.color ?? 'var(--muted)', 20), color: q?.color }}>{fmtId(v.id)}</b>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium" title={name(v.id) || p.estrategia}>{name(v.id) || p.estrategia}</span>
                  <span className="hidden flex-none text-xs text-[var(--muted)] sm:block">{p.periodo || p.plazo}</span>
                </div>
                <div className="relative h-9 rounded-lg bg-[var(--panel-3)]" style={{ overflow: 'visible' }}>
                  {ticks.map((t) => <i key={t.label} className="absolute inset-y-0 w-px" style={{ left: `${t.pos}%`, background: 'var(--line-strong)' }} />)}
                  <div className="absolute top-1 h-7 rounded-md" style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, background: q?.color }} title={p.periodo || p.plazo}>
                    {p.hitos.map((h, k) => { const pos = p.hitos.length > 1 ? (k / (p.hitos.length - 1)) * 88 + 6 : 50; const key = `${v.id}-${k}`; return (
                      <span key={k} onMouseEnter={() => setHit(key)} onMouseLeave={() => setHit('')} aria-label={`Hito ${k + 1}: ${h}`}
                        className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] border-2 border-[var(--panel)] bg-[var(--text)] transition-transform hover:scale-125" style={{ left: `${pos}%` }}>
                        {hit === key && <span className="absolute bottom-5 left-1/2 z-20 w-52 -translate-x-1/2 -rotate-45 rounded-lg bg-[var(--text)] px-3 py-2 text-left text-xs leading-snug text-[var(--bg)] shadow-xl">H{k + 1} · {h}</span>}
                      </span>); })}
                  </div>
                </div>
              </div>); })}
          </div>
        </div>
      )}

      {/* Ficha de la estrategia elegida */}
      {ficha && (
        <article className={`${card} overflow-hidden`} style={{ borderColor: tint(selQ?.color ?? 'var(--line)', 45) }} aria-label="Ficha de la estrategia" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 sm:px-5" style={{ background: tint(selQ?.color ?? 'var(--accent)', 12) }}>
            <b className="rounded-md px-2 py-0.5 font-mono text-xs" style={{ background: selQ?.color, color: 'var(--accent-ink)' }}>{fmtId(ficha.id)}</b>
            <span className="text-xs font-bold uppercase tracking-wide" style={{ color: selQ?.color }}>{selQ?.kind}</span>
            <span className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide" style={isVital ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { background: 'var(--panel-3)', color: 'var(--muted)' }}>{isVital ? `Vital · n.º ${ficha.rank}` : `En seguimiento · n.º ${ficha.rank}`}</span>
            <span className="ml-auto flex items-center gap-1.5">
              <button type="button" className="btn ghost sm" disabled={idx <= 0} onClick={() => hop(-1)} aria-label="Estrategia anterior">←</button>
              <button type="button" className="btn ghost sm" disabled={idx < 0 || idx >= r.length - 1} onClick={() => hop(1)} aria-label="Estrategia siguiente">→</button>
            </span>
          </div>
          <div className="grid gap-4 p-4 sm:p-5" key={ficha.id}>
            <p className="m-0 max-w-[75ch] text-[15px] font-semibold leading-snug">{name(ficha.id) || selRow?.p?.estrategia || fmtId(ficha.id)}</p>
            <div className="grid grid-cols-3 gap-2">
              {([['Puntaje', String(ficha.score)], ['% del total', `${ficha.pct.toFixed(1)}%`], ['Acumulado', `${ficha.cum}%`]] as const).map(([l, v]) => (
                <div key={l} className="rounded-xl bg-[var(--panel-2)] p-3"><span className={lbl}>{l}</span><b className="mt-0.5 block font-[family-name:var(--display)] text-xl tabular-nums" style={{ color: selQ?.color }}>{v}</b></div>
              ))}
            </div>
            {selRow?.p && (() => {
              const p = selRow.p, [pk, pr] = plazoParts(p.plazo), per = p.periodo.split(/\s*[–—]\s*|\s+-\s+|\s+a\s+/).filter(Boolean), roles = splitRoles(p.responsable), deps = splitDeps(p.dependencia);
              const box = 'rounded-xl border border-[var(--line)] p-3';
              return (
                <>
                  <div className="grid gap-2.5 md:grid-cols-3">
                    <div className={box}><span className={lbl}>Plazo</span><p className="m-0 mt-1.5 text-sm font-semibold">{[pk, pr].filter(Boolean).join(' · ') || '—'}</p>{per.length > 0 && <p className="m-0 mt-1 text-xs capitalize text-[var(--muted)]">{per.join(' → ')}</p>}</div>
                    <div className={box}><span className={lbl}>Responsable</span><p className="m-0 mt-1.5 text-sm font-semibold">{roles[0] || p.responsable || '—'}</p>{roles.length > 1 && <p className="m-0 mt-1 text-xs text-[var(--muted)]">{roles.slice(1).join(' · ')}</p>}</div>
                    <div className={box}><span className={lbl}>Dependencias</span>
                      {deps.length ? <ul className="m-0 mt-1.5 grid list-none gap-1.5 p-0">{deps.map((d, k) => <li key={k} className="text-[13px] leading-snug"><b className="mr-1.5 text-[11px] font-bold uppercase" style={{ color: 'var(--c-amber)' }}>{depKind(d).charAt(0) + depKind(d).slice(1).toLowerCase()}</b>{d}</li>)}</ul> : <p className="m-0 mt-1.5 text-sm text-[var(--muted)]">Sin dependencias declaradas</p>}
                      {refs.length > 0 && <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[var(--muted)]"><Ico d={I.link} size={13} />Depende de {refs.map((x) => <button key={x} type="button" onClick={() => setSel(x)} className="cursor-pointer rounded-full border border-[var(--line-strong)] px-2 py-0.5 hover:bg-[var(--panel-2)]">{fmtId(x)}</button>)}</span>}
                    </div>
                  </div>
                  {p.hitos.length > 0 && (
                    <div>
                      <span className={`${lbl} mb-2`}>Hitos</span>
                      <ol className="m-0 grid list-none gap-2 p-0" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))' }}>
                        {p.hitos.map((h, k) => (
                          <li key={k} className="flex items-start gap-2.5 rounded-xl bg-[var(--panel-2)] p-3">
                            <span className="grid size-6 flex-none place-items-center rounded-full text-[11px] font-extrabold" style={{ background: selQ?.color, color: 'var(--accent-ink)' }}>{k + 1}</span>
                            <p className="m-0 min-w-0 text-[13px] leading-snug">{h}</p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </>
              );
            })()}
            {!selRow?.p && <p className="m-0 text-sm text-[var(--muted)]">{isVital ? 'Esta vital aún no tiene cronograma.' : 'No es vital: se mantiene en seguimiento y no tiene cronograma propio.'}</p>}
          </div>
        </article>
      )}

      <p className="m-0 max-w-[70ch] text-sm leading-relaxed text-[var(--muted)]">{nv} {nv === 1 ? 'estrategia vital' : 'estrategias vitales'} ({vitals.map((v) => fmtId(v.id)).join(', ')}) concentran el {cover}% del impacto.</p>
    </section>
  );
}
