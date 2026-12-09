import { useMemo, useState, type ReactNode } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { clean, noData, parseTable, subsections, type Table } from '../lib/mdtables';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { Markdown } from './Markdown';
import { ReportBody } from './ReportBody';

/** Pestaña «Implementación de S/TD» (guía PESI, cap. IV): proyectos, plan de migración por fases, cronograma con presupuesto e indicadores. */

const ICO = 'M4 19V5M4 19h16M8 15l3-3 3 2 4-6';
const VITAL = /\b(?:F[OA]|D[OA])\s?\d{1,2}\b/;
const vitalOf = (s = '') => (VITAL.exec(s)?.[0] ?? '').replace(/\s/g, '').toUpperCase();
const vstyle = (v?: string) => (v ? { ['--q' as string]: catVar(codeCat(v)) } : undefined);
const PRIO: Record<string, string> = { alta: 'var(--c-red)', media: 'var(--c-amber)', baja: 'var(--muted)' };
const prioInk = (v = '') => PRIO[clean(v).toLowerCase().split(/\s/)[0]] ?? 'var(--faint)';
const shortHead = (h: string) => h.replace(/\s*\(.*$/, '').trim();
const money = (s = '') => { const d = s.replace(/[^\d]/g, ''); return d ? Number(d) : null; };
const fmt = (n: number) => `S/ ${n.toLocaleString('es-PE').replace(/,/g, ' ')}`;
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function monthOf(s = ''): number | null {
  const t = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), m = t.includes('setiembre') ? 8 : MONTHS.findIndex((x) => t.includes(x)), y = /\b(20\d\d)\b/.exec(t)?.[1];
  return m < 0 || !y ? null : Number(y) * 12 + m;
}
const monthLabel = (i: number) => `${MS[i % 12]} ${String(Math.floor(i / 12)).slice(2)}`;

