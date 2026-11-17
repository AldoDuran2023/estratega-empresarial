import { useMemo, useState, type ReactNode } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { blankCell, cellLines, mergesIdentity, parseTecnologia, type TecSection, type TecTable } from '../lib/tecnologia';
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
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const colorOf = (code: string) => (code ? catVar(codeCat(code)) : 'var(--muted)');
const Code = ({ c }: { c: string }) => <b className="inline-block flex-none rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: tint(colorOf(c), 20), color: colorOf(c) }}>{c || '·'}</b>;
const Stage = ({ f }: { f: boolean | null }) => f == null ? null : <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(f ? 'var(--c-green)' : 'var(--muted)', 16), color: f ? 'var(--c-green)' : 'var(--muted)' }}><i className="size-1.5 rounded-full" style={{ background: 'currentColor' }} />{f ? 'Primera etapa' : 'Etapa posterior'}</span>;
const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
const Chev = ({ on }: { on: boolean }) => <span className="flex-none text-[var(--faint)] transition-transform" style={{ transform: on ? 'rotate(180deg)' : undefined }}><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></span>;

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
/** Insignia: icono sobre fondo tenue del color de la categoría. */
const CatBadge = ({ cat, size = 'md' }: { cat: Cat; size?: 'sm' | 'md' | 'lg' }) => { const d = size === 'lg' ? 'size-11' : size === 'md' ? 'size-8' : 'size-6'; return <span className={`grid ${d} flex-none place-items-center rounded-xl`} style={{ background: tint(CATS[cat].color, 18), color: CATS[cat].color }} title={CATS[cat].name}><Glyph cat={cat} size={size === 'lg' ? 22 : size === 'md' ? 17 : 13} /></span>; };
const sum = (v: { n: number; cur: string } | null) => (v ? fmt(v.n, v.cur) : '');
/** «**CAPEX:** … **OPEX:** …» → [[CAPEX, …], [OPEX, …]]; si no hay etiquetas, un solo bloque. */
const costParts = (t: string): [string, string][] => { const p = t.split(/\*\*([^*:]{2,40}):\*\*/); if (p.length < 3) return [['', t.replace(/\*\*/g, '')]]; const o: [string, string][] = []; if (p[0].trim()) o.push(['', p[0].trim()]); for (let i = 1; i < p.length; i += 2) o.push([p[i].trim(), (p[i + 1] ?? '').trim()]); return o; };



const baseName = (t: string) => t.replace(/\s*\(adicional[^)]*\)/i, '');
const keyOf = (t: string) => norm(baseName(t));
const catsOfEntry = (e: Entry) => { const m: Record<Cat, string[]> = { gob: [], sis: [], dat: [], red: [] }; e.techs.forEach((t) => m[catOf(t)].push(baseName(t))); return m; };

