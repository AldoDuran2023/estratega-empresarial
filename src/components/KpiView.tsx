import { useMemo, useState } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { parseKpi, simModel, type Kpi, type Persp } from '../lib/kpi';
import { download } from '../lib/utils';
import { Formula } from './Formula';
import { Ico } from './PestelView';
import { ReportBody } from './ReportBody';

const I = {
  tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6', cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', policy: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2.2 2.2L15.5 10', dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  table: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', cards: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5',
  x: 'M6 6l12 12M18 6 6 18', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', chev: 'm6 9 6 6 6-6', flag: 'M5 21V4m0 0h11l-2 4 2 4H5', file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5ZM14 3v5h5',
};
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Chip «[Supuesto: verificar]» sin perder el resto del texto. */
function Tx({ t }: { t: string }) {
  return <>{t.split(/(\[Supuesto[^\]]*\])/i).filter(Boolean).map((x, i) => (/^\[Supuesto/i.test(x) ? <span key={i} className="inline-block whitespace-nowrap text-xs text-[var(--warn)]">(por verificar)</span> : <span key={i}>{x}</span>))}</>;
}

export function KpiView({ md }: { md: string }) {
  const kpis = useMemo(() => parseKpi(md), [md]);
  if (!kpis) return <div className="md"><ReportBody md={md} /></div>;
  return <Inner kpis={kpis} />;
}

/* ------------------------------------------------------------ calendario */
const QN = ['Q1', 'Q2', 'Q3', 'Q4'];
const MES: Record<string, number> = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11 };
/** Trimestre absoluto (año × 4 + 0..3) en que vence la meta; null si el texto no trae fecha. */
function targetOf(goal: string): number | null {
  const t = goal.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const q = t.match(/q([1-4])\s*(?:de\s*)?(20\d\d)/) ?? t.match(/(20\d\d)\s*[-–]?\s*q([1-4])/);
  if (q) return /^q/.test(q[0]) ? +q[2] * 4 + +q[1] - 1 : +q[1] * 4 + +q[2] - 1;
  const m = t.match(/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?\s*(?:de\s*)?(20\d\d)/);
  if (m) return +m[2] * 4 + Math.floor(MES[m[1]] / 3);
  const y = t.match(/\b(20\d\d)\b/);
  return y ? +y[1] * 4 + 3 : null;
}
const measured = (f: string, q: number) => (/semest/i.test(f) ? q % 2 === 1 : /anual/i.test(f) ? q === 3 : true);
const qLabel = (i: number) => `${QN[((i % 4) + 4) % 4]} ${Math.floor(i / 4)}`;

