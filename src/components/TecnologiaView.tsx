import { useMemo, useState, type ReactNode } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { blankCell, cellLines, mergesIdentity, parseTecnologia, type TecSection, type TecTable } from '../lib/tecnologia';
import { Icon } from './Icon';
import { ReportBody } from './ReportBody';

const strip = (s = '') => s.replace(/\*\*/g, '').trim();
const norm = (s = '') => strip(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const yesNo = (c = '') => (/^\W*\**\s*s[ií](?![a-záéíóúñ])/i.test(c) ? true : /^\W*\**\s*no(?![a-záéíóúñ])/i.test(c) ? false : null);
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
              const body = flag != null ? v.replace(/^\W*\**\s*(s[ií]|no)(?![a-záéíóúñ])\**[\s.,:;—–-]*/i, '') : v;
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

function Refs({ refs }: { refs: string[] }) {
  return (
    <ol className="tec-refs">
      {refs.map((r, i) => <li key={i}>{rich(r.replace(/^\d+[.)]\s+/, ''))}</li>)}
    </ol>
  );
}


/* ============================================================ modelo por estrategia */
interface CostRow { tech: string; concept: string; cost: string; calc: string; total: { n: number; cur: string } | null }
interface Entry {
  key: string; code: string; name: string; techs: string[]; pareto: string; just: string; stage: boolean | null; stageWhy: string;
  costRows: CostRow[]; sum: { n: number; cur: string } | null; costText: string;
}
const codeOf = (s = '') => { const m = strip(s).match(/\b([FDOA]{1,2}\s?-?\d)\b/i); return m ? m[1].toUpperCase().replace(/[\s-]/g, '') : ''; };
const nameOf = (s = '') => strip(s).replace(/<br\s*\/?>/gi, ' ').replace(/^\W*[FDOA]{1,2}\s?-?\d\W*/i, '').trim();
const colOf = (t: TecTable | undefined, re: RegExp, not?: RegExp) => (t ? t.head.findIndex((h) => re.test(norm(h)) && !(not && not.test(norm(h)))) : -1);
const plainTxt = (s = '') => strip(s).replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim();