/* ------------------------------------------------------------ vista: portafolio por categoría */
function Portfolio({ m, cat, setCat, pick }: { m: Model; cat: '' | Cat; setCat: (c: '' | Cat) => void; pick: (k: string) => void }) {
  const [q, setQ] = useState('');
  const byCat = useMemo(() => {
    const o: Record<Cat, { k: string; name: string; codes: string[]; first: boolean }[]> = { gob: [], sis: [], dat: [], red: [] };
    m.techs.forEach((t) => { const codes = [...new Set(t.codes)]; o[catOf(t.name)].push({ ...t, codes, first: codes.some((c) => m.list.find((e) => e.key === c)?.stage === true) }); });
    CAT_ORDER.forEach((c) => o[c].sort((a, b) => b.codes.length - a.codes.length || a.name.localeCompare(b.name)));
    return o;
  }, [m]);
  const spend = useMemo(() => catSpend(m), [m]);
  const text = norm(q);
  const shown = CAT_ORDER.filter((c) => !cat || cat === c);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tecnología" aria-label="Buscar tecnología" className="block h-9 w-full max-w-xs rounded-full border border-[var(--line-strong)] bg-[var(--panel)] px-4 text-sm outline-none focus:border-[var(--accent)]" />
        {cat && <button onClick={() => setCat('')} className="cursor-pointer text-xs font-semibold text-[var(--accent)] underline">Ver las 4 categorías</button>}
      </div>
      <div className={`grid gap-3 ${shown.length > 1 ? '@3xl:grid-cols-2' : ''}`}>
        {shown.map((c) => {
          const meta = CATS[c], list = byCat[c].filter((t) => !text || norm(t.name).includes(text));
          return (
            <section key={c} className="flex flex-col overflow-hidden rounded-2xl border bg-[var(--panel)]" style={{ borderColor: tint(meta.color, 40) }} aria-label={meta.name}>
              <header className="flex items-start gap-3 p-4" style={{ background: tint(meta.color, 10) }}>
                <CatBadge cat={c} size="lg" />
                <div className="min-w-0 flex-1"><h3 className="m-0 font-[family-name:var(--display)] text-[14.5px] font-bold leading-snug">{meta.name}</h3><p className="m-0 mt-0.5 text-xs leading-snug text-[var(--muted)]">{meta.desc}</p></div>
                <div className="flex-none text-right"><b className="block font-[family-name:var(--display)] text-2xl font-extrabold tabular-nums leading-none" style={{ color: meta.color }}>{byCat[c].length}</b>{spend.by[c] > 0 && <span className="mt-1 block text-[11px] font-semibold text-[var(--muted)]">{fmt(spend.by[c], spend.cur)}</span>}</div>
              </header>
              {list.length ? (
                <ul className="m-0 grid list-none gap-2 p-3 sm:grid-cols-2 @3xl:grid-cols-1 @5xl:grid-cols-2">
                  {list.map((t) => (
                    <li key={t.k}>
                      <button onClick={() => pick(t.k)} className="flex h-full w-full cursor-pointer flex-col gap-2 rounded-xl border border-[var(--line)] bg-[var(--panel-2)] p-3 text-left transition-all hover:-translate-y-0.5" style={{ ['--h' as string]: meta.color }} onMouseEnter={(e) => (e.currentTarget.style.borderColor = meta.color)} onMouseLeave={(e) => (e.currentTarget.style.borderColor = '')}>
                        <span className="text-[13.5px] font-semibold leading-snug">{lite(t.name)}</span>
                        <span className="mt-auto flex flex-wrap items-center gap-1">{t.codes.map((cd) => <Code key={cd} c={/^[FDOA]/.test(cd) ? cd : ''} />)}{t.first && <span className="ml-auto rounded-full px-1.5 py-px text-[10px] font-bold uppercase" style={{ background: tint('var(--c-green)', 18), color: 'var(--c-green)' }}>1.ª etapa</span>}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="m-3 rounded-xl border border-dashed p-4 text-center" style={{ borderColor: tint(meta.color, 45) }}>
                  <p className="m-0 text-sm font-semibold" style={{ color: meta.color }}>{byCat[c].length ? 'Sin coincidencias' : 'Brecha: ninguna estrategia vital usa esta categoría'}</p>
                  {!byCat[c].length && <p className="m-0 mt-1 text-xs text-[var(--muted)]">Conviene revisar si el plan la necesita.</p>}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <p className="m-0 text-xs text-[var(--muted)]">La categoría se asigna por el nombre de la tecnología. Pulsa una para ver las estrategias que la usan.</p>
    </div>
  );
}

/** Inversión por categoría, a partir de las partidas con importe. */
function catSpend(m: Model) {
  const by: Record<Cat, number> = { gob: 0, sis: 0, dat: 0, red: 0 };
  let cur = '';
  m.list.forEach((e) => e.costRows.forEach((r) => { if (r.total) { by[catOf(r.tech || r.concept)] += r.total.n; cur = cur || r.total.cur; } }));
  return { by, cur, total: CAT_ORDER.reduce((a, c) => a + by[c], 0) };
}

/* ------------------------------------------------------------ vista: cobertura (estrategia × categoría) */
function Coverage({ m, go }: { m: Model; go: (c: Cat, code?: string) => void }) {
  const rows = m.list.map((e) => ({ e, by: catsOfEntry(e) }));
  const tot = (c: Cat) => rows.reduce((a, r) => a + r.by[c].length, 0);
  const gaps = CAT_ORDER.filter((c) => tot(c) === 0);
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--panel)]">
        <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-sm" aria-label="Cobertura de categorías tecnológicas por estrategia vital">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 min-w-48 bg-[var(--panel)] p-3 text-left align-bottom"><span className={lbl}>Estrategia vital</span></th>
              {CAT_ORDER.map((c) => <th key={c} className="p-3 align-bottom" style={{ background: tint(CATS[c].color, 8) }}><span className="flex flex-col items-center gap-1.5 text-center"><CatBadge cat={c} /><span className="text-[11px] font-bold leading-tight" style={{ color: CATS[c].color }}>{CATS[c].short}</span></span></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ e, by }) => (
              <tr key={e.key}>
                <td className="sticky left-0 z-10 border-t border-[var(--line)] bg-[var(--panel)] p-3"><span className="flex items-start gap-2"><Code c={e.code} /><span className="text-[13px] font-semibold leading-snug">{e.name || e.code}</span></span></td>
                {CAT_ORDER.map((c) => { const n = by[c].length; return (
                  <td key={c} className="border-t border-[var(--line)] p-2 text-center" style={{ background: n ? tint(CATS[c].color, 6 + Math.min(3, n) * 4) : undefined }}>
                    {n ? <button type="button" onClick={() => go(c, e.key)} title={by[c].join(' · ')} className="mx-auto grid size-9 cursor-pointer place-items-center rounded-full font-[family-name:var(--display)] text-sm font-extrabold tabular-nums transition-transform hover:scale-110" style={{ background: CATS[c].color, color: 'var(--accent-ink)' }} aria-label={`${e.code}: ${n} en ${CATS[c].short}`}>{n}</button> : <span className="text-[var(--faint)]" aria-label="Sin tecnologías">—</span>}
                  </td>); })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="sticky left-0 z-10 border-t-2 border-[var(--line-strong)] bg-[var(--panel)] p-3"><span className={lbl}>Total por categoría</span></td>
              {CAT_ORDER.map((c) => <td key={c} className="border-t-2 border-[var(--line-strong)] p-3 text-center font-[family-name:var(--display)] text-lg font-extrabold tabular-nums" style={{ color: tot(c) ? CATS[c].color : 'var(--faint)' }}>{tot(c)}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
      {gaps.length > 0 ? <p className="m-0 rounded-xl px-3 py-2 text-sm" style={{ background: tint('var(--warn)', 12), color: 'var(--text)' }}><b style={{ color: 'var(--warn)' }}>Sin cobertura:</b> {gaps.map((c) => CATS[c].short).join(', ')}. Ninguna estrategia vital propone tecnologías de {gaps.length > 1 ? 'esas categorías' : 'esa categoría'}.</p> : <p className="m-0 text-xs text-[var(--muted)]">Las cuatro categorías tienen al menos una tecnología.</p>}
      <p className="m-0 text-xs text-[var(--muted)]">Cada número es la cantidad de tecnologías de la categoría que usa la estrategia. Pulsa uno para ver su tarjeta.</p>
    </div>
  );
}

/* ------------------------------------------------------------ vista: por estrategia */
function Strategies({ m, tech, setTech, cat, setCat, open, setOpen }: { m: Model; tech: string; setTech: (t: string) => void; cat: '' | Cat; setCat: (c: '' | Cat) => void; open: string; setOpen: (k: string) => void }) {
  const [stage, setStage] = useState<'' | 'si' | 'no'>('');
  const hasStage = m.list.some((e) => e.stage != null);
  const tName = m.techs.find((t) => t.k === tech)?.name;
  const rows = m.list.filter((e) => (!tech || e.techs.some((t) => keyOf(t) === tech)) && (!cat || e.techs.some((t) => catOf(t) === cat)) && (!stage || (stage === 'si' ? e.stage === true : e.stage === false)));
  const chip = (on: boolean) => `cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${on ? 'border-transparent bg-[var(--solid-bg)] text-[var(--solid-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--text)]'}`;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtros">
        {hasStage && ([['', 'Todas'], ['si', 'Primera etapa'], ['no', 'Etapa posterior']] as const).map(([k, l]) => <button key={k} onClick={() => setStage(k)} aria-pressed={stage === k} className={chip(stage === k)}>{l}</button>)}
        {cat && <button onClick={() => setCat('')} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold" style={{ borderColor: CATS[cat].color, color: CATS[cat].color }}><Glyph cat={cat} size={13} />{CATS[cat].short} ×</button>}
        {tech && <button onClick={() => setTech('')} className="cursor-pointer rounded-full border border-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--panel-2)]">Tecnología: {tName} ×</button>}
      </div>
      {rows.length === 0 ? <p className="m-0 rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center text-sm text-[var(--muted)]">Ninguna estrategia cumple los filtros.</p> : (
        <ul className="m-0 grid list-none gap-3 p-0 @3xl:grid-cols-2">
          {rows.map((e) => { const on = open === e.key, c = colorOf(e.code), mix = catsOfEntry(e); return (
            <li key={e.key} className={on ? '@3xl:col-span-2' : ''}>
              <article className="flex h-full flex-col rounded-2xl border bg-[var(--panel)]" style={{ borderColor: on ? c : 'var(--line)', boxShadow: on ? `0 0 0 2px ${tint(c, 25)}` : undefined }}>
                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center gap-1.5"><Code c={e.code} /><Stage f={e.stage} />{e.pareto && <span className="rounded-full bg-[var(--panel-3)] px-2 py-0.5 text-[11px] font-bold text-[var(--muted)]">Pareto {e.pareto}</span>}
                    <span className="ml-auto flex gap-1">{CAT_ORDER.filter((k) => mix[k].length).map((k) => <CatBadge key={k} cat={k} size="sm" />)}</span></div>
                  <h3 className="m-0 font-[family-name:var(--display)] text-[15.5px] font-bold leading-snug">{e.name || e.code}</h3>
                  {e.techs.length > 0 ? (
                    <div className="grid gap-1.5">{CAT_ORDER.filter((k) => mix[k].length).map((k) => (
                      <div key={k} className="flex flex-wrap items-center gap-1.5"><span className="flex items-center gap-1 text-[11px] font-bold" style={{ color: CATS[k].color }} title={CATS[k].name}><Glyph cat={k} size={14} /></span>
                        {mix[k].map((t) => <button key={t} onClick={() => setTech(keyOf(t))} title="Ver todas las estrategias con esta tecnología" className="cursor-pointer rounded-full border px-2.5 py-1 text-[12.5px] font-medium transition-colors hover:bg-[var(--panel-2)]" style={{ borderColor: tint(CATS[k].color, 45), background: tint(CATS[k].color, 7) }}>{lite(t)}</button>)}</div>))}</div>
                  ) : <p className="m-0 text-xs text-[var(--muted)]">Sin tecnologías registradas.</p>}
                </div>
                <div className="mt-auto flex items-center gap-3 border-t border-[var(--line)] px-4 py-2.5 text-xs">
                  <span className="text-[var(--muted)]">{e.techs.length} {e.techs.length === 1 ? 'tecnología' : 'tecnologías'}</span>
                  {e.sum && <span className="font-[family-name:var(--display)] text-sm font-extrabold tabular-nums" style={{ color: c }}>{sum(e.sum)}</span>}
                  <button type="button" onClick={() => setOpen(on ? '' : e.key)} aria-expanded={on} className="ml-auto flex cursor-pointer items-center gap-1 font-semibold text-[var(--accent)] hover:underline">{on ? 'Ocultar' : 'Detalle'}<Chev on={on} /></button>
                </div>
                {on && (
                  <div className="grid gap-3 border-t border-[var(--line)] p-4 @2xl:grid-cols-3">
                    {e.just && <div className="rounded-xl bg-[var(--panel-2)] p-3 @2xl:col-span-2"><span className={`${lbl} mb-1`}>Por qué desplegarla</span><p className="m-0 max-w-[70ch] text-sm leading-relaxed">{lite(e.just)}</p></div>}
                    {e.stage != null && e.stageWhy && <div className="rounded-xl bg-[var(--panel-2)] p-3"><span className={`${lbl} mb-1`}>Etapa</span><p className="m-0 text-sm leading-relaxed">{lite(e.stageWhy)}</p></div>}
                    {(e.sum || e.costText) && (
                      <div className="rounded-xl border p-3 @2xl:col-span-3" style={{ borderColor: tint(c, 35), background: tint(c, 6) }}>
                        <span className={`${lbl} mb-1`}>Inversión estimada{e.sum ? ` · ${sum(e.sum)}` : ''}</span>
                        {e.costText ? <dl className="m-0 space-y-1 text-sm leading-relaxed">{costParts(e.costText).map(([l, v], i) => <div key={i}>{l && <dt className="inline font-semibold text-[var(--muted)]">{l}: </dt>}<dd className="m-0 inline">{lite(v)}</dd></div>)}</dl> : <p className="m-0 text-sm text-[var(--muted)]">Detalle en la vista Inversión.</p>}
                      </div>
                    )}
                  </div>
                )}
              </article>
            </li>); })}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ vista: inversión */
function Investment({ m, open, setOpen }: { m: Model; open: string; setOpen: (k: string) => void }) {
  const rows = m.list.filter((e) => e.sum || e.costRows.length || e.costText);
  const total = rows.reduce((a, e) => a + (e.sum?.n ?? 0), 0) || m.grand?.n || 0;
  const max = Math.max(1, ...rows.map((e) => e.sum?.n ?? 0));
  const spend = useMemo(() => catSpend(m), [m]);
  if (!rows.length) return <p className="m-0 rounded-2xl border border-dashed border-[var(--line-strong)] p-8 text-center text-sm text-[var(--muted)]">El informe no trae importes de inversión.</p>;
  return (
    <div className="space-y-4">
      {m.grand && (
        <div className="rounded-2xl border p-4 sm:p-5" style={{ background: tint('var(--accent)', 8), borderColor: tint('var(--accent)', 35) }}>
          <span className={lbl}>Inversión total estimada</span>
          <b className="mt-1 block font-[family-name:var(--display)] text-4xl font-extrabold tabular-nums tracking-tight text-[var(--accent)]">{sum(m.grand)}</b>
          {total > 0 && rows.some((e) => e.sum) && (
            <>
              <span className={`${lbl} mt-3`}>Por estrategia</span>
              <div className="mt-1.5 flex h-3 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label="Reparto de la inversión por estrategia">
                {rows.filter((e) => e.sum).map((e) => <i key={e.key} className="block h-full min-w-1 transition-[flex-grow]" style={{ flexGrow: e.sum!.n, background: colorOf(e.code), opacity: open && open !== e.key ? .35 : 1 }} title={`${e.code} · ${sum(e.sum)}`} />)}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">{rows.filter((e) => e.sum).map((e) => <span key={e.key} className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: colorOf(e.code) }} /><b className="font-mono">{e.code}</b> {Math.round((e.sum!.n / total) * 100)}%</span>)}</div>
            </>
          )}
        </div>
      )}
      {spend.total > 0 && (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4">
          <span className={lbl}>Por categoría tecnológica</span>
          <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label="Reparto de la inversión por categoría">{CAT_ORDER.filter((c) => spend.by[c] > 0).map((c) => <i key={c} className="block h-full min-w-1" style={{ flexGrow: spend.by[c], background: CATS[c].color }} />)}</div>
          <ul className="m-0 mt-3 grid list-none gap-2 p-0 sm:grid-cols-2">{CAT_ORDER.map((c) => (
            <li key={c} className="flex items-center gap-2.5 rounded-xl p-2.5" style={{ background: tint(CATS[c].color, spend.by[c] ? 9 : 4) }}>
              <CatBadge cat={c} /><span className="min-w-0 flex-1 text-[13px] font-semibold leading-tight">{CATS[c].short}</span>
              <span className="text-right"><b className="block font-[family-name:var(--display)] text-sm tabular-nums" style={{ color: spend.by[c] ? CATS[c].color : 'var(--faint)' }}>{spend.by[c] ? fmt(spend.by[c], spend.cur) : '—'}</b>{spend.by[c] > 0 && <span className="text-[11px] text-[var(--muted)]">{Math.round((spend.by[c] / spend.total) * 100)}%</span>}</span>
            </li>))}</ul>
        </div>
      )}
      <ul className="m-0 grid list-none gap-2.5 p-0">
        {rows.map((e) => { const on = open === e.key, c = colorOf(e.code); return (
          <li key={e.key}>
            <div className="overflow-hidden rounded-2xl border bg-[var(--panel)]" style={{ borderColor: on ? c : 'var(--line)' }}>
              <button onClick={() => setOpen(on ? '' : e.key)} aria-expanded={on} className="grid w-full cursor-pointer grid-cols-[auto_1fr_auto_auto] items-center gap-x-3 gap-y-2 p-3.5 text-left transition-colors hover:bg-[var(--panel-2)]">
                <Code c={e.code} />
                <span className="min-w-0 truncate text-[14.5px] font-semibold">{e.name || e.code}</span>
                <span className="text-right font-[family-name:var(--display)] text-base font-extrabold tabular-nums" style={{ color: c }}>{e.sum ? sum(e.sum) : '—'}</span>
                <Chev on={on} />
                {e.sum && <span className="col-span-4 block h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><span className="block h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(3, (e.sum.n / max) * 100)}%`, background: c }} /></span>}
              </button>
              {on && (
                <div className="border-t border-[var(--line)] p-3.5">
                  {e.costRows.length > 0 ? (
                    <ul className="m-0 grid list-none gap-2 p-0">
                      {e.costRows.map((r, i) => (
                        <li key={i} className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1 rounded-xl bg-[var(--panel-2)] p-3 sm:grid-cols-[auto_1fr_auto]">
                          <CatBadge cat={catOf(r.tech || r.concept)} size="sm" />
                          <div className="min-w-0"><p className="m-0 text-sm font-semibold">{r.tech || 'Partida'}{r.concept ? <span className="font-normal text-[var(--muted)]"> · {r.concept}</span> : null}</p>{r.calc && <p className="m-0 mt-1 font-mono text-xs leading-relaxed text-[var(--muted)]">{r.calc}</p>}</div>
                          <span className="col-start-2 font-mono text-sm font-bold sm:col-start-3 sm:text-right">{r.total ? sum(r.total) : r.cost}</span>
                        </li>))}
                    </ul>
                  ) : e.costText ? <dl className="m-0 space-y-1 text-sm leading-relaxed">{costParts(e.costText).map(([l, v], i) => <div key={i}>{l && <dt className="inline font-semibold text-[var(--muted)]">{l}: </dt>}<dd className="m-0 inline">{lite(v)}</dd></div>)}</dl> : null}
                </div>
              )}
            </div>
          </li>); })}
      </ul>
      {m.notes.length > 0 && <div className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4">{m.notes.map((n, i) => <p key={i} className="m-0 max-w-[75ch] text-sm leading-relaxed text-[var(--muted)]">{lite(n.replace(/^[-*]\s+/, ''))}</p>)}</div>}
      <p className="m-0 text-xs text-[var(--muted)]">Estimación aproximada, no es una cotización. Pulsa una estrategia para ver el cálculo de cada partida.</p>
    </div>
  );
}

const VIEWS = [['por', 'Portafolio'], ['cov', 'Cobertura'], ['est', 'Estrategias'], ['inv', 'Inversión'], ['tab', 'Tablas'], ['ref', 'Fuentes']] as const;
type View = (typeof VIEWS)[number][0];

/** Hoja de ruta digital: por estrategia vital qué tecnología adoptar, de qué categoría es, por qué y cuánto costaría. */
export function TecnologiaView({ md }: { md: string }) {
  const secs = useMemo(() => parseTecnologia(md), [md]);
  const model = useMemo(() => (secs ? buildModel(secs) : null), [secs]);
  const [view, setView] = useState<View>('por');
  const [tech, setTech] = useState('');
  const [cat, setCat] = useState<'' | Cat>('');
  const [open, setOpen] = useState('');
  const [sec, setSec] = useState(0);
  if (!secs || !model || !model.list.length) return <div className="md"><ReportBody md={md} /></div>;
  const first = model.list.filter((e) => e.stage === true).length, hasStage = model.list.some((e) => e.stage != null);
  const nTech = model.techs.length;
  const counts = CAT_ORDER.map((c) => ({ c, n: model.techs.filter((t) => catOf(t.name) === c).length }));
  const hasInv = model.list.some((e) => e.sum || e.costRows.length || e.costText);
  const views = VIEWS.filter(([k]) => (k !== 'ref' || model.refs.length > 0) && (k !== 'inv' || hasInv) && ((k !== 'por' && k !== 'cov') || nTech > 0));
  const cur = views.some(([k]) => k === view) ? view : views[0][0];
  const pickTech = (k: string) => { setTech(k); setView('est'); setOpen(''); };
  const goCat = (c: Cat, key?: string) => { setCat(c); setTech(''); setView('est'); setOpen(key ?? ''); };
  const tabs = secs.filter((s) => s.table);
  const s = tabs[Math.min(sec, tabs.length - 1)];
  const stat = (n: string | number, l: string, c: string, go?: View) => (
    <button type="button" disabled={!go} onClick={() => go && setView(go)} className="rounded-2xl border p-3 text-left enabled:cursor-pointer" style={{ background: tint(c, 8), borderColor: tint(c, 30) }}>
      <b className="block font-[family-name:var(--display)] text-3xl font-extrabold tabular-nums leading-none" style={{ color: c }}>{n}</b><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">{l}</span>
    </button>
  );
  return (
    <section className="tw-iso @container my-2 space-y-4 text-[var(--text)]" aria-label="Tecnología digital">
      <header>
        <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Tecnología digital</h2>
        <p className="m-0 mt-1 max-w-[62ch] text-sm leading-snug text-[var(--muted)]">Qué tecnología adopta cada estrategia vital, de qué categoría es, por qué y cuánto costaría.</p>
      </header>
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        {stat(model.list.length, model.list.length === 1 ? 'Estrategia vital' : 'Estrategias vitales', 'var(--c-blue)', 'est')}
        {nTech > 0 && stat(nTech, nTech === 1 ? 'Tecnología' : 'Tecnologías', 'var(--c-violet)', 'por')}
        {hasStage && stat(first, 'En primera etapa', 'var(--c-green)', 'est')}
        {model.grand && stat(sum(model.grand), 'Inversión estimada', 'var(--accent)', hasInv ? 'inv' : undefined)}
      </div>
      {nTech > 0 && (
        <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4" role="group" aria-label="Categorías tecnológicas">
          {counts.map(({ c, n }) => { const on = cat === c; return (
            <button key={c} type="button" onClick={() => { setCat(on ? '' : c); if (cur !== 'por' && cur !== 'est') setView('por'); }} aria-pressed={on} className="flex cursor-pointer items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-colors" style={{ background: tint(CATS[c].color, on ? 18 : n ? 8 : 3), borderColor: on ? CATS[c].color : tint(CATS[c].color, n ? 32 : 18) }}>
              <CatBadge cat={c} /><span className="min-w-0 flex-1"><span className="block text-[12.5px] font-bold leading-tight">{CATS[c].short}</span><span className="block text-[11px] text-[var(--muted)]">{n ? `${n} ${n === 1 ? 'tecnología' : 'tecnologías'}` : 'Sin tecnologías'}</span></span>
              <b className="font-[family-name:var(--display)] text-xl font-extrabold tabular-nums" style={{ color: n ? CATS[c].color : 'var(--faint)' }}>{n}</b>
            </button>); })}
        </div>
      )}
      <div className="inline-flex flex-wrap gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5" role="tablist" aria-label="Vistas de tecnología digital">
        {views.map(([k, l]) => <button key={k} role="tab" aria-selected={cur === k} onClick={() => setView(k)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${cur === k ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}>{l}</button>)}
      </div>
      {cur === 'por' && <Portfolio m={model} cat={cat} setCat={setCat} pick={pickTech} />}
      {cur === 'cov' && <Coverage m={model} go={goCat} />}
      {cur === 'est' && <Strategies m={model} tech={tech} setTech={setTech} cat={cat} setCat={setCat} open={open} setOpen={setOpen} />}
      {cur === 'inv' && <Investment m={model} open={open} setOpen={setOpen} />}
      {cur === 'tab' && s && (
        <div className="tec space-y-3">
          {tabs.length > 1 && <div className="flex flex-wrap gap-1.5">{tabs.map((x, i) => <button key={i} onClick={() => setSec(i)} aria-pressed={x === s} className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold ${x === s ? 'border-transparent bg-[var(--solid-bg)] text-[var(--solid-ink)]' : 'border-[var(--line-strong)] bg-[var(--panel)] text-[var(--muted)]'}`}>{x.kind === 'costos' ? 'Costos' : x.kind === 'justificacion' ? 'Justificación' : x.kind === 'tecnologias' ? 'Tecnologías' : x.title || `Tabla ${i + 1}`}</button>)}</div>}
          {s.table && (s.kind === 'costos' ? <Costs table={s.table} /> : <Matrix table={s.table} />)}
        </div>
      )}
      {cur === 'ref' && <div className="tec"><Refs refs={model.refs} /></div>}
    </section>
  );
}
