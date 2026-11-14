import { useMemo, useState } from 'react';
import { catTint, catVar, codeCat } from '../lib/cat';
import { parseKpi, simModel, type Kpi, type Persp } from '../lib/kpi';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

const KC = ['var(--c-blue)', 'var(--c-green)', 'var(--muted)', 'var(--c-amber)', 'var(--c-violet)'];
const PC: Record<Persp, string> = { 'Procesos internos': 'var(--c-blue)', Financiera: 'var(--c-green)', 'Clientes / Aprendizaje': 'var(--c-amber)' };
const I = {
  tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M8 14v6', cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', policy: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2.2 2.2L15.5 10', dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  table: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', cards: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5',
  x: 'M6 6l12 12M18 6 6 18', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', chev: 'm6 9 6 6 6-6', flag: 'M5 21V4m0 0h11l-2 4 2 4H5', file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5ZM14 3v5h5',
};
const initials = (r: string) => { const w = r.split(/[\/,]/)[0].split(/\s+/).filter((x) => x.length > 2); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? r).slice(0, 2)).toUpperCase(); };
const MONTHS: Record<string, string[]> = { trimestral: ['Mar', 'Jun', 'Sep', 'Dic'], semestral: ['Jun', 'Dic'] };
const freqKey = (f: string) => (/trimest/i.test(f) ? 'trimestral' : /semest/i.test(f) ? 'semestral' : 'anual');
const ORDER = ['trimestral', 'semestral', 'anual'];
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Chip «[Supuesto: verificar]» sin perder el resto del texto. */
function Tx({ t }: { t: string }) {
  return <>{t.split(/(\[Supuesto[^\]]*\])/i).filter(Boolean).map((x, i) => (/^\[Supuesto/i.test(x) ? <span key={i} className="inline-block whitespace-nowrap rounded-full bg-[var(--warn)]/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[var(--warn)]">Supuesto: verificar</span> : <span key={i}>{x}</span>))}</>;
}

export function KpiView({ md }: { md: string }) {
  const kpis = useMemo(() => parseKpi(md), [md]);
  if (!kpis) return <div className="md"><ReportBody md={md} /></div>;
  return <Inner kpis={kpis} />;
}

