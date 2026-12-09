import { TAB_ICON } from './AnnexCard';
import { useMemo, useState, type ReactNode } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { parseKpi, simModel, type Kpi, type Persp } from '../lib/kpi';
import { download } from '../lib/utils';
import { Formula } from './Formula';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Chip «[Supuesto: verificar]» sin perder el resto del texto. */
function Tx({ t }: { t: string }) {
  return <>{t.split(/(\[Supuesto[^\]]*\])/i).filter(Boolean).map((x, i) => (/^\[Supuesto/i.test(x) ? <span key={i} className="inline-block whitespace-nowrap text-xs text-[var(--warn)]">(por verificar)</span> : <span key={i}>{x}</span>))}</>;
}

export function KpiView({ md }: { md: string }) {
  const kpis = useMemo(() => parseKpi(md), [md]);
  if (!kpis) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;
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

/** Color de cada perspectiva. */
const PC: Record<Persp, string> = { 'Procesos internos': 'var(--c-blue)', Financiera: 'var(--c-green)', 'Clientes / Aprendizaje': 'var(--c-violet)' };
const ICO = TAB_ICON.kpi;
const clean = (t = '') => t.replace(/\[Supuesto[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim();

function Dlg({ title, width = '56rem', onClose, children }: { title: string; width?: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogBox label={title} width={width} onClose={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialog-h"><b>{title}</b><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>
        <div className="pt-dialog-b">{children}</div>
      </div>
    </DialogBox>
  );
}

function Inner({ kpis }: { kpis: Kpi[] }) {
  const [sel, setSel] = useState(kpis[0].id);
  const [dlg, setDlg] = useState('');
  const [vals, setVals] = useState<Record<string, Record<string, number>>>({});
  const k = kpis.find((x) => x.id === sel) ?? kpis[0];
  const tone = (x: Kpi) => (x.fodaCode ? catVar(codeCat(x.fodaCode)) : PC[x.persp]);
  const result = (x: Kpi) => { const v = vals[x.id]; if (!v) return null; const m = simModel(x); return m.inputs.every((i) => v[i.key] != null) ? m.calc(v) : null; };
  const goalTxt = (x: Kpi) => (x.goalNum != null ? `${fmt(x.goalNum)}${x.goalUnit === '%' ? '%' : ''}` : '—');
  const years = kpis.flatMap((x) => (x.goal.match(/20\d\d/g) ?? []).map(Number));
  const horizon = years.length ? `${Math.min(new Date().getFullYear(), ...years)}–${Math.max(...years)}` : '';
  const verified = kpis.filter((x) => x.assumption).length;
  const setVal = (id: string, key: string, raw: string) => setVals((s) => { const cur = { ...(s[id] ?? {}) }; if (raw === '') delete cur[key]; else cur[key] = +raw; return { ...s, [id]: cur }; });

  const csv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const head = ['ID', 'Estrategia vital', 'KPI', 'Tipo', 'Fórmula', 'Fuente', 'Frecuencia', 'Valor actual', 'Meta y plazo', 'Responsable'];
    download('tablero-kpi.csv', '\ufeff' + [head, ...kpis.map((x) => [x.id, `${x.fodaCode}: ${x.strategy}`, x.name, x.tipo, x.formula, x.source, x.freq, x.current, x.goal, x.role])].map((r) => r.map(esc).join(',')).join('\n'));
  };

  const c = tone(k), m = simModel(k), v = vals[k.id] ?? {}, r = result(k), when = targetOf(k.goal);
  const p = r != null && k.goalNum ? Math.max(0, Math.min(100, (r / k.goalNum) * 100)) : null;

  return (
    <section className="tw-iso rs-glass rs pt kp" aria-label="Tablero de KPI">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Tablero de KPI</h2><p>{kpis.length} {kpis.length === 1 ? 'indicador' : 'indicadores'}, uno por estrategia vital{horizon ? ` · metas ${horizon}` : ''}{verified ? ` · ${verified} por verificar` : ''}</p></div>
        <div className="pt-actions">
          <button type="button" className="rs-btn" onClick={() => setDlg('cal')}>Calendario</button>
          <button type="button" className="rs-btn" onClick={() => setDlg('tabla')}>Tabla completa</button>
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side kp-side" aria-label="Indicadores">
          <span className="rs-lbl">Estrategias vitales</span>
          <ul>
            {kpis.map((x) => { const cx = tone(x); return (
              <li key={x.id}>
                <button type="button" className={sel === x.id ? 'on' : ''} onClick={() => setSel(x.id)} style={{ ['--q' as string]: cx }}>
                  <code>{x.fodaCode || x.id}</code>
                  <span title={x.name}>{x.name}</span>
                  <b>{goalTxt(x)}</b>
                </button>
              </li>); })}
          </ul>
        </aside>

        <div className="pt-detail">
          <div className="rs-card kp-hero" key={k.id} style={{ ['--q' as string]: c }}>
            <div className="kp-tags">
              <code>{k.fodaCode || k.id}</code>
              <span className="kp-persp" style={{ ['--p' as string]: PC[k.persp] }}>{k.persp}</span>
              {k.assumption && <span className="kp-warn">Por verificar</span>}
            </div>
            <h3>{k.name}</h3>
            <p>{k.strategy}</p>
            <div className="kp-goal"><span className="rs-lbl">Meta</span><b>{goalTxt(k)}</b><small>{when != null ? qLabel(when) : k.goalWhen}</small></div>
          </div>

          <div className="kp-facts">
            {([['Línea base', k.current], ['Frecuencia', k.freq], ['Responsable', k.role]] as const).map(([l, t]) => (
              <div className="rs-card" key={l}><span className="rs-lbl">{l}</span><b title={clean(t)}>{clean(t) || '—'}</b>{/supuesto/i.test(t) && <small>por verificar</small>}</div>))}
          </div>

          <div className="rs-card kp-formula"><span className="rs-lbl">Fórmula</span><Formula f={k.formula} size="sm" /></div>

          <div className="kp-foot">
            <span title={clean(k.source)}>Fuente: {clean(k.source) || '—'}</span>
            <button type="button" className="rs-btn cp-sim" onClick={() => setDlg('sim')}>Simular avance</button>
          </div>
        </div>
      </div>

      {dlg === 'cal' && <Dlg title="Calendario de cortes y metas" width="72rem" onClose={() => setDlg('')}><div className="tw-iso @container"><Calendar rows={kpis} tone={tone} /></div></Dlg>}
      {dlg === 'tabla' && (
        <Dlg title="Tablero de KPI completo" width="72rem" onClose={() => setDlg('')}>
          <table className="pt-table"><thead><tr><th>ID</th><th>KPI</th><th>Fórmula</th><th>Fuente</th><th>Frecuencia</th><th>Línea base</th><th>Meta</th><th>Responsable</th></tr></thead>
            <tbody>{kpis.map((x) => <tr key={x.id}><td><b>{x.fodaCode || x.id}</b></td><td>{x.name}</td><td>{x.formula}</td><td>{clean(x.source)}</td><td>{clean(x.freq)}</td><td>{clean(x.current)}</td><td>{x.goal}</td><td>{clean(x.role)}</td></tr>)}</tbody></table>
          {verified > 0 && <p className="fo-note">Algunos datos son supuestos del analista que la dirección debe verificar.</p>}
          <div className="fo-btns"><button type="button" className="rs-btn" onClick={csv}>Descargar Excel (CSV)</button><button type="button" className="rs-btn" onClick={() => window.print()}>Imprimir / PDF</button></div>
        </Dlg>
      )}
      {dlg === 'sim' && (
        <Dlg title={`Simulador de avance · ${k.fodaCode || k.id}`} width="40rem" onClose={() => setDlg('')}>
          <p className="fo-vec">{k.name}</p>
          <div className="kp-inputs">{m.inputs.map((inp) => <label key={inp.key}><span>{inp.label}</span><input type="number" min={0} step="any" value={v[inp.key] ?? ''} onChange={(e) => setVal(k.id, inp.key, e.target.value)} /></label>)}</div>
          <div className="cp-simtot"><b style={{ color: c }}>{r != null ? `${fmt(r)}${m.unit === '%' ? '%' : ''}` : '—'}</b><span>→</span><b>{goalTxt(k)}</b><button type="button" className="rs-btn" disabled={!vals[k.id]} onClick={() => setVals((s) => { const n = { ...s }; delete n[k.id]; return n; })}>Restablecer</button></div>
          <div className="kp-prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p ?? 0)}><i style={{ width: `${p ?? 0}%`, background: p != null && p >= 100 ? 'var(--ok)' : c }} /></div>
          <p className="fo-note">{p == null ? 'Ingresa los valores para calcular el avance.' : p >= 100 ? 'Meta alcanzada en esta simulación.' : `Avance de ${fmt(p)}% hacia la meta.`}</p>
        </Dlg>
      )}
    </section>
  );
}
