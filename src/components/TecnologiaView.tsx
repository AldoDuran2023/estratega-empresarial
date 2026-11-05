import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { blankCell, cellLines, mergesIdentity, parseTecnologia, type TecSection, type TecTable } from '../lib/tecnologia';
import { Icon, type IconName } from './Icon';
import { ReportBody } from './ReportBody';

const strip = (s = '') => s.replace(/\*\*/g, '').trim();
const norm = (s = '') => strip(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const yesNo = (c = '') => (/^\W*\**\s*s[ií]\b/i.test(c) ? true : /^\W*\**\s*no\b/i.test(c) ? false : null);
const isTotal = (r: string[]) => r.slice(0, 3).some((c) => /^\W*total\b/i.test(strip(c).replace(/<br\s*\/?>/gi, ' ')));
const isGrand = (r: string[]) => r.slice(0, 3).some((c) => /^\W*total\s+general\b/i.test(strip(c).replace(/<br\s*\/?>/gi, ' ')));

/** Texto con negritas (**x**), cursivas (*x*), chips para «Dato no disponible» y enlaces clicables. */
function rich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[Supuesto[^\]]*\]|Dato no disponible|https?:\/\/[^\s)*]+)/i).filter(Boolean).map((x, i) => {
    if (/^\*\*[^*]+\*\*$/.test(x)) return <strong key={i}>{rich(x.slice(2, -2))}</strong>;
    if (/^\*[^*\s][^*]*\*$/.test(x)) return <em key={i}>{rich(x.slice(1, -1))}</em>;
    if (/^\[Supuesto/i.test(x)) return <span key={i} className="tag warn">Supuesto: verificar</span>;
    if (/^Dato no disponible$/i.test(x)) return <span key={i} className="tec-na">Dato no disponible</span>;
    if (/^https?:\/\//i.test(x)) return <a key={i} href={x} target="_blank" rel="noreferrer noopener" className="tec-link">{x.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>;
    return <span key={i}>{x.replace(/\*+/g, '')}</span>;
  });
}

/** Celda: un párrafo, o lista (numerada si los ítems se corresponden con otra columna) cuando el agente separó con <br>. Vacía → texto de relleno. */
function Val({ t, ordered, empty }: { t: string; ordered?: boolean; empty?: string }) {
  if (blankCell(t)) return empty ? <span className="tec-na">{empty}</span> : null;
  const lines = cellLines(t).map((l) => l.replace(/^[-•·]\s+/, ''));
  if (lines.length === 1) return <p>{rich(lines[0])}</p>;
  const L = ordered ? 'ol' : 'ul';
  return <L className={ordered ? 'num' : undefined}>{lines.map((l, i) => <li key={i}>{rich(l)}</li>)}</L>;
}

/** Primer importe de una celda: moneda y número (admite «S/ 12,500.50», «S/ 45 000 - 60 000», «1.200,50»). */
function money(s = ''): { n: number; cur: string } | null {
  const m = strip(s).replace(/<br\s*\/?>/gi, ' ').match(/([^\d\s-]{0,4}\s?)?(\d[\d.,\s]*\d|\d)/);
  if (!m) return null;
  const raw = m[2].replace(/\s/g, '');
  const lc = raw.lastIndexOf(','), ld = raw.lastIndexOf('.');
  let n: number;
  if (lc > -1 && ld > -1) n = lc > ld ? +raw.replace(/\./g, '').replace(',', '.') : +raw.replace(/,/g, '');
  else if (lc > -1) n = /,\d{3}$/.test(raw) ? +raw.replace(/,/g, '') : +raw.replace(',', '.');
  else if (ld > -1) n = /\.\d{3}$/.test(raw) && raw.split('.').length > 2 ? +raw.replace(/\./g, '') : +raw;
  else n = +raw;
  return Number.isFinite(n) ? { n, cur: (m[1] ?? '').trim() || (/\bUSD\b|US\$/i.test(s) ? 'USD' : /S\//.test(s) ? 'S/' : '') } : null;
}
const fmt = (n: number, cur: string) => `${cur ? cur + ' ' : ''}${n.toLocaleString('es-PE', { maximumFractionDigits: 2 })}`;

/** Matriz de tecnologías o justificación: tabla real, con empresa/misión/visión fusionadas y ítems numerados que se corresponden con su fuente. */
function Matrix({ table }: { table: TecTable }) {
  const merge = mergesIdentity(table);
  const flagCol = table.head.findIndex((h, i) => i > 0 && /etapa/.test(norm(h)) && table.rows.some((r) => yesNo(r[i]) != null));
  const ordered = (h: string) => /tecnolog|fuente/.test(norm(h)) && !/estrategia/.test(norm(h));
  return (
    <table className="tec-table">
      <thead><tr>{table.head.map((h, i) => <th key={i}>{strip(h)}</th>)}</tr></thead>
      <tbody>
        {table.rows.map((r, n) => (
          <tr key={n}>
            {table.head.map((h, c) => {
              if (merge && n > 0 && c < 3) return null;
              const v = r[c] ?? '';
              const span = merge && n === 0 && c < 3;
              const flag = c === flagCol ? yesNo(v) : null;
              const body = flag != null ? v.replace(/^\W*\**\s*(s[ií]|no)\b\**[\s.,:;—–-]*/i, '') : v;
              return (
                <td key={c} data-label={strip(h)} rowSpan={span ? table.rows.length : undefined} className={span ? 'id' : c === 0 ? 'key' : undefined}>
                  {flag != null && <span className={`tag ${flag ? 'ok' : 'warn'}`}>{flag ? 'Sí, primera etapa' : 'No, etapa posterior'}</span>}
                  {c === 0 && !span ? <b><Val t={v} empty="Sin dato" /></b> : <Val t={body} ordered={ordered(h)} empty="Sin dato" />}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Matriz de costos: cálculo visible, subtotales por estrategia, total general destacado y barra de peso por partida. */
function Costs({ table }: { table: TecTable }) {
  const tot = table.head.findIndex((h) => /total/.test(norm(h)));
  const calc = table.head.findIndex((h) => /calculo|formula/.test(norm(h)));
  const src = table.head.findIndex((h) => /fuente/.test(norm(h)));
  const items = table.rows.filter((r) => !isTotal(r));
  const vals = table.rows.map((r) => (tot > -1 && !isTotal(r) ? money(r[tot]) : null));
  const max = Math.max(0, ...vals.map((v) => v?.n ?? 0));
  return (
    <table className="tec-table costs">
      <thead><tr>{table.head.map((h, i) => <th key={i} className={i === tot ? 'num' : undefined}>{strip(h)}</th>)}</tr></thead>
      <tbody>
        {table.rows.map((r, n) => {
          const total = isTotal(r), grand = isGrand(r);
          if (total) {
            const label = r.slice(0, 3).map(strip).find((c) => !blankCell(c)) ?? 'Total';
            const lead = table.head.findIndex((_, c) => !blankCell(r[c]) && c !== tot && c !== calc);
            return (
              <tr key={n} className={grand ? 'grand' : 'sub'}>
                <td colSpan={Math.max(1, (tot > -1 ? tot : table.head.length - 1) - (calc > -1 && calc < tot ? 1 : 0))} className="lbl">{strip(r[Math.max(0, lead)] ?? label)}</td>
                {calc > -1 && calc < tot && <td className="calc"><Val t={r[calc] ?? ''} /></td>}
                {tot > -1 && <td className="num"><b><Val t={r[tot] ?? ''} /></b></td>}
                {tot > -1 && tot < table.head.length - 1 && <td colSpan={table.head.length - 1 - tot} />}
              </tr>
            );
          }
          return (
            <tr key={n}>
              {table.head.map((h, c) => (
                <td key={c} data-label={strip(h)} className={c === tot ? 'num' : c === calc ? 'calc' : c === 0 ? 'key' : undefined}>
                  {c === 0 ? <b><Val t={r[c] ?? ''} empty="Sin dato" /></b> : c === src && blankCell(r[c]) ? <span className="tec-na">Estimación propia</span> : <Val t={r[c] ?? ''} empty="Sin dato" />}
                  {c === tot && vals[n] && max > 0 && <i className="tec-bar" aria-hidden="true"><s style={{ width: `${Math.max(4, (vals[n]!.n / max) * 100)}%` }} /></i>}
                </td>
              ))}
            </tr>
          );
        })}
        {items.length === 0 && <tr><td colSpan={table.head.length}>Sin partidas</td></tr>}
      </tbody>
    </table>
  );
}

/** Líneas bajo la matriz de costos (retorno y financiamiento): cada una en su tarjeta con título. */
function Insights({ notes }: { notes: string[] }) {
  const parts = notes.flatMap((n) => n.replace(/^[-*]\s+/, '').split(/(?<!\*)(?=\**\s*\b(?:Esquema de )?financiamiento\b)/i)).map((x) => x.trim()).filter(Boolean);
  const kind = (x: string): [string, IconName] => (/financiamiento|leasing|deuda|fondos/i.test(x) ? ['Financiamiento recomendado', 'shield'] : /roi|payback|van\b|retorno/i.test(x) ? ['Retorno aproximado', 'chart'] : ['Nota', 'alert']);
  return (
    <div className="tec-ins">
      {parts.map((x, i) => { const [label, ic] = kind(x); return (
        <div key={i} className="tec-in"><span className="tec-in-h"><Icon name={ic} />{label}</span><p>{rich(x.replace(/^\**\s*(retorno aproximado|esquema de financiamiento( recomendado)?|financiamiento( recomendado)?)\s*[:.-]?\s*\**\s*[:.-]?\s*/i, ''))}</p></div>
      ); })}
    </div>
  );
}

function Refs({ refs }: { refs: string[] }) {
  return (
    <ol className="tec-refs">
      {refs.map((r, i) => <li key={i}>{rich(r.replace(/^\d+[.)]\s+/, ''))}</li>)}
    </ol>
  );
}

const META: Record<TecSection['kind'], { icon: IconName; label: string; hint: string }> = {
  tecnologias: { icon: 'monitor', label: 'Tecnologías', hint: 'Matriz 1 · Tecnologías digitales por estrategia vital, alineadas con la misión y la visión.' },
  justificacion: { icon: 'scale', label: 'Justificación', hint: 'Matriz 2 · Por qué cada tecnología responde a su estrategia y si va en la primera etapa.' },
  costos: { icon: 'chart', label: 'Costos', hint: 'Matriz 3 · Estimación aproximada de inversión, con el cálculo a la vista. No es una cotización.' },
  referencias: { icon: 'book', label: 'Referencias', hint: 'Fuentes citadas, en formato APA 7.' },
  otro: { icon: 'file-text', label: 'Detalle', hint: '' },
};

function Panel({ s }: { s: TecSection }) {
  return (
    <>
      {s.table && (s.kind === 'costos' ? <Costs table={s.table} /> : <Matrix table={s.table} />)}
      {s.notes.length > 0 && (s.kind === 'costos' ? <Insights notes={s.notes} /> : <div className="tec-note" role="note"><Icon name="alert" /><div>{s.notes.map((x, i) => <p key={i}>{rich(x.replace(/^[-*]\s+/, ''))}</p>)}</div></div>)}
      {s.refs.length > 0 && <Refs refs={s.refs} />}
    </>
  );
}

const count = (s: TecSection) => (s.table ? s.table.rows.filter((r) => !isTotal(r)).length : s.refs.length || s.notes.length);

/** Tres matrices (tecnologías, justificación, costos) y sus referencias APA 7, una por pestaña para evitar el desplazamiento. */
export function TecnologiaView({ md }: { md: string }) {
  const secs = useMemo(() => parseTecnologia(md), [md]);
  const [cur, setCur] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const stats = useMemo(() => {
    if (!secs) return null;
    const tec = secs.find((s) => s.kind === 'tecnologias')?.table;
    const jus = secs.find((s) => s.kind === 'justificacion')?.table;
    const cos = secs.find((s) => s.kind === 'costos')?.table;
    const tc = tec?.head.findIndex((h) => /tecnolog/.test(norm(h)) && !/estrategia/.test(norm(h))) ?? -1;
    const techs = tec && tc > -1 ? tec.rows.reduce((a, r) => a + cellLines(r[tc]).filter((l) => !blankCell(l)).length, 0) : 0;
    const fc = jus?.head.findIndex((h, i) => i > 0 && /etapa/.test(norm(h))) ?? -1;
    const first = jus && fc > -1 ? jus.rows.filter((r) => yesNo(r[fc])).length : null;
    const oc = cos?.head.findIndex((h) => /total/.test(norm(h))) ?? -1;
    let cost: string | null = null;
    if (cos && oc > -1) {
      const g = cos.rows.find(isGrand), gv = g ? money(g[oc]) : null;
      const vs = cos.rows.filter((r) => !isTotal(r)).map((r) => money(r[oc])).filter((v): v is { n: number; cur: string } => !!v);
      cost = gv ? fmt(gv.n, gv.cur) : vs.length ? fmt(vs.reduce((a, v) => a + v.n, 0), vs[0].cur) : null;
    }
    return { vitals: tec?.rows.length ?? jus?.rows.length ?? 0, techs, first, cost };
  }, [secs]);
  if (!secs || !stats) return <div className="md"><ReportBody md={md} /></div>;
  const at = Math.min(cur, secs.length - 1);
  const s = secs[at];
  const m = META[s.kind];
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const i = e.key === 'Home' ? 0 : secs.length - 1; setCur(i); tabs.current[i]?.focus(); }
    else if (d) { e.preventDefault(); const i = (at + d + secs.length) % secs.length; setCur(i); tabs.current[i]?.focus(); }
  };
  return (
    <div className="tec">
      <header className="tec-head">
        <div className="tec-title"><span className="tec-ico"><Icon name="monitor" /></span><div><h2>Tecnología digital</h2><p>Qué adoptar, por qué y cuánto costaría.</p></div></div>
        <div className="tec-stats">
          {stats.vitals > 0 && <div><b>{stats.vitals}</b><span>estrategias vitales</span></div>}
          {stats.techs > 0 && <div><b>{stats.techs}</b><span>tecnologías</span></div>}
          {stats.first != null && <div><b>{stats.first}</b><span>en primera etapa</span></div>}
          {stats.cost && <div><b>{stats.cost}</b><span>inversión estimada</span></div>}
        </div>
      </header>
      <div className="tec-tabs" role="tablist" aria-label="Secciones de tecnología digital" onKeyDown={key}>
        {secs.map((x, i) => (
          <button key={i} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`tec-tab-${i}`} aria-selected={i === at} aria-controls="tec-panel" tabIndex={i === at ? 0 : -1} onClick={() => setCur(i)}>
            <Icon name={META[x.kind].icon} />{META[x.kind].label}{count(x) > 0 && <em>{count(x)}</em>}
          </button>
        ))}
      </div>
      <section key={at} id="tec-panel" className="tec-panel" role="tabpanel" aria-labelledby={`tec-tab-${at}`}>
        {(m.hint || s.title) && <p className="tec-hint">{m.hint || strip(s.title)}</p>}
        <Panel s={s} />
      </section>
      {secs.length > 1 && (
        <footer className="tec-step">
          <button type="button" disabled={at === 0} onClick={() => setCur(at - 1)}>← {at > 0 ? META[secs[at - 1].kind].label : ''}</button>
          <span>{at + 1} de {secs.length}</span>
          <button type="button" disabled={at === secs.length - 1} onClick={() => setCur(at + 1)}>{at < secs.length - 1 ? META[secs[at + 1].kind].label : ''} →</button>
        </footer>
      )}
    </div>
  );
}