function buildModel(secs: TecSection[]) {
  const tecT = secs.find((s) => s.kind === 'tecnologias')?.table, jusT = secs.find((s) => s.kind === 'justificacion')?.table, cosT = secs.find((s) => s.kind === 'costos')?.table;
  const base = tecT ?? jusT;
  if (!base) return null;
  const list: Entry[] = [];
  const get = (code: string, name = '') => {
    let e = code ? list.find((x) => x.code === code) : undefined;
    if (!e) { e = { key: code || `E${list.length + 1}`, code, name, techs: [], pareto: '', just: '', stage: null, stageWhy: '', costRows: [], sum: null, costText: '' }; list.push(e); }
    if (name && !e.name) e.name = name;
    return e;
  };
  const stageOf = (e: Entry, v = '') => { const f = yesNo(v); if (f != null) { e.stage = f; e.stageWhy = plainTxt(v.replace(/^\W*\**\s*(s[ií]|no)(?![a-záéíóúñ])\**[\s.,:;—–-]*/i, '')); } };
  if (tecT) {
    const cS = Math.max(0, colOf(tecT, /estrategia/)), cT = colOf(tecT, /tecnolog|s\/td/, /estrategia/), cJ = colOf(tecT, /justific/), cE = colOf(tecT, /etapa/), cC = colOf(tecT, /presupuesto|costo|ingenieria/);
    for (const r of tecT.rows) {
      if (blankCell(r[cS]) || isTotal(r)) continue;
      const e = get(codeOf(r[cS]), nameOf(r[cS]));
      if (cT > -1) e.techs = cellLines(r[cT]).filter((l) => !blankCell(l)).map(strip);
      if (cJ > -1) e.just = plainTxt(r[cJ]);
      if (cE > -1) stageOf(e, r[cE]);
      if (cC > -1 && !blankCell(r[cC])) e.costText = (r[cC] ?? '').replace(/<br\s*\/?>/gi, ' ');
    }
  }
  if (jusT && jusT !== tecT) {
    const cS = Math.max(0, colOf(jusT, /estrategia/)), cJ = colOf(jusT, /justific/), cE = colOf(jusT, /etapa/), cP = colOf(jusT, /pareto/);
    for (const r of jusT.rows) {
      if (blankCell(r[cS]) || isTotal(r)) continue;
      const e = get(codeOf(r[cS]), nameOf(r[cS]));
      if (cJ > -1) e.just = plainTxt(r[cJ]);
      if (cP > -1) e.pareto = plainTxt(r[cP]);
      if (cE > -1) stageOf(e, r[cE]);
    }
  }
  let grand: { n: number; cur: string } | null = null;
  if (cosT) {
    const cS = Math.max(0, colOf(cosT, /estrategia/)), cTe = colOf(cosT, /tecnolog/, /estrategia/), cCo = colOf(cosT, /concepto|tipo/), cCost = colOf(cosT, /costo|monto/, /total/), cCa = colOf(cosT, /calculo|formula/), cTo = colOf(cosT, /total/);
    let last = '';
    for (const r of cosT.rows) {
      if (isTotal(r)) {
        const v = cTo > -1 ? money(r[cTo]) : null;
        if (isGrand(r)) grand = v; else { const c = codeOf(r.slice(0, 3).join(' ')); const e = list.find((x) => x.code === c); if (e && v) e.sum = v; }
        continue;
      }
      const c = codeOf(r[cS]) || last; last = c;
      const e = get(c, nameOf(r[cS]));
      e.costRows.push({ tech: cTe > -1 ? plainTxt(r[cTe]) : '', concept: cCo > -1 ? plainTxt(r[cCo]) : '', cost: cCost > -1 ? plainTxt(r[cCost]) : '', calc: cCa > -1 ? plainTxt(r[cCa]) : '', total: cTo > -1 ? money(r[cTo]) : null });
    }
    for (const e of list) if (!e.sum) { const v = e.costRows.map((x) => x.total).filter((x): x is { n: number; cur: string } => !!x); if (v.length) e.sum = { n: v.reduce((a, x) => a + x.n, 0), cur: v[0].cur }; }
    if (!grand) { const v = list.map((e) => e.sum).filter((x): x is { n: number; cur: string } => !!x); if (v.length) grand = { n: v.reduce((a, x) => a + x.n, 0), cur: v[0].cur }; }
  }
  const notes = secs.filter((s) => s.kind === 'costos').flatMap((s) => s.notes);
  const refs = secs.flatMap((s) => s.refs);
  const techs = new Map<string, { name: string; codes: string[] }>();
  for (const e of list) for (const t of e.techs) { const k = norm(t.replace(/\(adicional[^)]*\)/i, '')); const x = techs.get(k) ?? { name: t.replace(/\s*\(adicional[^)]*\)/i, ''), codes: [] }; x.codes.push(e.key); techs.set(k, x); }
  return { list, grand, notes, refs, techs: [...techs.entries()].map(([k, v]) => ({ k, ...v })) };
}
type Model = NonNullable<ReturnType<typeof buildModel>>;

/** Texto corrido: sin negritas y con los avisos de verificación discretos. */
const lite = (t: string): ReactNode[] => t.replace(/\*\*/g, '').split(/(\[Supuesto[^\]]*\]|Dato no disponible)/i).filter(Boolean).map((x, i) =>
  /^\[Supuesto/i.test(x) ? <span key={i} className="text-xs text-[var(--warn)]">(por verificar)</span> : /^Dato no disponible$/i.test(x) ? <span key={i} className="text-[var(--faint)]">Dato no disponible</span> : <span key={i}>{x}</span>);
const Code = ({ c }: { c: string }) => <span className="w-11 flex-none font-mono text-xs font-semibold" style={{ color: c ? catVar(codeCat(c)) : 'var(--muted)' }}>{c || '·'}</span>;
const Stage = ({ f }: { f: boolean | null }) => f == null ? null : <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]"><i className="size-1.5 rounded-full" style={{ background: f ? 'var(--ok)' : 'var(--faint)' }} />{f ? 'Primera etapa' : 'Etapa posterior'}</span>;
const sum = (v: { n: number; cur: string } | null) => (v ? fmt(v.n, v.cur) : '');
/** «**CAPEX:** … **OPEX:** …» → [[CAPEX, …], [OPEX, …]]; si no hay etiquetas, un solo bloque. */
const costParts = (t: string): [string, string][] => { const p = t.split(/\*\*([^*:]{2,40}):\*\*/); if (p.length < 3) return [['', t.replace(/\*\*/g, '')]]; const o: [string, string][] = []; if (p[0].trim()) o.push(['', p[0].trim()]); for (let i = 1; i < p.length; i += 2) o.push([p[i].trim(), (p[i + 1] ?? '').trim()]); return o; };