function Calendar({ rows, tone }: { rows: Kpi[]; tone: (k: Kpi) => string }) {
  const now = new Date(), cur = now.getFullYear() * 4 + Math.floor(now.getMonth() / 3);
  const [sel, setSel] = useState('');
  const targets = rows.map((k) => targetOf(k.goal));
  const first = Math.floor(cur / 4) * 4;
  const last = Math.min(first + 19, Math.max(first + 7, ...targets.filter((x): x is number => x != null)));
  const cols = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const years = [...new Set(cols.map((c) => Math.floor(c / 4)))];
  const k = rows.find((r) => r.id === sel) ?? rows[0];
  const kt = targetOf(k.goal);
  const next = cols.filter((c) => c >= cur && (kt == null || c <= kt) && measured(k.freq, c % 4)).slice(0, 4);
  const grid = { gridTemplateColumns: `minmax(10rem,14rem) repeat(${cols.length}, minmax(2.5rem,1fr))` };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[var(--muted)]">
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-[var(--text)]" />Corte de medición</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rotate-45 rounded-[2px] bg-[var(--text)]" />Vence la meta</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-px bg-[var(--accent)]" />Hoy</span>
        <span className="ml-auto">Toca un indicador para ver sus fechas.</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--panel)]">
        <div className="grid min-w-max items-stretch" style={grid} role="grid" aria-label="Calendario de cortes y metas de los KPI">
          <div className="sticky left-0 z-10 bg-[var(--panel)]" />
          {years.map((y) => <div key={y} className="border-l border-[var(--line)] px-2 pt-2 text-xs text-[var(--muted)]" style={{ gridColumn: `span ${cols.filter((c) => Math.floor(c / 4) === y).length}` }}>{y}</div>)}
          <div className="sticky left-0 z-10 border-b border-[var(--line)] bg-[var(--panel)]" />
          {cols.map((c) => <div key={c} className={`border-b border-l border-[var(--line)] pb-2 pt-1 text-center text-[11px] ${c === cur ? 'text-[var(--accent)]' : 'text-[var(--faint)]'}`}>{QN[c % 4]}</div>)}

          {rows.map((r, ri) => { const t = targets[ri], on = r.id === k.id, c = tone(r); return (
            <div key={r.id} className="contents" role="row">
              <button onClick={() => setSel(r.id)} aria-pressed={on} className={`sticky left-0 z-10 flex min-w-0 cursor-pointer items-center gap-2 border-b border-[var(--line)] px-3 py-3 text-left transition-colors ${on ? 'bg-[var(--panel-2)]' : 'bg-[var(--panel)] hover:bg-[var(--panel-2)]'}`}>
                <span className="flex-none font-mono text-xs font-semibold" style={{ color: c }}>{r.fodaCode || r.id}</span>
                <span className="line-clamp-2 min-w-0 text-[13px] leading-snug">{r.name}</span>
              </button>
              {cols.map((q) => { const within = t == null || q <= t, mark = within && measured(r.freq, q % 4), end = t === q; return (
                <button key={q} onClick={() => setSel(r.id)} tabIndex={-1} aria-label={`${r.id} ${qLabel(q)}${end ? ': vence la meta' : mark ? ': corte' : ''}`}
                  title={end ? `${qLabel(q)} · meta: ${r.goal}` : mark ? `${qLabel(q)} · corte ${r.freq.toLowerCase()}` : undefined}
                  className={`relative grid cursor-pointer place-items-center border-b border-l border-[var(--line)] transition-colors ${on ? 'bg-[var(--panel-2)]' : q === cur ? 'bg-[color-mix(in_srgb,var(--accent)_7%,transparent)]' : 'hover:bg-[var(--panel-2)]'}`}>
                  {within && <i className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2" style={{ background: `color-mix(in srgb, ${c} 28%, transparent)` }} />}
                  {end ? <i className="relative size-3 rotate-45 rounded-[3px]" style={{ background: c }} /> : mark ? <i className="relative size-2 rounded-full" style={{ background: c }} /> : null}
                </button>); })}
            </div>); })}
        </div>
      </div>

      <div className="grid gap-x-8 gap-y-4 @2xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <p className="m-0 text-xs text-[var(--muted)]"><span className="font-mono font-semibold" style={{ color: tone(k) }}>{k.fodaCode || k.id}</span> · {k.freq ? <Tx t={k.freq} /> : 'Sin frecuencia'}</p>
          <h3 className="m-0 font-[family-name:var(--display)] text-lg font-medium leading-snug">{k.name}</h3>
          <Formula f={k.formula} size="sm" />
        </div>
        <dl className="m-0 space-y-3 text-sm">
          <div><dt className="text-xs text-[var(--muted)]">Meta</dt><dd className="m-0 mt-0.5 leading-snug">{k.goal}{kt != null ? ` (vence ${qLabel(kt)})` : ''}</dd></div>
          <div><dt className="text-xs text-[var(--muted)]">Próximos cortes</dt><dd className="m-0 mt-0.5">{next.length ? next.map((c) => qLabel(c)).join(' · ') : 'Sin cortes pendientes en el horizonte'}</dd></div>
          <div><dt className="text-xs text-[var(--muted)]">Responsable</dt><dd className="m-0 mt-0.5 leading-snug"><Tx t={k.role} /></dd></div>
        </dl>
      </div>
    </div>
  );
}

/** Color de cada perspectiva: se mantiene en filtros, tarjetas y calendario. */
const PC: Record<Persp, string> = { 'Procesos internos': 'var(--c-blue)', Financiera: 'var(--c-green)', 'Clientes / Aprendizaje': 'var(--c-violet)' };
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;