function Inner({ kpis }: { kpis: Kpi[] }) {
  const [view, setView] = useState<'table' | 'cards' | 'time'>(() => (typeof window !== 'undefined' && window.innerWidth < 700 ? 'cards' : 'table'));
  const [flt, setFlt] = useState<'' | Persp>('');
  const [q, setQ] = useState('');
  /* filas de la tabla con el texto completo (por defecto se recortan) */
  const [wide, setWide] = useState<Set<string>>(new Set());
  const toggleWide = (id: string) => setWide((w) => { const n = new Set(w); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const [audit, setAudit] = useState(false);
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState('');
  const [vals, setVals] = useState<Record<string, Record<string, number>>>({});
  const color = (k: Kpi) => KC[kpis.indexOf(k) % KC.length];
  const persps = [...new Set(kpis.map((k) => k.persp))];
  const rows = kpis.filter((k) => (!flt || k.persp === flt) && (!q.trim() || [k.id, k.fodaCode, k.role, k.name, k.strategy].join(' ').toLowerCase().includes(q.trim().toLowerCase())));
  const years = kpis.flatMap((k) => (k.goal.match(/20\d\d/g) ?? []).map(Number));
  const horizon = years.length ? `${Math.min(new Date().getFullYear(), ...years)}–${Math.max(...years)}` : '';
  const verified = kpis.filter((k) => k.assumption).length;
  const result = (k: Kpi) => { const v = vals[k.id]; if (!v) return null; const m = simModel(k); return m.inputs.every((i) => v[i.key] != null) ? m.calc(v) : null; };
  const pct = (k: Kpi) => { const r = result(k); return r != null && k.goalNum ? Math.max(0, Math.min(100, (r / k.goalNum) * 100)) : null; };
  const sel = kpis.find((k) => k.id === open);
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const lbl = 'block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500';

  const csv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const head = ['ID', 'Estrategia vital', 'KPI', 'Tipo', 'Fórmula', 'Fuente', 'Frecuencia', 'Valor actual', 'Meta y plazo', 'Responsable'];
    download('tablero-kpi.csv', '﻿' + [head, ...kpis.map((k) => [k.id, `${k.fodaCode}: ${k.strategy}`, k.name, k.tipo, k.formula, k.source, k.freq, k.current, k.goal, k.role])].map((r) => r.map(esc).join(',')).join('\n'));
    setMenu(false);
  };

  const Bar = ({ k }: { k: Kpi }) => { const p = pct(k), c = color(k); return (
    <div><div className="mb-1 flex justify-between text-[11px] font-semibold text-stone-500"><span>{p == null ? 'Línea base por definir' : `${fmt(result(k) as number)}${k.goalUnit === '%' ? '%' : ''} simulado`}</span><span>Meta {k.goalNum != null ? `${fmt(k.goalNum)}${k.goalUnit === '%' ? '%' : ''}` : '—'}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${p ?? 0}%`, background: c }} /></div></div>); };

  return (
    <section className="tw-iso @container my-2 space-y-3 text-[var(--text)]" aria-label="Tablero de KPI">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-[1_1_20rem]">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Tablero KPI · Estrategias vitales</h2>
          <p className="m-0 mt-1 text-[13px] leading-snug text-[var(--muted)]">Un indicador por estrategia vital, con fórmula, fuente, frecuencia, meta, plazo y responsable{horizon ? `. Horizonte ${horizon}` : ''}.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1">{kpis.length} KPI</span>
          {persps.map((p) => <span key={p} className="rounded-full px-2.5 py-1 font-bold" style={{ background: `color-mix(in srgb, ${PC[p]} 12%, transparent)`, color: PC[p] }}>{p}</span>)}
          {verified > 0 && <button onClick={() => setAudit((a) => !a)} aria-expanded={audit} className="cursor-pointer rounded-full bg-[var(--warn)]/15 px-2.5 py-1 font-bold text-[var(--warn)] hover:bg-[var(--warn)]/25">{verified} por verificar {audit ? '▴' : '▾'}</button>}
          <button onClick={() => setOpen(kpis[0].id)} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--solid-bg)] px-3 py-1 text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"><Ico d={I.tune} size={14} />Simular</button>
          <div className="relative">
            <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]"><Ico d={I.dl} size={14} />Descargar tabla<Ico d={I.chev} size={12} /></button>
            {menu && <div className="absolute right-0 z-30 mt-1 w-44 overflow-hidden rounded-xl border border-stone-200 bg-[var(--panel)] shadow-xl"><button onClick={csv} className="block w-full cursor-pointer px-3.5 py-2 text-left text-sm font-semibold hover:bg-[var(--panel-2)]">Excel (CSV)</button><button onClick={() => { setMenu(false); window.print(); }} className="block w-full cursor-pointer px-3.5 py-2 text-left text-sm font-semibold hover:bg-[var(--panel-2)]">PDF (imprimir)</button></div>}
          </div>
        </div>
      </header>

      {verified > 0 && audit && (
        <div className="rounded-xl bg-[var(--panel-2)] p-3">
          <p className="m-0 text-[13px] text-stone-700"><b>Protocolo de verificación:</b> {verified} de {kpis.length} indicadores usan datos que la dirección debe verificar antes de medirlos.</p>
          <div className="mt-2 grid gap-2 @2xl:grid-cols-3">{kpis.filter((k) => k.assumption).map((k) => <div key={k.id} className="rounded-lg bg-[var(--panel)] p-2.5 shadow-sm"><b className="font-[family-name:var(--display)] text-[13px]">{k.id} · {k.role}</b><p className="m-0 mt-1 text-xs leading-snug text-stone-600"><b>Fuente:</b> <Tx t={k.source} /></p><p className="m-0 mt-0.5 text-xs leading-snug text-stone-600"><b>Línea base:</b> {k.current}</p></div>)}</div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas del tablero">
          {([['table', 'Tabla', I.table], ['cards', 'Tarjetas', I.cards], ['time', 'Cronograma', I.clock]] as const).map(([k, l, ic]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-all ${view === k ? 'bg-[var(--panel)] shadow-sm' : 'text-stone-500 hover:text-[var(--text)]'}`}><Ico d={ic} size={15} />{l}</button>)}
        </div>
        {persps.length > 1 && (['', ...persps] as const).map((p) => <button key={p || 'all'} onClick={() => setFlt(p as '' | Persp)} aria-pressed={flt === p} className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${flt === p ? 'border-transparent text-[var(--accent-ink)] shadow-md' : 'border-stone-200 bg-[var(--panel)] text-stone-700 hover:bg-[var(--panel-2)]'}`} style={flt === p ? { background: p ? PC[p as Persp] : 'var(--text)' } : undefined}>{p ? `${p} (${kpis.filter((k) => k.persp === p).length})` : 'Todos'}</button>)}
        {kpis.length > 4 && <div className="relative ml-auto min-w-[12rem] flex-[1_1_14rem] @3xl:max-w-xs"><span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400"><Ico d={I.search} size={15} /></span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar responsable o FODA" aria-label="Buscar KPI" className="block w-full rounded-lg border border-stone-300 bg-[var(--panel)] py-1.5 pl-8 pr-8 text-sm outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent)]/15" />{q && <button onClick={() => setQ('')} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-stone-400 hover:text-[var(--text)]"><Ico d={I.x} size={14} /></button>}</div>}
      </div>

      {rows.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-stone-300 p-10 text-center"><b className="font-[family-name:var(--display)] text-lg">Sin coincidencias</b><p className="m-0 mt-1 text-sm text-stone-600">Ningún KPI cumple los filtros actuales.</p><button onClick={() => { setQ(''); setFlt(''); }} className="mt-3 cursor-pointer rounded-lg bg-[var(--solid-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--solid-ink)]">Limpiar filtros</button></div>
      ) : view === 'table' ? (
        <div className={`${card} overflow-hidden`}><table className="w-full table-fixed border-collapse text-[13px]">
          <thead><tr className="bg-[var(--panel-2)] text-left">{[['KPI y estrategia vital', '28%'], ['Fórmula', '19%'], ['Fuente y frecuencia', '17%'], ['Línea base → meta', '19%'], ['Responsable', '12%'], ['', '5%']].map(([h, w]) => <th key={h || 'x'} style={{ width: w }} className="px-3 py-2 text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">{h}</th>)}</tr></thead>
          <tbody>{rows.map((k) => (
            <tr key={k.id} className="border-t border-stone-200 align-top hover:bg-[var(--panel-2)]">
              <td className="px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5"><span className="rounded px-1.5 py-px font-mono text-[11px] font-bold text-[var(--accent-ink)]" style={{ background: color(k) }}>{k.id}</span>{k.fodaCode && <b className="rounded px-1.5 py-px font-mono text-[11px]" style={{ background: catTint(codeCat(k.fodaCode)), color: catVar(codeCat(k.fodaCode)) }}>{k.fodaCode}</b>}<span className="rounded-full px-2 py-px text-[11px] font-bold" style={{ background: `color-mix(in srgb, ${PC[k.persp]} 12%, transparent)`, color: PC[k.persp] }}>{k.persp}</span></div>
                <b className="mt-1 block leading-snug">{k.name}</b>
                <span className={`mt-0.5 ${wide.has(k.id) ? '' : 'line-clamp-2'} text-xs leading-snug text-stone-500`} title={k.strategy}>{k.strategy}</span>
              </td>
              <td className="px-3 py-2.5"><code className="block rounded-lg bg-[var(--panel-3)] px-2 py-1 font-mono text-xs leading-snug">{k.formula}</code></td>
              <td className="px-3 py-2.5"><div className={wide.has(k.id) ? '' : 'line-clamp-4'}><Tx t={k.source} /></div><p className="m-0 mt-1 text-xs font-bold">{k.freq}</p></td>
              <td className="px-3 py-2.5"><p className={`m-0 mb-1 ${wide.has(k.id) ? '' : 'line-clamp-3'} text-xs leading-snug text-stone-600`} title={k.current}>{k.current}</p><Bar k={k} /><p className={`m-0 mt-1 ${wide.has(k.id) ? '' : 'line-clamp-3'} text-xs font-semibold leading-snug`} title={k.goal}>Meta: {k.goal}</p></td>
              <td className="px-3 py-2.5 leading-snug">{k.role}</td>
              <td className="px-2 py-2.5 text-right"><div className="flex flex-col items-end gap-1.5"><button onClick={() => toggleWide(k.id)} aria-expanded={wide.has(k.id)} aria-label={`${wide.has(k.id) ? 'Recortar' : 'Ver completo'} ${k.id}`} title={wide.has(k.id) ? 'Recortar texto' : 'Ver el texto completo'} className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[var(--line)] text-xs font-bold hover:bg-[var(--panel-3)]">{wide.has(k.id) ? '−' : '+'}</button><button onClick={() => setOpen(k.id)} aria-label={`Analítica de ${k.id}`} title="Analítica y simulación" className="grid size-8 cursor-pointer place-items-center rounded-lg border border-stone-200 hover:bg-[var(--panel-3)]"><Ico d={I.chart} size={16} /></button></div></td>
            </tr>))}</tbody>
        </table></div>
      ) : view === 'cards' ? (
        <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-4">{rows.map((k) => (
          <article key={k.id} className={`${card} flex flex-col overflow-hidden`}>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <div className="flex flex-wrap items-center gap-2"><span className="rounded-md px-2 py-1 font-mono text-xs font-bold text-[var(--accent-ink)]" style={{ background: color(k) }}>{k.id}</span>{k.fodaCode && <b className="rounded bg-[var(--panel-3)] px-1.5 py-0.5 font-mono text-[11px]">{k.fodaCode}</b>}<span className="ml-auto rounded-full bg-[var(--panel-3)] px-2.5 py-0.5 text-[11px] font-bold">{k.freq}</span></div>
              <div><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold leading-snug">{k.name}</h3><p className="m-0 mt-1 text-xs leading-snug text-stone-600">{k.strategy}</p></div>
              <div className="rounded-xl bg-[var(--panel-2)] p-3"><span className={lbl}>{k.persp}</span><p className="m-0 mt-0.5 text-xs text-stone-600">{k.tipo.replace(/;?\s*perspectiva BSC/i, '')}</p></div>
              <code className="block rounded-lg bg-[var(--panel-3)] px-2.5 py-2 font-mono text-xs leading-snug">{k.formula}</code>
              <Bar k={k} />
              <p className="m-0 text-xs text-stone-600"><b>Meta:</b> {k.goal}</p>
              <div className="mt-auto flex items-center gap-2.5 border-t border-stone-200 pt-3"><span className="grid size-9 flex-none place-items-center rounded-full bg-[var(--head-bg)] font-[family-name:var(--display)] text-[11px] font-bold text-[var(--head-ink)]">{initials(k.role)}</span><span className="min-w-0 flex-1 text-xs font-semibold leading-snug">{k.role}</span><button onClick={() => setOpen(k.id)} className="cursor-pointer rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-bold hover:bg-[var(--panel-2)]">Simular</button></div>
            </div></article>))}</div>
      ) : (
        <ol className="m-0 ml-2 list-none space-y-3 border-l-2 border-stone-300 p-0 pl-6">{[...rows].sort((a, b) => ORDER.indexOf(freqKey(a.freq)) - ORDER.indexOf(freqKey(b.freq))).map((k) => { const fk = freqKey(k.freq), ms = MONTHS[fk] ?? [(k.goalWhen.match(/[A-Za-záéíóú]+/)?.[0] ?? 'Cada período').slice(0, 3).replace(/^./, (x) => x.toUpperCase())]; return (
          <li key={k.id} className="relative"><span className="absolute -left-[2.15rem] top-1 grid size-6 place-items-center rounded-full border-2 border-[var(--panel)] text-[11px] font-black text-[var(--accent-ink)]" style={{ background: color(k) }}>{k.id.replace(/\D/g, '') || '·'}</span>
            <div className={`${card} px-4 py-3`}>
              <div className="flex flex-wrap items-center gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Corte {k.freq.toLowerCase()} · {k.id} · {k.name}</h3></div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">{ms.map((m) => <span key={m} className="rounded-full px-2.5 py-0.5 text-xs font-bold text-[var(--accent-ink)]" style={{ background: color(k) }}>{m}</span>)}<span className="text-xs text-stone-500">{fk === 'anual' ? 'cada período' : 'de cada año'}</span></div>
              <div className="mt-3 grid gap-2 text-sm @lg:grid-cols-2"><p className="m-0"><b>Responsable:</b> {k.role}</p><p className="m-0"><b>Meta y plazo:</b> {k.goal}</p></div></div></li>); })}</ol>
      )}

      {sel && (() => { const m = simModel(sel), v = vals[sel.id] ?? {}, r = result(sel), p = pct(sel), c = color(sel); return (
        <DialogBox label={`Simulador de ${sel.id}`} width="42rem" onClose={() => setOpen('')}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[var(--panel)] p-5 shadow-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3"><span className="rounded-md px-2 py-1 font-mono text-xs font-bold text-[var(--accent-ink)]" style={{ background: c }}>{sel.id}</span><div className="min-w-0 flex-1"><h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold leading-snug">{sel.name}</h3><span className="text-xs font-semibold" style={{ color: PC[sel.persp] }}>{sel.persp}</span></div><button onClick={() => setOpen('')} aria-label="Cerrar" className="cursor-pointer text-stone-500 hover:text-[var(--text)]"><Ico d={I.x} size={20} /></button></div>
            <div className="mt-4 grid gap-3 @sm:grid-cols-2"><div className="rounded-xl bg-[var(--panel-2)] p-3.5"><span className={lbl}>Estrategia FODA asignada</span><p className="m-0 mt-1 text-sm leading-snug"><b className="mr-1 rounded bg-[var(--panel-3)] px-1.5 py-0.5 font-mono text-[11px]">{sel.fodaCode}</b>{sel.strategy}</p></div>
              <div className="rounded-xl bg-[var(--panel-2)] p-3.5"><span className={lbl}>Auditoría de la fuente</span><p className="m-0 mt-1 text-sm leading-snug"><Tx t={sel.source} /></p><p className="m-0 mt-1 text-xs text-stone-600">{sel.freq} · {sel.role}</p></div></div>
            <div className="mt-4 rounded-xl border border-stone-200 p-4"><span className={lbl}>Fórmula reproducible</span><code className="mt-1 block rounded-lg bg-[var(--panel-3)] px-2.5 py-2 font-mono text-xs">{sel.formula}</code>
              <div className="mt-3 grid gap-3 @sm:grid-cols-2">{m.inputs.map((inp) => <label key={inp.key} className="block text-sm font-semibold">{inp.label}<input type="number" min={0} step="any" value={v[inp.key] ?? ''} onChange={(e) => setVals((s) => ({ ...s, [sel.id]: { ...(s[sel.id] ?? {}), ...(e.target.value === '' ? {} : { [inp.key]: +e.target.value }) } }))} className="mt-1 block w-full rounded-lg border border-stone-300 bg-[var(--panel)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent)]/15" placeholder="0" /></label>)}</div>
              <div className="mt-4 rounded-xl p-3.5" style={{ background: `color-mix(in srgb, ${c} 8%, transparent)` }}>
                <div className="flex flex-wrap items-end justify-between gap-2"><div><span className={lbl}>Resultado simulado</span><b className="font-[family-name:var(--display)] text-3xl">{r != null ? `${fmt(r)}${m.unit === '%' ? '%' : ''}` : '—'}</b></div><div className="text-right"><span className={lbl}>Meta</span><b className="font-[family-name:var(--display)] text-lg">{sel.goalNum != null ? `${fmt(sel.goalNum)}${sel.goalUnit === '%' ? '%' : ''}` : '—'}</b><span className="block text-xs text-stone-500">{sel.goalWhen}</span></div></div>
                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-all duration-500" style={{ width: `${p ?? 0}%`, background: c }} /></div>
                <p className="m-0 mt-2 text-sm font-semibold" style={{ color: p == null ? undefined : p >= 100 ? 'var(--ok)' : 'var(--warn)' }}>{p == null ? 'Ingresa los valores para calcular el avance.' : p >= 100 ? 'Meta alcanzada en esta simulación.' : `Avance de ${fmt(p)}% hacia la meta.`}</p></div>
              <p className="m-0 mt-2 text-xs text-stone-500">Es una simulación con la fórmula del KPI: no modifica el análisis. Línea base actual: {sel.current}</p></div>
            <div className="mt-4 flex justify-between gap-2"><button onClick={() => setVals((s) => { const n = { ...s }; delete n[sel.id]; return n; })} className="cursor-pointer rounded-lg border border-stone-300 px-3.5 py-2 text-[13px] font-semibold hover:bg-[var(--panel-2)]">Restablecer</button>
              <div className="flex gap-2">{kpis.length > 1 && <button onClick={() => setOpen(kpis[(kpis.indexOf(sel) + 1) % kpis.length].id)} className="cursor-pointer rounded-lg border border-stone-300 px-3.5 py-2 text-[13px] font-semibold hover:bg-[var(--panel-2)]">Siguiente KPI</button>}<button onClick={() => setOpen('')} className="cursor-pointer rounded-lg bg-[var(--solid-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--solid-ink)]">Listo</button></div></div>
          </div></DialogBox>); })()}
    </section>
  );
}
