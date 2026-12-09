import { TAB_ICON } from './AnnexCard';
import { useMemo, useState, type ReactNode } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { blankCell, cellLines, mergesIdentity, parseTecnologia, type TecSection, type TecTable } from '../lib/tecnologia';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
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
  /^\[Supuesto/i.test(x) ? <span key={i} className="tp-warn">(por verificar)</span> : /^Dato no disponible$/i.test(x) ? <span key={i} className="tp-faint">Dato no disponible</span> : <span key={i}>{x}</span>);
const colorOf = (code: string) => (code ? catVar(codeCat(code)) : 'var(--muted)');

/* ============================================================ clasificación de tecnologías */
type Cat = 'gob' | 'sis' | 'dat' | 'red';
const CATS: Record<Cat, { name: string; short: string; color: string; icon: string; desc: string }> = {
  gob: { name: 'Gobierno y gestión digital', short: 'Gobierno digital', color: 'var(--c-violet)', icon: 'M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18', desc: 'Políticas, arquitectura, gobernanza de TI y transformación digital.' },
  sis: { name: 'Sistemas de información, ingeniería de software y procesos empresariales', short: 'Sistemas y software', color: 'var(--c-blue)', icon: 'M12 3l9 5-9 5-9-5 9-5ZM3 13l9 5 9-5', desc: 'Aplicaciones, plataformas, desarrollo de software y automatización de procesos.' },
  dat: { name: 'Big data, IA, ciencia de datos y bases de datos', short: 'Datos e IA', color: 'var(--c-green)', icon: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3ZM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6', desc: 'Analítica, inteligencia artificial, ciencia de datos y gestión de datos.' },
  red: { name: 'Telecomunicaciones, redes y seguridad de la información', short: 'Redes y seguridad', color: 'var(--c-amber)', icon: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9.5 12.5l1.8 1.8 3.2-3.6', desc: 'Conectividad, infraestructura, nube y ciberseguridad.' },
};
const CAT_ORDER: Cat[] = ['gob', 'sis', 'dat', 'red'];
/** Regla por palabras clave sobre el nombre (sin tildes, en minúsculas); el orden decide los empates. Lo que no calza se trata como sistema de información. */
const RULES: [Cat, RegExp][] = [
  ['gob', /gobierno|gobernanz|gobernabil|transformacion digital|estrategia digital|arquitectura empresarial|\bpmo\b|cobit|itil|iso ?(38500|27014)|comite|politica|normativ|cumplimiento|interoperab|datos abiertos|oficina de|gestion del cambio|modelo de madurez|marco de/],
  ['red', /\bred(es)?\b|wifi|wi-fi|fibra|conectividad|telecom|\b5g\b|internet|\bvpn\b|ciberseg|seguridad|firewall|\bsoc\b|siem|antivirus|respaldo|backup|\bnube\b|cloud|hosting|servidor|centro de datos|data ?center|virtualiz|infraestructura|\biot\b|sensor|encriptaci|cifrado|autenticaci|identidad digital|firma digital|continuidad/],
  ['dat', /big data|\bia\b|inteligencia artificial|machine learning|aprendizaje (automatico|profundo)|ciencia de datos|analitica|analytics|\bbi\b|business intelligence|power ?bi|tableau|dashboard|tablero|data ?(warehouse|lake|mart)|almacen de datos|base de datos|bases de datos|\bsql\b|nosql|chatbot|asistente virtual|nlp|procesamiento de lenguaje|predictiv|mineria de datos|\betl\b|\bdatos\b|\bdata\b|ocr|vision artificial|recomendaci/],
  ['sis', /./],
];
const catOf = (t = ''): Cat => { const n = norm(t.replace(/\(adicional[^)]*\)/i, '')); return (RULES.find(([, re]) => re.test(n)) ?? RULES[RULES.length - 1])[0]; };
const Glyph = ({ cat, size = 16 }: { cat: Cat; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ width: size, height: size }}><path d={CATS[cat].icon} /></svg>;
const CatBadge = ({ cat }: { cat: Cat }) => <span className="tp-badge" style={{ ['--q' as string]: CATS[cat].color }} title={CATS[cat].name}><Glyph cat={cat} size={15} /></span>;
const sum = (v: { n: number; cur: string } | null) => (v ? fmt(v.n, v.cur) : '');
/** «**CAPEX:** … **OPEX:** …» → [[CAPEX, …], [OPEX, …]]; si no hay etiquetas, un solo bloque. */
const costParts = (t: string): [string, string][] => { const p = t.split(/\*\*([^*:]{2,40}):\*\*/); if (p.length < 3) return [['', t.replace(/\*\*/g, '')]]; const o: [string, string][] = []; if (p[0].trim()) o.push(['', p[0].trim()]); for (let i = 1; i < p.length; i += 2) o.push([p[i].trim(), (p[i + 1] ?? '').trim()]); return o; };



const baseName = (t: string) => t.replace(/\s*\(adicional[^)]*\)/i, '');
const keyOf = (t: string) => norm(baseName(t));
const catsOfEntry = (e: Entry) => { const m: Record<Cat, string[]> = { gob: [], sis: [], dat: [], red: [] }; e.techs.forEach((t) => m[catOf(t)].push(baseName(t))); return m; };