function Inner({ kpis }: { kpis: Kpi[] }) {
  const [view, setView] = useState<'list' | 'time'>('list');
  const [flt, setFlt] = useState<'' | Persp>('');
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState('');
  const [sim, setSim] = useState('');
  const [vals, setVals] = useState<Record<string, Record<string, number>>>({});
  const persps = [...new Set(kpis.map((k) => k.persp))];
  const rows = kpis.filter((k) => (!flt || k.persp === flt) && (!q.trim() || [k.id, k.fodaCode, k.role, k.name, k.strategy].join(' ').toLowerCase().includes(q.trim().toLowerCase())));
  const years = kpis.flatMap((k) => (k.goal.match(/20\d\d/g) ?? []).map(Number));
  const horizon = years.length ? `${Math.min(new Date().getFullYear(), ...years)}–${Math.max(...years)}` : '';
  const verified = kpis.filter((k) => k.assumption).length;
  const result = (k: Kpi) => { const v = vals[k.id]; if (!v) return null; const m = simModel(k); return m.inputs.every((i) => v[i.key] != null) ? m.calc(v) : null; };
  const pct = (k: Kpi) => { const r = result(k); return r != null && k.goalNum ? Math.max(0, Math.min(100, (r / k.goalNum) * 100)) : null; };
  const tone = (k: Kpi) => (k.fodaCode ? catVar(codeCat(k.fodaCode)) : PC[k.persp]);
  const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
  const seg = (on: boolean) => `cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${on ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;
  const chip = (on: boolean) => `cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${on ? 'border-transparent bg-[var(--solid-bg)] text-[var(--solid-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--text)]'}`;

  const csv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const head = ['ID', 'Estrategia vital', 'KPI', 'Tipo', 'Fórmula', 'Fuente', 'Frecuencia', 'Valor actual', 'Meta y plazo', 'Responsable'];
    download('tablero-kpi.csv', '﻿' + [head, ...kpis.map((k) => [k.id, `${k.fodaCode}: ${k.strategy}`, k.name, k.tipo, k.formula, k.source, k.freq, k.current, k.goal, k.role])].map((r) => r.map(esc).join(',')).join('\n'));
    setMenu(false);
  };
  const setVal = (id: string, key: string, raw: string) => setVals((s) => { const cur = { ...(s[id] ?? {}) }; if (raw === '') delete cur[key]; else cur[key] = +raw; return { ...s, [id]: cur }; });

  return (
    <section className="tw-iso @container my-2 space-y-4 text-[var(--text)]" aria-label="Tablero de KPI">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_20rem]">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Tablero de KPI</h2>
          <p className="m-0 mt-1 max-w-[62ch] text-sm leading-snug text-[var(--muted)]">Un indicador por estrategia vital: qué se mide, cómo se calcula, quién responde y cuándo vence la meta.</p>
        </div>
        <div className="relative">
          <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} className="btn ghost sm"><Ico d={I.dl} size={14} />Descargar<Ico d={I.chev} size={12} /></button>
          {menu && <div className="absolute right-0 z-30 mt-1 w-44 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--panel)] shadow-xl"><button onClick={csv} className="block w-full cursor-pointer px-3.5 py-2 text-left text-sm hover:bg-[var(--panel-2)]">Excel (CSV)</button><button onClick={() => { setMenu(false); window.print(); }} className="block w-full cursor-pointer px-3.5 py-2 text-left text-sm hover:bg-[var(--panel-2)]">PDF (imprimir)</button></div>}
        </div>
      </header>

      {/* Resumen: cifras clave; las perspectivas filtran */}
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3"><b className="block font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums leading-none text-[var(--accent)]">{kpis.length}</b><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">Indicadores{horizon ? ` · metas ${horizon}` : ''}</span></div>
        {persps.map((p) => { const n = kpis.filter((k) => k.persp === p).length, on = flt === p; return (
          <button key={p} type="button" onClick={() => setFlt(on ? '' : p)} aria-pressed={on} className="cursor-pointer rounded-2xl border p-3 text-left transition-colors" style={{ background: tint(PC[p], on ? 18 : 8), borderColor: on ? PC[p] : tint(PC[p], 30) }}>
            <b className="block font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums leading-none" style={{ color: PC[p] }}>{n}</b><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">{p}</span>
          </button>); })}
        {verified > 0 && <div className="rounded-2xl border p-3" style={{ background: tint('var(--warn)', 9), borderColor: tint('var(--warn)', 35) }}><b className="block font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums leading-none text-[var(--warn)]">{verified}</b><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">Con datos por verificar</span></div>}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="inline-flex gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas del tablero">
          <button role="tab" aria-selected={view === 'list'} onClick={() => setView('list')} className={seg(view === 'list')}>Indicadores</button>
          <button role="tab" aria-selected={view === 'time'} onClick={() => setView('time')} className={seg(view === 'time')}>Calendario</button>
        </div>
        {persps.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por perspectiva">
            <button onClick={() => setFlt('')} aria-pressed={!flt} className={chip(!flt)}>Todas</button>
            {persps.map((p) => <button key={p} onClick={() => setFlt(flt === p ? '' : p)} aria-pressed={flt === p} className={chip(flt === p)}><i className="mr-1.5 inline-block size-2 rounded-full" style={{ background: PC[p] }} />{p}</button>)}
          </div>
        )}
        {kpis.length > 4 && (
          <div className="relative ml-auto min-w-[11rem] flex-[1_1_12rem] @3xl:max-w-xs">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--faint)]"><Ico d={I.search} size={15} /></span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar KPI" aria-label="Buscar KPI" className="block h-9 w-full rounded-full border border-[var(--line-strong)] bg-[var(--panel)] pl-9 pr-3 text-sm outline-none focus:border-[var(--accent)]" />
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line-strong)] p-10 text-center"><p className="m-0 text-sm text-[var(--muted)]">Ningún KPI cumple los filtros actuales.</p><button onClick={() => { setQ(''); setFlt(''); }} className="btn ghost sm mt-3">Limpiar filtros</button></div>
      ) : view === 'list' ? (
        <ul className="m-0 grid list-none gap-3 p-0 @3xl:grid-cols-2">
          {rows.map((k) => {
            const on = open === k.id, c = tone(k), pc = PC[k.persp], simOn = sim === k.id, m = simModel(k), v = vals[k.id] ?? {}, r = result(k), p = pct(k), when = targetOf(k.goal);
            return (
              <li key={k.id} className={on ? '@3xl:col-span-2' : ''}>
                <article className="flex h-full flex-col rounded-2xl border bg-[var(--panel)] transition-colors" style={{ borderColor: on ? c : 'var(--line)', boxShadow: on ? `0 0 0 2px ${tint(c, 25)}` : undefined }}>
                  <div className="flex items-start gap-3 p-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <b className="rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: tint(c, 20), color: c }}>{k.fodaCode || k.id}</b>
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(pc, 16), color: pc }}>{k.persp}</span>
                        {k.assumption && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint('var(--warn)', 16), color: 'var(--warn)' }}>Por verificar</span>}
                      </div>
                      <h3 className="m-0 font-[family-name:var(--display)] text-[15.5px] font-bold leading-snug">{k.name}</h3>
                      <p className="m-0 text-xs leading-snug text-[var(--muted)]">Estrategia vital: {k.strategy}</p>
                    </div>
                    <div className="flex-none rounded-xl px-3 py-2 text-right" style={{ background: tint(c, 11) }}>
                      <span className="block text-[10px] font-bold uppercase tracking-[.1em] text-[var(--muted)]">Meta</span>
                      <b className="block font-[family-name:var(--display)] text-2xl font-extrabold tabular-nums leading-tight" style={{ color: c }}>{k.goalNum != null ? `${fmt(k.goalNum)}${k.goalUnit === '%' ? '%' : ''}` : '—'}</b>
                      <span className="block text-[11px] font-semibold text-[var(--muted)]">{when != null ? qLabel(when) : k.goalWhen || ''}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--line)] px-4 py-2.5 text-xs text-[var(--muted)]">
                    <span className="flex items-center gap-1.5"><Ico d={I.clock} size={13} /><Tx t={k.freq || 'Sin frecuencia'} /></span>
                    <span className="flex min-w-0 items-center gap-1.5"><Ico d={I.flag} size={13} /><span className="truncate"><Tx t={k.role || 'Sin responsable'} /></span></span>
                    <span className="ml-auto flex items-center gap-2">
                      <button type="button" onClick={() => { setOpen(on ? '' : k.id); if (on) setSim(''); }} aria-expanded={on} className="flex cursor-pointer items-center gap-1 font-semibold text-[var(--accent)] hover:underline">{on ? 'Ocultar' : 'Detalle'}<span style={{ transform: on ? 'rotate(180deg)' : undefined }} className="transition-transform"><Ico d={I.chev} size={14} /></span></button>
                    </span>
                  </div>
                  {on && (
                    <div className="space-y-4 border-t border-[var(--line)] p-4">
                      <div><span className={`${lbl} mb-1.5`}>Fórmula</span><Formula f={k.formula} /></div>
                      <dl className="m-0 grid gap-3 text-sm @2xl:grid-cols-3">
                        <div className="rounded-xl bg-[var(--panel-2)] p-3"><dt className={lbl}>Línea base</dt><dd className="m-0 mt-1 leading-snug">{k.current ? <Tx t={k.current} /> : '—'}</dd></div>
                        <div className="rounded-xl bg-[var(--panel-2)] p-3"><dt className={lbl}>Meta y plazo</dt><dd className="m-0 mt-1 leading-snug"><Tx t={k.goal} /></dd></div>
                        <div className="rounded-xl bg-[var(--panel-2)] p-3"><dt className={lbl}>Fuente</dt><dd className="m-0 mt-1 leading-snug"><Tx t={k.source} /></dd></div>
                      </dl>
                      {!simOn ? <button onClick={() => setSim(k.id)} className="btn ghost sm"><Ico d={I.tune} size={14} />Simular avance</button> : (
                        <div className="rounded-2xl border p-4" style={{ background: tint(c, 7), borderColor: tint(c, 35) }}>
                          <div className="flex items-center justify-between gap-2"><b className="font-[family-name:var(--display)] text-sm">Simulador de avance</b><button onClick={() => setSim('')} aria-label="Cerrar simulador" className="cursor-pointer text-[var(--muted)] hover:text-[var(--text)]"><Ico d={I.x} size={16} /></button></div>
                          <div className="mt-3 grid gap-3 @sm:grid-cols-2">{m.inputs.map((inp) => <label key={inp.key} className="block text-sm font-semibold">{inp.label}<input type="number" min={0} step="any" value={v[inp.key] ?? ''} onChange={(e) => setVal(k.id, inp.key, e.target.value)} className="mt-1 block h-10 w-full rounded-xl border border-[var(--line-strong)] bg-[var(--panel)] px-3 font-normal outline-none focus:border-[var(--accent)]" /></label>)}</div>
                          <div className="mt-4 flex items-baseline justify-between gap-2"><span className="font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums" style={{ color: c }}>{r != null ? `${fmt(r)}${m.unit === '%' ? '%' : ''}` : '—'}</span><span className="text-sm text-[var(--muted)]">Meta {k.goalNum != null ? `${fmt(k.goalNum)}${k.goalUnit === '%' ? '%' : ''}` : '—'}</span></div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--panel-3)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p ?? 0)}><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${p ?? 0}%`, background: p != null && p >= 100 ? 'var(--ok)' : c }} /></div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="m-0 text-sm text-[var(--muted)]">{p == null ? 'Ingresa los valores para calcular el avance.' : p >= 100 ? 'Meta alcanzada en esta simulación.' : `Avance de ${fmt(p)}% hacia la meta.`}</p><button onClick={() => setVals((s) => { const n = { ...s }; delete n[k.id]; return n; })} className="btn ghost sm">Restablecer</button></div>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      ) : (
        <Calendar rows={rows} tone={tone} />
      )}
    </section>
  );
}
