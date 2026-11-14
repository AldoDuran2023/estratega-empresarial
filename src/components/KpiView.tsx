import { useMemo, useState } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { parseKpi, simModel, type Kpi, type Persp } from '../lib/kpi';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

const I = {
  tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6', cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', policy: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2.2 2.2L15.5 10', dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  table: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', cards: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5',
  x: 'M6 6l12 12M18 6 6 18', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', chev: 'm6 9 6 6 6-6', flag: 'M5 21V4m0 0h11l-2 4 2 4H5', file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5ZM14 3v5h5',
};
const MONTHS: Record<string, string[]> = { trimestral: ['Mar', 'Jun', 'Sep', 'Dic'], semestral: ['Jun', 'Dic'] };
const freqKey = (f: string) => (/trimest/i.test(f) ? 'trimestral' : /semest/i.test(f) ? 'semestral' : 'anual');
const ORDER = ['trimestral', 'semestral', 'anual'];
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
                    <div className="@2xl:col-span-2"><dt className={lbl}>Fórmula</dt><dd className="m-0 mt-1"><code className="block rounded-md bg-[var(--panel-3)] px-2.5 py-1.5 font-mono text-xs leading-snug">{k.formula}</code></dd></div>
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
        <ul className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
          {[...rows].sort((a, b) => ORDER.indexOf(freqKey(a.freq)) - ORDER.indexOf(freqKey(b.freq))).map((k) => { const fk = freqKey(k.freq), ms = MONTHS[fk] ?? []; return (
            <li key={k.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-1 py-3">
              <span className="w-11 flex-none font-mono text-xs font-semibold" style={{ color: tone(k) }}>{k.fodaCode || k.id}</span>
              <span className="min-w-0 flex-[1_1_16rem] text-[15px] leading-snug">{k.name}</span>
              <span className="text-xs text-[var(--muted)]">{k.freq}{ms.length ? ` · ${ms.join(', ')}` : ''}</span>
              <span className="w-full pl-[3.75rem] text-xs text-[var(--muted)]">{k.role}</span>
            </li>); })}
        </ul>
      )}

      {selK && (() => { const m = simModel(selK), v = vals[selK.id] ?? {}, r = result(selK), p = pct(selK); return (
        <DialogBox label={`Simulador de ${selK.id}`} width="38rem" onClose={() => setSim('')}>
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1"><p className="m-0 text-xs text-[var(--muted)]">Simulador · {selK.fodaCode || selK.id}</p><h3 className="m-0 mt-1 font-[family-name:var(--display)] text-lg font-medium leading-snug">{selK.name}</h3></div>
              <button onClick={() => setSim('')} aria-label="Cerrar" className="cursor-pointer text-[var(--muted)] hover:text-[var(--text)]"><Ico d={I.x} size={20} /></button>
            </div>
            <code className="mt-4 block rounded-md bg-[var(--panel-3)] px-2.5 py-1.5 font-mono text-xs leading-snug">{selK.formula}</code>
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