const STAGES = {
  proj: /^(?:4\.)?1\b|proyectos/i, plan: /^(?:4\.)?2\b|migraci/i, cron: /^(?:4\.)?3\b|cronograma/i, seg: /^(?:4\.)?4\b|beneficios|indicadores/i,
};
function parse(md: string) {
  const t: Partial<Record<keyof typeof STAGES, Table>> = {};
  const text: Record<string, string> = {};
  for (const s of subsections(md.replace(/^(?=[^#\n]*Resumen ejecutivo)/m, '### '))) {
    const key = (Object.keys(STAGES) as (keyof typeof STAGES)[]).find((k) => STAGES[k].test(s.title) && !t[k]);
    const tb = key && parseTable(s.body);
    if (key && tb) t[key] = tb;
    else if (/^resumen/i.test(s.title)) text.sum = s.body.trim();
    else if (/^conclusiones/i.test(s.title)) text.con = s.body.trim();
    else if (/^recomendaciones/i.test(s.title)) text.rec = s.body.trim();
    else if (/^referencias/i.test(s.title)) text.ref = s.body.trim();
  }
  return { t, text };
}

function Dlg({ title, width = '48rem', onClose, children }: { title: string; width?: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogBox label={title} width={width} onClose={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialog-h"><b>{title}</b><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>
        <div className="pt-dialog-b">{children}</div>
      </div>
    </DialogBox>
  );
}
const Fields = ({ head, row, skip = 0 }: { head: string[]; row: string[]; skip?: number }) => (
  <dl className="sd-fields">{head.map((h, k) => (k >= skip && row[k] ? <div key={k}><dt className="rs-lbl">{shortHead(h)}</dt><dd>{/^presupuesto/i.test(h) && /^[\d\s.,]+$/.test(row[k]) ? `S/ ${row[k]}` : row[k]}</dd></div> : null))}</dl>
);

type Tab = 'gantt' | 'proj' | 'plan' | 'seg';
export function ImplView({ md }: { md: string }) {
  const { t, text } = useMemo(() => parse(md), [md]);
  const [tab, setTab] = useState<Tab>('gantt');
  const [sel, setSel] = useState<{ k: 'proj' | 'plan' | 'seg'; i: number } | null>(null);
  const [dlg, setDlg] = useState('');
  const proj = t.proj?.rows ?? [], plan = t.plan?.rows ?? [], seg = t.seg?.rows ?? [], cron = t.cron?.rows ?? [];
  if (!t.proj || [t.proj, t.plan, t.cron, t.seg].filter(Boolean).length < 3) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;

  const cronOf = (id: string) => cron.find((r) => clean(r[0]).toUpperCase() === id.toUpperCase());
  const totalRow = cron.find((r) => /total/i.test(r[0])), items = cron.filter((r) => !/total/i.test(r[0]));
  const budget = (r: string[]) => money(r[4]);
  const total = (totalRow && budget(totalRow)) || items.reduce((s, r) => s + (budget(r) ?? 0), 0);
  const maxB = Math.max(1, ...items.map((r) => budget(r) ?? 0));
  const spans = items.map((r) => [monthOf(r[1]), monthOf(r[2])] as const);
  const valid = spans.filter(([a, b]) => a !== null && b !== null) as [number, number][];
  const t0 = valid.length ? Math.min(...valid.map((s) => s[0])) : 0, t1 = valid.length ? Math.max(...valid.map((s) => s[1])) : 0;
  const hasGantt = valid.length > 0, N = t1 - t0 + 1;
  const tabCur: Tab = !hasGantt && tab === 'gantt' ? 'proj' : tab;
  const fin = totalRow?.[5] ?? '';
  const split = [...fin.matchAll(/(\d+)\s*%\s*([^;,]+)/g)].map((m) => ({ pct: +m[1], name: clean(m[2]) }));
  const now = new Date(), nowIdx = now.getFullYear() * 12 + now.getMonth();
  const openProj = (id: string) => { const i = proj.findIndex((r) => clean(r[0]).toUpperCase() === id.toUpperCase()); if (i >= 0) setSel({ k: 'proj', i }); };
  const sub = [`${proj.length} proyectos`, total ? fmt(total) : '', hasGantt ? `${monthLabel(t0)} – ${monthLabel(t1)}` : ''].filter(Boolean).join(' · ');
  const tabs: [Tab, string, number][] = [...(hasGantt ? [['gantt', 'Cronograma', items.length] as [Tab, string, number]] : []), ['proj', 'Proyectos', proj.length], ['plan', 'Fases', plan.length], ['seg', 'Seguimiento', seg.length]];

  const projDlg = sel?.k === 'proj' ? proj[sel.i] : null;
  const c = projDlg ? cronOf(projDlg[0]) : undefined;

  return (
    <section className="tw-iso rs-glass rs pt im" aria-label="Implementación de sistemas y tecnologías digitales">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Implementación de S/TD</h2><p>{sub}</p></div>
        <div className="pt-actions">
          {(text.sum || text.con || text.rec) && <button type="button" className="rs-btn" onClick={() => setDlg('sum')}>Resumen</button>}
          {text.ref && <button type="button" className="rs-btn" onClick={() => setDlg('refs')}>Referencias</button>}
          <button type="button" className="rs-btn" onClick={() => setDlg('full')}>Informe completo</button>
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side im-side" aria-label="Inversión">
          <span className="rs-lbl">Inversión total</span>
          <b className="im-total">{total ? fmt(total) : 'Sin dato'}</b>
          {split.length > 1 ? (
            <>
              <i className="im-split">{split.map((s, k) => <s key={k} style={{ width: `${s.pct}%`, background: `var(--c-${['green', 'amber', 'violet', 'teal'][k % 4]})` }} title={`${s.pct} % ${s.name}`} />)}</i>
              <ul className="im-leg">{split.map((s, k) => <li key={k}><i style={{ background: `var(--c-${['green', 'amber', 'violet', 'teal'][k % 4]})` }} />{s.pct} % {s.name}</li>)}</ul>
            </>
          ) : fin && !noData(fin) ? <small className="im-fin">{clean(fin)}</small> : null}
          <span className="rs-lbl im-hl">Por proyecto</span>
          <ul className="im-bud">
            {items.map((r) => { const v = vitalOf(proj.find((p) => clean(p[0]) === clean(r[0]))?.[2]), b = budget(r); return (
              <li key={r[0]}>
                <button type="button" onClick={() => openProj(r[0])} style={vstyle(v)}>
                  <code>{clean(r[0])}</code><i className="im-b"><s style={{ width: `${((b ?? 0) / maxB) * 100}%` }} /></i><span>{b !== null ? fmt(b) : '—'}</span>
                </button>
              </li>); })}
          </ul>
        </aside>

        <div className="pt-detail">
          <div className="pt-tabs" role="tablist" aria-label="Vistas">
            {tabs.map(([id, label, n]) => <button key={id} type="button" role="tab" aria-selected={tabCur === id} className={tabCur === id ? 'on' : ''} onClick={() => setTab(id)}>{label} <em>{n}</em></button>)}
          </div>

          {tabCur === 'gantt' && (
            <div className="rs-card im-gantt" key="g">
              <div className="im-axis" aria-hidden="true">{Array.from({ length: N }, (_, k) => t0 + k).filter((m) => (m - t0) % (N > 14 ? 3 : N > 8 ? 2 : 1) === 0).map((m) => <span key={m} style={{ left: `${((m - t0) / N) * 100}%` }}>{monthLabel(m)}</span>)}</div>
              <ul>
                {items.map((r, k) => { const [a, b] = spans[k], v = vitalOf(proj.find((p) => clean(p[0]) === clean(r[0]))?.[2]); return (
                  <li key={r[0]}>
                    <button type="button" onClick={() => openProj(r[0])} style={vstyle(v)}>
                      <span className="im-gl"><code>{clean(r[0])}</code><small title={proj.find((p) => clean(p[0]) === clean(r[0]))?.[1]}>{proj.find((p) => clean(p[0]) === clean(r[0]))?.[1]}</small></span>
                      <span className="im-track" style={{ ['--n' as string]: N }}>
                        {a !== null && b !== null && <span className="im-bar" style={{ left: `${((a - t0) / N) * 100}%`, width: `${((b - a + 1) / N) * 100}%` }}><b>{budget(r) !== null ? fmt(budget(r)!) : ''}</b></span>}
                        {nowIdx >= t0 && nowIdx <= t1 && <i className="im-now" style={{ left: `${((nowIdx - t0 + 0.5) / N) * 100}%` }} />}
                      </span>
                    </button>
                  </li>); })}
              </ul>
              <p className="im-note">{monthLabel(t0)} a {monthLabel(t1)}. El color indica la estrategia vital; toca una barra para ver hitos y financiamiento.</p>
            </div>
          )}

          {tabCur === 'proj' && (
            <ul className="rs-card sd-rows" key="p">
              {proj.map((r, i) => { const v = vitalOf(r[2]); return (
                <li key={i}><button type="button" onClick={() => setSel({ k: 'proj', i })} style={vstyle(v)}>
                  <code>{clean(r[0])}</code>
                  <span className="sd-txt"><b title={r[1]}>{r[1]}</b><small>{r[3]}</small></span>
                  {v && <code className="sd-v">{v}</code>}
                  <em style={{ ['--q' as string]: prioInk(r[5]) }}>{clean(r[5])}</em>
                </button></li>); })}
            </ul>
          )}

          {tabCur === 'plan' && (
            <ol className="rs-card sd-rows im-plan" key="f">
              {plan.map((r, i) => (
                <li key={i}><button type="button" onClick={() => setSel({ k: 'plan', i })}>
                  <i className="im-n">{i}</i>
                  <span className="sd-txt"><b>{r[0].replace(/^Fase\s*\d+\s*/i, '') || r[0]}</b><small>{r[4]}</small></span>
                  <code className="sd-v">{r[1]}</code>
                </button></li>))}
            </ol>
          )}

          {tabCur === 'seg' && (
            <ul className="rs-card sd-rows" key="s">
              {seg.map((r, i) => { const meta = noData(r[3]); return (
                <li key={i}><button type="button" onClick={() => setSel({ k: 'seg', i })}>
                  <code>{clean(r[6] || r[1])}</code>
                  <span className="sd-txt"><b title={r[0]}>{r[0]}</b><small>{meta ? 'Línea base y meta por definir' : `Meta: ${r[3]}`} · {r[5]}</small></span>
                  <em style={{ ['--q' as string]: meta ? 'var(--faint)' : 'var(--c-green)' }}>{meta ? 'Sin meta' : 'Con meta'}</em>
                </button></li>); })}
            </ul>
          )}
        </div>
      </div>

      {projDlg && (
        <Dlg title={`${clean(projDlg[0])} · ${projDlg[1]}`} onClose={() => setSel(null)}>
          <Fields head={t.proj!.head} row={projDlg} skip={2} />
          {c && <><span className="rs-lbl im-dh">Cronograma y presupuesto</span><Fields head={t.cron!.head} row={c} skip={1} /></>}
          {plan.filter((r) => new RegExp(`\\b${clean(projDlg[0])}\\b`).test(r[1]) || /PR\d\s*[–-]\s*PR\d/.test(r[1])).length > 0 && <p className="fo-note">Participa en: {plan.filter((r) => new RegExp(`\\b${clean(projDlg[0])}\\b`).test(r[1]) || (() => { const m = /PR(\d)\s*[–-]\s*PR(\d)/.exec(r[1]); const n = Number(clean(projDlg[0]).replace(/\D/g, '')); return !!m && n >= +m[1] && n <= +m[2]; })()).map((r) => r[0].split(/\s/).slice(0, 2).join(' ')).join(', ')}.</p>}
        </Dlg>
      )}
      {sel?.k === 'plan' && <Dlg title={plan[sel.i][0]} onClose={() => setSel(null)}><Fields head={t.plan!.head} row={plan[sel.i]} skip={1} /></Dlg>}
      {sel?.k === 'seg' && <Dlg title={seg[sel.i][0]} onClose={() => setSel(null)}><Fields head={t.seg!.head} row={seg[sel.i]} skip={1} /></Dlg>}
      {dlg === 'sum' && (
        <Dlg title="Resumen, conclusiones y recomendaciones" width="52rem" onClose={() => setDlg('')}>
          <div className="md">{text.sum && <Markdown text={text.sum} />}{text.con && <><h4>Conclusiones</h4><Markdown text={text.con} /></>}{text.rec && <><h4>Recomendaciones</h4><Markdown text={text.rec} /></>}</div>
        </Dlg>)}
      {dlg === 'refs' && <Dlg title="Referencias" onClose={() => setDlg('')}><div className="md"><Markdown text={text.ref} /></div></Dlg>}
      {dlg === 'full' && <Dlg title="Implementación de S/TD · informe completo" width="72rem" onClose={() => setDlg('')}><div className="md"><ReportBody md={md} /></div></Dlg>}
    </section>
  );
}
