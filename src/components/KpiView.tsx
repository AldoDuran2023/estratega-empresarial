import { useMemo, useState } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { parseKpi, simModel, type Kpi, type Persp } from '../lib/kpi';
import { download } from '../lib/utils';
import { Formula } from './Formula';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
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
  const selK = kpis.find((k) => k.id === sim);
  const tone = (k: Kpi) => (k.fodaCode ? catVar(codeCat(k.fodaCode)) : 'var(--muted)');
  const lbl = 'block text-xs text-[var(--muted)]';
  const seg = (on: boolean) => `cursor-pointer rounded-md px-3 py-1.5 text-[13px] transition-colors ${on ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;

  const csv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const head = ['ID', 'Estrategia vital', 'KPI', 'Tipo', 'Fórmula', 'Fuente', 'Frecuencia', 'Valor actual', 'Meta y plazo', 'Responsable'];
    download('tablero-kpi.csv', '﻿' + [head, ...kpis.map((k) => [k.id, `${k.fodaCode}: ${k.strategy}`, k.name, k.tipo, k.formula, k.source, k.freq, k.current, k.goal, k.role])].map((r) => r.map(esc).join(',')).join('\n'));
    setMenu(false);
  };

  return (
    <section className="tw-iso @container my-2 space-y-5 text-[var(--text)]" aria-label="Tablero de KPI">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_20rem]">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-semibold tracking-tight">Tablero de KPI</h2>
          <p className="m-0 mt-1 max-w-[60ch] text-sm leading-snug text-[var(--muted)]">{kpis.length} indicadores, uno por estrategia vital{horizon ? `, con metas a ${horizon}` : ''}.{verified > 0 ? ` ${verified} usan datos por verificar.` : ''}</p>
        </div>
        <div className="relative">
          <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} className="btn ghost sm"><Ico d={I.dl} size={14} />Descargar<Ico d={I.chev} size={12} /></button>
          {menu && <div className="absolute right-0 z-30 mt-1 w-44 overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--panel)] shadow-xl"><button onClick={csv} className="block w-full cursor-pointer px-3.5 py-2 text-left text-sm hover:bg-[var(--panel-2)]">Excel (CSV)</button><button onClick={() => { setMenu(false); window.print(); }} className="block w-full cursor-pointer px-3.5 py-2 text-left text-sm hover:bg-[var(--panel-2)]">PDF (imprimir)</button></div>}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="inline-flex gap-0.5 rounded-lg bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas del tablero">
          <button role="tab" aria-selected={view === 'list'} onClick={() => setView('list')} className={seg(view === 'list')}>Indicadores</button>
          <button role="tab" aria-selected={view === 'time'} onClick={() => setView('time')} className={seg(view === 'time')}>Calendario</button>
        </div>
        {persps.length > 1 && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrar por perspectiva">
            {(['', ...persps] as const).map((p) => <button key={p || 'all'} onClick={() => setFlt(p as '' | Persp)} aria-pressed={flt === p} className={`cursor-pointer rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${flt === p ? 'bg-[var(--panel-3)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>{p || 'Todas'}</button>)}
          </div>
        )}
        {kpis.length > 4 && (
          <div className="relative ml-auto min-w-[11rem] flex-[1_1_12rem] @3xl:max-w-xs">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--faint)]"><Ico d={I.search} size={15} /></span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar KPI" className="block w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] py-1.5 pl-8 pr-3 text-sm outline-none focus:border-[var(--accent)]" />
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--line)] p-10 text-center"><p className="m-0 text-sm text-[var(--muted)]">Ningún KPI cumple los filtros actuales.</p><button onClick={() => { setQ(''); setFlt(''); }} className="btn ghost sm mt-3">Limpiar filtros</button></div>
      ) : view === 'list' ? (
        <ul className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
          {rows.map((k) => { const on = open === k.id; return (
            <li key={k.id}>
              <button onClick={() => setOpen(on ? '' : k.id)} aria-expanded={on} className="flex w-full cursor-pointer items-start gap-3 px-1 py-4 text-left transition-colors hover:bg-[var(--panel-2)]">
                <span className="w-11 flex-none pt-0.5 font-mono text-xs font-semibold" style={{ color: tone(k) }}>{k.fodaCode || k.id}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-snug">{k.name}</span>
                  <span className="mt-1 block text-xs leading-snug text-[var(--muted)]">Meta: <Tx t={k.goal} /></span>
                </span>
                <span className="hidden flex-none text-right text-xs text-[var(--muted)] @2xl:block"><Tx t={k.role} /><br /><Tx t={k.freq} /></span>
                <span className="flex-none pt-1 text-[var(--faint)] transition-transform" style={{ transform: on ? 'rotate(180deg)' : undefined }}><Ico d={I.chev} size={16} /></span>
              </button>
              {on && (
                <div className="space-y-4 px-1 pb-5 pl-[3.75rem]">
                  <p className="m-0 text-sm leading-relaxed text-[var(--muted)]">Estrategia vital: {k.strategy}</p>
                  <dl className="m-0 mb-4 grid gap-x-8 gap-y-4 text-sm @2xl:grid-cols-2">
                    <div className="@2xl:col-span-2"><dt className={lbl}>Fórmula</dt><dd className="m-0 mt-1"><Formula f={k.formula} /></dd></div>
                    <div><dt className={lbl}>Línea base</dt><dd className="m-0 mt-0.5 leading-snug">{k.current ? <Tx t={k.current} /> : '—'}</dd></div>
                    <div><dt className={lbl}>Meta</dt><dd className="m-0 mt-0.5 leading-snug"><Tx t={k.goal} /></dd></div>
                    <div><dt className={lbl}>Fuente</dt><dd className="m-0 mt-0.5 leading-snug"><Tx t={k.source} /></dd></div>
                    <div><dt className={lbl}>Responsable y frecuencia</dt><dd className="m-0 mt-0.5 leading-snug"><Tx t={k.role} /> · <Tx t={k.freq} /></dd></div>
                  </dl>
                  <button onClick={() => setSim(k.id)} className="btn ghost sm mt-1"><Ico d={I.tune} size={14} />Simular avance</button>
                </div>
              )}
            </li>); })}
        </ul>
      ) : (
        <Calendar rows={rows} tone={tone} />
      )}

      {selK && (() => { const m = simModel(selK), v = vals[selK.id] ?? {}, r = result(selK), p = pct(selK); return (
        <DialogBox label={`Simulador de ${selK.id}`} width="38rem" onClose={() => setSim('')}>
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1"><p className="m-0 text-xs text-[var(--muted)]">Simulador · {selK.fodaCode || selK.id}</p><h3 className="m-0 mt-1 font-[family-name:var(--display)] text-lg font-medium leading-snug">{selK.name}</h3></div>
              <button onClick={() => setSim('')} aria-label="Cerrar" className="cursor-pointer text-[var(--muted)] hover:text-[var(--text)]"><Ico d={I.x} size={20} /></button>
            </div>
            <div className="mt-4"><Formula f={selK.formula} size="sm" /></div>
            <div className="mt-4 grid gap-4 @sm:grid-cols-2">{m.inputs.map((inp) => <label key={inp.key} className="block text-sm">{inp.label}<input type="number" min={0} step="any" value={v[inp.key] ?? ''} onChange={(e) => setVals((s) => ({ ...s, [selK.id]: { ...(s[selK.id] ?? {}), ...(e.target.value === '' ? {} : { [inp.key]: +e.target.value }) } }))} className="mt-1 block w-full rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 outline-none focus:border-[var(--accent)]" /></label>)}</div>
            <div className="mt-5 border-t border-[var(--line)] pt-4">
              <div className="flex items-baseline justify-between gap-2"><span className="font-[family-name:var(--display)] text-3xl">{r != null ? `${fmt(r)}${m.unit === '%' ? '%' : ''}` : '—'}</span><span className="text-sm text-[var(--muted)]">Meta {selK.goalNum != null ? `${fmt(selK.goalNum)}${selK.goalUnit === '%' ? '%' : ''}` : '—'}</span></div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${p ?? 0}%`, background: tone(selK) }} /></div>
              <p className="m-0 mt-2 text-sm text-[var(--muted)]">{p == null ? 'Ingresa los valores para calcular el avance.' : p >= 100 ? 'Meta alcanzada en esta simulación.' : `Avance de ${fmt(p)}% hacia la meta.`}</p>
            </div>
            <div className="mt-5 flex justify-between gap-2">
              <button onClick={() => setVals((s) => { const n = { ...s }; delete n[selK.id]; return n; })} className="btn ghost sm">Restablecer</button>
              <button onClick={() => setSim('')} className="btn ghost sm">Cerrar</button>
            </div>
          </div>
        </DialogBox>); })()}
    </section>
  );
}