/* ------------------------------------------------------------ vista: por estrategia */
function Strategies({ m, tech, setTech, open, setOpen }: { m: Model; tech: string; setTech: (t: string) => void; open: string; setOpen: (k: string) => void }) {
  const [stage, setStage] = useState<'' | 'si' | 'no'>('');
  const hasStage = m.list.some((e) => e.stage != null);
  const tName = m.techs.find((t) => t.k === tech)?.name;
  const rows = m.list.filter((e) => (!tech || e.techs.some((t) => norm(t.replace(/\(adicional[^)]*\)/i, '')) === tech)) && (!stage || (stage === 'si' ? e.stage === true : e.stage === false)));
  const chip = (on: boolean) => `cursor-pointer rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${on ? 'bg-[var(--panel-3)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;
  return (
    <div className="space-y-4">
      {(hasStage || tech) && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtros">
          {hasStage && ([['', 'Todas'], ['si', 'Primera etapa'], ['no', 'Etapa posterior']] as const).map(([k, l]) => <button key={k} onClick={() => setStage(k)} aria-pressed={stage === k} className={chip(stage === k)}>{l}</button>)}
          {tech && <button onClick={() => setTech('')} className="ml-2 cursor-pointer rounded-md border border-[var(--line)] px-2.5 py-1.5 text-[13px] hover:bg-[var(--panel-2)]">{tName} ×</button>}
        </div>
      )}
      {rows.length === 0 ? <p className="m-0 rounded-xl border border-dashed border-[var(--line)] p-8 text-center text-sm text-[var(--muted)]">Ninguna estrategia cumple los filtros.</p> : (
        <ul className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
          {rows.map((e) => { const on = open === e.key; return (
            <li key={e.key}>
              <button onClick={() => setOpen(on ? '' : e.key)} aria-expanded={on} className="flex w-full cursor-pointer items-start gap-3 px-1 py-4 text-left transition-colors hover:bg-[var(--panel-2)]">
                <Code c={e.code} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-snug">{e.name || e.code}</span>
                  <span className="mt-1 block text-xs text-[var(--muted)]">{e.techs.length ? `${e.techs.length} ${e.techs.length === 1 ? 'tecnología' : 'tecnologías'}` : 'Sin tecnologías'}{e.sum ? ` · ${sum(e.sum)}` : ''}</span>
                </span>
                <span className="hidden flex-none pt-0.5 sm:block"><Stage f={e.stage} /></span>
                <span className="flex-none pt-1 text-[var(--faint)] transition-transform" style={{ transform: on ? 'rotate(180deg)' : undefined }}><Icon name="arrow-down" /></span>
              </button>
              {on && (
                <div className="space-y-5 pb-6 pl-[3.75rem] pr-2">
                  <div className="sm:hidden"><Stage f={e.stage} /></div>
                  {e.techs.length > 0 && (
                    <div>
                      <span className="block text-xs text-[var(--muted)]">Tecnologías</span>
                      <div className="mt-2 flex flex-wrap gap-1.5">{e.techs.map((t) => { const k = norm(t.replace(/\(adicional[^)]*\)/i, '')); return <button key={t} onClick={() => setTech(k)} title="Ver todas las estrategias con esta tecnología" className="cursor-pointer rounded-full border border-[var(--line)] px-3 py-1 text-[13px] transition-colors hover:bg-[var(--panel-2)]">{lite(t)}</button>; })}</div>
                    </div>
                  )}
                  {e.just && <div><span className="block text-xs text-[var(--muted)]">Por qué desplegarla{e.pareto ? ` · Pareto ${e.pareto}` : ''}</span><p className="m-0 mt-1 max-w-[70ch] text-sm leading-relaxed">{lite(e.just)}</p></div>}
                  {e.stage != null && e.stageWhy && <div><span className="block text-xs text-[var(--muted)]">Etapa</span><p className="m-0 mt-1 max-w-[70ch] text-sm leading-relaxed">{lite(e.stageWhy)}</p></div>}
                  {(e.sum || e.costText) && (
                    <div>
                      <span className="block text-xs text-[var(--muted)]">Inversión estimada{e.sum ? ` · ${sum(e.sum)}` : ''}</span>
                      {e.costText ? <dl className="m-0 mt-1 space-y-1 text-sm leading-relaxed">{costParts(e.costText).map(([l, v], i) => <div key={i}>{l && <dt className="inline text-[var(--muted)]">{l}: </dt>}<dd className="m-0 inline">{lite(v)}</dd></div>)}</dl> : <p className="m-0 mt-1 text-sm text-[var(--muted)]">Detalle en la vista Inversión.</p>}
                    </div>
                  )}
                </div>
              )}
            </li>); })}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ vista: inversión */
function Investment({ m, open, setOpen }: { m: Model; open: string; setOpen: (k: string) => void }) {
  const rows = m.list.filter((e) => e.sum || e.costRows.length || e.costText);
  const max = Math.max(1, ...rows.map((e) => e.sum?.n ?? 0));
  if (!rows.length) return <p className="m-0 rounded-xl border border-dashed border-[var(--line)] p-8 text-center text-sm text-[var(--muted)]">El informe no trae importes de inversión.</p>;
  return (
    <div className="space-y-6">
      {m.grand && <div><span className="block text-xs text-[var(--muted)]">Inversión total estimada</span><span className="font-[family-name:var(--display)] text-4xl tracking-tight">{sum(m.grand)}</span></div>}
      <ul className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
        {rows.map((e) => { const on = open === e.key; const color = e.code ? catVar(codeCat(e.code)) : 'var(--muted)'; return (
          <li key={e.key}>
            <button onClick={() => setOpen(on ? '' : e.key)} aria-expanded={on} className="grid w-full cursor-pointer grid-cols-[2.75rem_1fr_auto] items-center gap-x-3 gap-y-1.5 px-1 py-3.5 text-left transition-colors hover:bg-[var(--panel-2)]">
              <Code c={e.code} />
              <span className="min-w-0 truncate text-[15px]">{e.name || e.code}</span>
              <span className="text-right font-mono text-sm">{e.sum ? sum(e.sum) : '—'}</span>
              {e.sum && <span className="col-start-2 col-end-4 block h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><span className="block h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(3, (e.sum.n / max) * 100)}%`, background: color }} /></span>}
            </button>
            {on && (
              <div className="pb-5 pl-[3.75rem] pr-2">
                {e.costRows.length > 0 ? (
                  <ul className="m-0 list-none divide-y divide-[var(--line)] p-0">
                    {e.costRows.map((c, i) => (
                      <li key={i} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[1fr_auto]">
                        <div className="min-w-0"><p className="m-0 text-sm">{c.tech || 'Partida'}{c.concept ? <span className="text-[var(--muted)]"> · {c.concept}</span> : null}</p>{c.calc && <p className="m-0 mt-1 font-mono text-xs leading-relaxed text-[var(--muted)]">{c.calc}</p>}</div>
                        <span className="font-mono text-sm sm:text-right">{c.total ? sum(c.total) : c.cost}</span>
                      </li>))}
                  </ul>
                ) : e.costText ? <dl className="m-0 space-y-1 text-sm leading-relaxed">{costParts(e.costText).map(([l, v], i) => <div key={i}>{l && <dt className="inline text-[var(--muted)]">{l}: </dt>}<dd className="m-0 inline">{lite(v)}</dd></div>)}</dl> : null}
              </div>
            )}
          </li>); })}
      </ul>
      {m.notes.length > 0 && <div className="space-y-2">{m.notes.map((n, i) => <p key={i} className="m-0 max-w-[75ch] text-sm leading-relaxed text-[var(--muted)]">{lite(n.replace(/^[-*]\s+/, ''))}</p>)}</div>}
      <p className="m-0 text-xs text-[var(--muted)]">Estimación aproximada, no es una cotización. Toca una estrategia para ver el cálculo de cada partida.</p>
    </div>
  );
}