/** Inversión por categoría, a partir de las partidas con importe. */
function catSpend(m: Model) {
  const by: Record<Cat, number> = { gob: 0, sis: 0, dat: 0, red: 0 };
  let cur = '';
  m.list.forEach((e) => e.costRows.forEach((r) => { if (r.total) { by[catOf(r.tech || r.concept)] += r.total.n; cur = cur || r.total.cur; } }));
  return { by, cur, total: CAT_ORDER.reduce((a, c) => a + by[c], 0) };
}

const ICO = TAB_ICON.tec;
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

/** Hoja de ruta digital: por estrategia vital qué tecnología adoptar, de qué categoría es, por qué y cuánto costaría. */
export function TecnologiaView({ md }: { md: string }) {
  const secs = useMemo(() => parseTecnologia(md), [md]);
  const model = useMemo(() => (secs ? buildModel(secs) : null), [secs]);
  if (!secs || !model || !model.list.length) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;
  return <Inner secs={secs} m={model} />;
}

function Inner({ secs, m }: { secs: TecSection[]; m: Model }) {
  const [tab, setTab] = useState<'est' | 'por'>('est');
  const [cat, setCat] = useState<'' | Cat>('');
  const [tech, setTech] = useState('');
  const [dlg, setDlg] = useState('');
  const [sel, setSel] = useState('');
  const [sec, setSec] = useState(0);
  const spend = useMemo(() => catSpend(m), [m]);
  const nTech = m.techs.length;
  const hasInv = m.list.some((e) => e.sum || e.costRows.length || e.costText);
  const first = m.list.filter((e) => e.stage === true).length, hasStage = m.list.some((e) => e.stage != null);
  const tName = m.techs.find((t) => t.k === tech)?.name;
  const counts = CAT_ORDER.map((c) => ({ c, n: m.techs.filter((t) => catOf(t.name) === c).length }));
  const rows = m.list.filter((e) => (!tech || e.techs.some((t) => keyOf(t) === tech)) && (!cat || e.techs.some((t) => catOf(t) === cat)));
  const e = m.list.find((x) => x.key === sel);
  const tabs = secs.filter((x) => x.table);
  const st = tabs[Math.min(sec, tabs.length - 1)];
  const grandTxt = m.grand ? sum(m.grand) : '';
  const byCat = useMemo(() => {
    const o: Record<Cat, { k: string; name: string }[]> = { gob: [], sis: [], dat: [], red: [] };
    m.techs.forEach((t) => o[catOf(t.name)].push(t));
    return o;
  }, [m]);
  const pickTech = (k: string) => { setTech(k); setCat(''); setTab('est'); };

  return (
    <section className="tw-iso rs-glass rs pt tp" aria-label="Tecnología digital">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Tecnología digital</h2><p>{m.list.length} {m.list.length === 1 ? 'estrategia vital' : 'estrategias vitales'}{nTech ? ` · ${nTech} ${nTech === 1 ? 'tecnología' : 'tecnologías'}` : ''}{hasStage ? ` · ${first} en primera etapa` : ''}{grandTxt ? ` · ${grandTxt} estimados` : ''}</p></div>
        <div className="pt-actions">
          {hasInv && <button type="button" className="rs-btn cp-sim" onClick={() => setDlg('inv')}>Inversión</button>}
          <button type="button" className="rs-btn" onClick={() => setDlg('tab')}>Tablas</button>
          {m.refs.length > 0 && <button type="button" className="rs-btn" onClick={() => setDlg('ref')}>Fuentes</button>}
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side tp-side" aria-label="Categorías tecnológicas">
          <span className="rs-lbl">Categorías tecnológicas</span>
          <ul>
            {counts.map(({ c, n }) => { const on = cat === c; return (
              <li key={c}>
                <button type="button" aria-pressed={on} onClick={() => { setCat(on ? '' : c); setTech(''); setTab('est'); }} style={{ ['--q' as string]: CATS[c].color }} className={n ? '' : 'none'}>
                  <CatBadge cat={c} />
                  <span><b>{CATS[c].short}</b><small>{n ? (spend.by[c] > 0 ? fmt(spend.by[c], spend.cur) : `${n} ${n === 1 ? 'tecnología' : 'tecnologías'}`) : 'Sin cobertura'}</small></span>
                  <em>{n}</em>
                </button>
              </li>); })}
          </ul>
          {counts.some((x) => !x.n) && nTech > 0 && <p className="tp-gap">Ninguna estrategia usa {counts.filter((x) => !x.n).map((x) => CATS[x.c].short.toLowerCase()).join(' ni ')}. Conviene revisar si el plan lo necesita.</p>}
        </aside>

        <div className="pt-detail">
          <div className="pt-tabs" role="tablist" aria-label="Vistas">
            <button type="button" role="tab" aria-selected={tab === 'est'} className={tab === 'est' ? 'on' : ''} onClick={() => setTab('est')}>Estrategias <em>{rows.length}</em></button>
            {nTech > 0 && <button type="button" role="tab" aria-selected={tab === 'por'} className={tab === 'por' ? 'on' : ''} onClick={() => setTab('por')}>Portafolio <em>{nTech}</em></button>}
          </div>

          {tab === 'est' && (
            <div className="rs-card tp-rows" key="est">
              {(cat || tech) && (
                <div className="tp-filters">
                  {cat && <button type="button" onClick={() => setCat('')}>{CATS[cat].short} ×</button>}
                  {tech && <button type="button" onClick={() => setTech('')}>{tName} ×</button>}
                </div>
              )}
              <ul>
                {rows.map((x) => { const mix = catsOfEntry(x); return (
                  <li key={x.key}>
                    <button type="button" onClick={() => { setSel(x.key); setDlg('est'); }} style={{ ['--q' as string]: colorOf(x.code) }}>
                      <code>{x.code || '·'}</code>
                      <span title={x.name}>{x.name || x.code}</span>
                      <i>{CAT_ORDER.filter((k) => mix[k].length).map((k) => <CatBadge key={k} cat={k} />)}</i>
                      {x.stage != null && <u className={x.stage ? 'ok' : ''}>{x.stage ? '1.ª etapa' : 'Posterior'}</u>}
                      <b>{x.sum ? sum(x.sum) : ''}</b>
                    </button>
                  </li>); })}
                {!rows.length && <li className="tp-empty">Ninguna estrategia cumple el filtro.</li>}
              </ul>
            </div>
          )}

          {tab === 'por' && (
            <div className="tp-port" key="por">
              {CAT_ORDER.map((c) => (
                <div className="rs-card" key={c} style={{ ['--q' as string]: CATS[c].color }}>
                  <div className="tp-port-h"><CatBadge cat={c} /><b>{CATS[c].short}</b><em>{byCat[c].length}</em></div>
                  <div className="tp-chips">
                    {byCat[c].slice(0, 6).map((t) => <button key={t.k} type="button" title={t.name} onClick={() => pickTech(t.k)}>{t.name}</button>)}
                    {byCat[c].length > 6 && <button type="button" className="more" onClick={() => { setCat(c); setTech(''); setTab('est'); }}>+{byCat[c].length - 6}</button>}
                    {!byCat[c].length && <small>Sin tecnologías</small>}
                  </div>
                </div>))}
            </div>
          )}
        </div>
      </div>

      {dlg === 'est' && e && (() => { const mix = catsOfEntry(e), c = colorOf(e.code); return (
        <Dlg title={`${e.code ? e.code + ' · ' : ''}${e.name || 'Estrategia vital'}`} width="46rem" onClose={() => setDlg('')}>
          <div className="tp-d" style={{ ['--q' as string]: c }}>
            {e.stage != null && <p className="tp-stage"><u className={e.stage ? 'ok' : ''}>{e.stage ? 'Primera etapa' : 'Etapa posterior'}</u>{e.pareto && <span>Pareto {e.pareto}</span>}</p>}
            <span className="rs-lbl">Tecnologías</span>
            <div className="tp-dchips">{CAT_ORDER.filter((k) => mix[k].length).map((k) => mix[k].map((t) => <button key={t} type="button" style={{ ['--q' as string]: CATS[k].color }} onClick={() => { setDlg(''); pickTech(keyOf(t)); }} title="Ver las estrategias con esta tecnología"><Glyph cat={k} size={13} />{lite(t)}</button>))}{!e.techs.length && <small>Sin tecnologías registradas.</small>}</div>
            {e.just && <><span className="rs-lbl">Por qué desplegarla</span><p>{lite(e.just)}</p></>}
            {e.stage != null && e.stageWhy && <><span className="rs-lbl">Etapa</span><p>{lite(e.stageWhy)}</p></>}
            {(e.sum || e.costText || e.costRows.length > 0) && <><span className="rs-lbl">Inversión estimada{e.sum ? ` · ${sum(e.sum)}` : ''}</span>
              {e.costRows.length > 0 ? <ul className="tp-cost">{e.costRows.map((r, i) => <li key={i}><div><b>{r.tech || 'Partida'}{r.concept ? <em> · {r.concept}</em> : null}</b>{r.calc && <small>{r.calc}</small>}</div><span>{r.total ? sum(r.total) : r.cost}</span></li>)}</ul>
                : e.costText ? <dl className="tp-cp">{costParts(e.costText).map(([l, v], i) => <div key={i}>{l && <dt>{l}: </dt>}<dd>{lite(v)}</dd></div>)}</dl> : null}</>}
          </div>
        </Dlg>); })()}

      {dlg === 'inv' && (() => { const rowsI = m.list.filter((x) => x.sum), tot = rowsI.reduce((a, x) => a + (x.sum?.n ?? 0), 0); return (
        <Dlg title="Inversión estimada" width="46rem" onClose={() => setDlg('')}>
          {m.grand && <div className="tp-grand"><span className="rs-lbl">Inversión total estimada</span><b>{grandTxt}</b></div>}
          {tot > 0 && <>
            <span className="rs-lbl">Por estrategia</span>
            <ul className="tp-split">{rowsI.map((x) => <li key={x.key} style={{ ['--q' as string]: colorOf(x.code) }}><code>{x.code}</code><span title={x.name}>{x.name}</span><i><s style={{ width: `${Math.max(3, ((x.sum?.n ?? 0) / tot) * 100)}%` }} /></i><b>{sum(x.sum)}</b></li>)}</ul></>}
          {spend.total > 0 && <>
            <span className="rs-lbl">Por categoría</span>
            <ul className="tp-split">{CAT_ORDER.filter((c) => spend.by[c] > 0).map((c) => <li key={c} style={{ ['--q' as string]: CATS[c].color }}><CatBadge cat={c} /><span>{CATS[c].short}</span><i><s style={{ width: `${Math.max(3, (spend.by[c] / spend.total) * 100)}%` }} /></i><b>{fmt(spend.by[c], spend.cur)}</b></li>)}</ul></>}
          {m.notes.map((n, i) => <p key={i} className="fo-note">{lite(n.replace(/^[-*]\s+/, ''))}</p>)}
          <p className="fo-note">Estimación aproximada, no es una cotización. El cálculo de cada partida está en el detalle de la estrategia.</p>
        </Dlg>); })()}

      {dlg === 'tab' && st && (
        <Dlg title="Matrices de tecnología digital" width="72rem" onClose={() => setDlg('')}>
          <div className="tec space-y-3">
            {tabs.length > 1 && <div className="tp-secs">{tabs.map((x, i) => <button key={i} type="button" aria-pressed={x === st} onClick={() => setSec(i)}>{x.kind === 'costos' ? 'Costos' : x.kind === 'justificacion' ? 'Justificación' : x.kind === 'tecnologias' ? 'Tecnologías' : x.title || `Tabla ${i + 1}`}</button>)}</div>}
            {st.table && (st.kind === 'costos' ? <Costs table={st.table} /> : <Matrix table={st.table} />)}
          </div>
        </Dlg>
      )}
      {dlg === 'ref' && <Dlg title="Fuentes de tecnología digital" width="48rem" onClose={() => setDlg('')}><div className="tec"><Refs refs={m.refs} /></div></Dlg>}
    </section>
  );
}