/* ------------------------------------------------------------ vista: tecnologías */
function Techs({ m, pick }: { m: Model; pick: (k: string) => void }) {
  const [q, setQ] = useState('');
  const rows = m.techs.filter((t) => !q.trim() || norm(t.name).includes(norm(q))).sort((a, b) => b.codes.length - a.codes.length || a.name.localeCompare(b.name));
  return (
    <div className="space-y-4">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tecnología" aria-label="Buscar tecnología" className="block w-full max-w-xs rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]" />
      {rows.length === 0 ? <p className="m-0 text-sm text-[var(--muted)]">Sin coincidencias.</p> : (
        <ul className="m-0 list-none divide-y divide-[var(--line)] border-y border-[var(--line)] p-0">
          {rows.map((t) => (
            <li key={t.k}>
              <button onClick={() => pick(t.k)} className="flex w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-1 py-3.5 text-left transition-colors hover:bg-[var(--panel-2)]">
                <span className="min-w-0 flex-[1_1_14rem] text-[15px]">{lite(t.name)}</span>
                <span className="flex flex-wrap gap-x-3 font-mono text-xs">{[...new Set(t.codes)].map((c) => <span key={c} className="font-semibold" style={{ color: /^[FDOA]/.test(c) ? catVar(codeCat(c)) : 'var(--muted)' }}>{c}</span>)}</span>
                <span className="w-24 flex-none text-right text-xs text-[var(--muted)]">{new Set(t.codes).size} {new Set(t.codes).size === 1 ? 'estrategia' : 'estrategias'}</span>
              </button>
            </li>))}
        </ul>
      )}
      <p className="m-0 text-xs text-[var(--muted)]">Toca una tecnología para ver las estrategias que la usan.</p>
    </div>
  );
}

const VIEWS = [['est', 'Estrategias'], ['inv', 'Inversión'], ['tec', 'Tecnologías'], ['tab', 'Tablas'], ['ref', 'Fuentes']] as const;
type View = (typeof VIEWS)[number][0];

/** Hoja de ruta digital: por estrategia vital qué tecnología adoptar, por qué y cuánto costaría. */
export function TecnologiaView({ md }: { md: string }) {
  const secs = useMemo(() => parseTecnologia(md), [md]);
  const model = useMemo(() => (secs ? buildModel(secs) : null), [secs]);
  const [view, setView] = useState<View>('est');
  const [tech, setTech] = useState('');
  const [open, setOpen] = useState('');
  const [sec, setSec] = useState(0);
  if (!secs || !model || !model.list.length) return <div className="md"><ReportBody md={md} /></div>;
  const first = model.list.filter((e) => e.stage === true).length, hasStage = model.list.some((e) => e.stage != null);
  const nTech = model.techs.length;
  const views = VIEWS.filter(([k]) => (k !== 'ref' || model.refs.length > 0) && (k !== 'inv' || model.list.some((e) => e.sum || e.costRows.length || e.costText)) && (k !== 'tec' || nTech > 0));
  const cur = views.some(([k]) => k === view) ? view : 'est';
  const pickTech = (k: string) => { setTech(k); setView('est'); setOpen(''); };
  const tabs = secs.filter((s) => s.table);
  const s = tabs[Math.min(sec, tabs.length - 1)];
  return (
    <section className="tw-iso @container my-2 space-y-5 text-[var(--text)]" aria-label="Tecnología digital">
      <header>
        <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-semibold tracking-tight">Tecnología digital</h2>
        <p className="m-0 mt-1 max-w-[62ch] text-sm leading-snug text-[var(--muted)]">
          {model.list.length} {model.list.length === 1 ? 'estrategia vital' : 'estrategias vitales'}{nTech ? `, ${nTech} ${nTech === 1 ? 'tecnología' : 'tecnologías'}` : ''}{hasStage ? `, ${first} en primera etapa` : ''}{model.grand ? `. Inversión estimada: ${sum(model.grand)}` : ''}.
        </p>
      </header>
      <div className="inline-flex flex-wrap gap-0.5 rounded-lg bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas de tecnología digital">
        {views.map(([k, l]) => <button key={k} role="tab" aria-selected={cur === k} onClick={() => setView(k)} className={`cursor-pointer rounded-md px-3 py-1.5 text-[13px] transition-colors ${cur === k ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>{l}</button>)}
      </div>
      {cur === 'est' && <Strategies m={model} tech={tech} setTech={setTech} open={open} setOpen={setOpen} />}
      {cur === 'inv' && <Investment m={model} open={open} setOpen={setOpen} />}
      {cur === 'tec' && <Techs m={model} pick={pickTech} />}
      {cur === 'tab' && s && (
        <div className="tec space-y-3">
          {tabs.length > 1 && <div className="flex flex-wrap gap-1">{tabs.map((x, i) => <button key={i} onClick={() => setSec(i)} aria-pressed={x === s} className={`cursor-pointer rounded-md px-2.5 py-1.5 text-[13px] ${x === s ? 'bg-[var(--panel-3)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>{x.kind === 'costos' ? 'Costos' : x.kind === 'justificacion' ? 'Justificación' : x.kind === 'tecnologias' ? 'Tecnologías' : strip(x.title) || 'Detalle'}</button>)}</div>}
          {s.table && (s.kind === 'costos' ? <Costs table={s.table} /> : <Matrix table={s.table} />)}
        </div>
      )}
      {cur === 'ref' && <div className="tec"><Refs refs={model.refs} /></div>}
    </section>
  );
}
