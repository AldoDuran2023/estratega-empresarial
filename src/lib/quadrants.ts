/**
 * Detecta en el Markdown del informe el FODA (Fortalezas/Debilidades/Oportunidades/Amenazas) y la matriz
 * cruzada (FO/FA/DO/DA) aunque el agente los haya escrito como varias tablas, y los devuelve como un
 * único cuadro de 2×2. El resto del texto no se toca.
 */
export type QuadKind = 'swot' | 'cross';
export type BcgQ = 'E' | 'I' | 'V' | 'P';
export interface BcgUnit { q: BcgQ; name: string; strategy?: string; detail?: string }
export interface StratCat { id: string; tipo: string; estrategia: string; comps: string }
export interface StratRank { rank: number; id: string; estrategia: string; c1: number; c2: number; score: number; nivel: string }
export interface ParetoRow { rank: number; id: string; score: number; pct: number; cum: number; vital: boolean }
export interface PlanRow { id: string; estrategia: string; plazo: string; periodo: string; hitos: string[]; responsable: string; dependencia: string }
export type Seg = { type: 'pareto'; pareto: ParetoRow[]; plan: PlanRow[] } | { type: 'strat'; catalog: StratCat[]; ranking: StratRank[] } | { type: 'md'; text: string } | { type: 'quad'; kind: QuadKind; cells: Record<string, string>; active?: string; pos?: boolean } | { type: 'bcg'; units: BcgUnit[] };

const SWOT: [string, RegExp][] = [['F', /^fortalez/i], ['D', /^debilidad/i], ['O', /^oportunidad/i], ['A', /^amenaza/i]];
const CROSS: [string, RegExp][] = [['FO', /\(fo\b|^(?:estrategias?\s+)?(fo\b|maxi\W*maxi)/i], ['FA', /\(fa\b|^(?:estrategias?\s+)?(fa\b|maxi\W*mini)/i], ['DO', /\(do\b|^(?:estrategias?\s+)?(do\b|mini\W*maxi)/i], ['DA', /\(da\b|^(?:estrategias?\s+)?(da\b|mini\W*mini)/i]];

const plain = (c: string) => c.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').replace(/^[\s([\d.)\-–:]+/, '').trim();
const match = (set: [string, RegExp][], cell: string) => {
  const t = plain(cell);
  return t.length <= 60 ? set.find(([, re]) => re.test(t))?.[0] : undefined;
};
/** Celda cuyo texto empieza con una etiqueta en negrita ("**Fortalezas** …"): devuelve su clave y el resto. */
/** Cabecera de la matriz cruzada: admite el rótulo largo («ESTRATEGIAS FO (Maxi-Maxi: Fortalecer con Oportunidades)»). */
const crossHead = (cell: string): string | undefined => match(CROSS, cell) ?? plain(cell).match(/^estrategias?\s+(fo|fa|do|da)\b/i)?.[1].toUpperCase();
const labelled = (set: [string, RegExp][], cell: string): [string, string] | undefined => {
  const m = cell.trim().match(/^(?:\*\*|__)([^*_]{2,40})(?:\*\*|__)\s*[:\-–]?\s*(?:<br\s*\/?>)?\s*([\s\S]*)$/);
  const k = m && set.find(([, re]) => re.test(m[1].trim()))?.[0];
  return k ? [k, m![2].trim()] : undefined;
};

const splitRow = (line: string) => {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
};
const isSep = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');

function extract(rows: string[][]): { kind: QuadKind; cells: Record<string, string>; pos?: boolean } | null {
  const head = rows[0], body = rows.slice(1);
  /* Matriz cruzada: columnas O/A y filas F/D (o columnas FO/FA/DO/DA). */
  const colO = head.findIndex((h) => match(SWOT, h) === 'O'), colA = head.findIndex((h) => match(SWOT, h) === 'A');
  if (colO >= 0 && colA >= 0) {
    const cells: Record<string, string> = {};
    /* Rótulo del cuadrante repetido en la celda («ESTRATEGIAS FO (Maxi-Maxi)»): no es contenido. */
    const isTag = (c: string) => { const t = plain(c); return t.length <= 60 && /^(?:estrategias?\s+)?(?:fo|fa|do|da)\b[^a-z]*(?:\(.*\))?$/i.test(t); };
    const put = (k: string, v: string) => { if (v && !isTag(v)) cells[k] = cells[k] ? `${cells[k]}<br>${v}` : v; };
    /* Una fila de rótulo (F/D) puede ir seguida de filas con la primera celda vacía que traen las estrategias. */
    let cur = '';
    body.forEach((r) => {
      const l = match(SWOT, r[0] ?? '') ?? labelled(SWOT, r[0] ?? '')?.[0];
      if (l === 'F' || l === 'D') { cur = l; put(l + 'O', r[colO] ?? ''); put(l + 'A', r[colA] ?? ''); }
      else if (cur && !(r[0] ?? '').trim()) { put(cur + 'O', r[colO] ?? ''); put(cur + 'A', r[colA] ?? ''); }
    });
    if (Object.keys(cells).length === 4) return { kind: 'cross', cells };
  }
  /* Cuadrante estratégico: una fila por cuadrante (Maxi-Maxi, Maxi-Mini…) con su tipo y sus estrategias. */
  const byRow: Record<string, string> = {};
  body.forEach((r) => {
    /* El nombre del cuadrante puede ir en la 1.ª celda («Maxi-Maxi», «FO: …») o en una de las siguientes (la 1.ª es «I (Superior derecho)»). */
    const k = match(CROSS, r[0] ?? '') ?? labelled(CROSS, r[0] ?? '')?.[0] ?? (/cuadrante/i.test(head[0] ?? '') ? [r[1], r[2]].map((c) => match(CROSS, c ?? '')).find(Boolean) : undefined);
    if (k) byRow[k] = r.slice(1).filter(Boolean).join('<br>'); });
  if (Object.keys(byRow).length === 4) return { kind: 'cross', cells: byRow, pos: true };
  const cross: Record<string, string> = {};
  head.forEach((h, c) => { const k = crossHead(h); if (k) cross[k] = body.map((r) => r[c] ?? '').filter(Boolean).join('<br>'); });
  if (Object.keys(cross).length) return { kind: 'cross', cells: cross };
  /* FODA: columnas con el nombre del cuadrante, o celdas que empiezan con su etiqueta en negrita. */
  const swot: Record<string, string> = {};
  head.forEach((h, c) => {
    const k = match(SWOT, h);
    if (k) swot[k] = body.map((r) => r[c] ?? '').filter((x) => x && !labelled(SWOT, x)).join('<br>');
  });
  body.forEach((r) => r.forEach((cell) => { const l = labelled(SWOT, cell); if (l) swot[l[0]] = l[1]; }));
  return Object.keys(swot).length ? { kind: 'swot', cells: swot } : null;
}


/* ---------------------------------------------------------------- listado maestro y priorización */
const norm = (t: string) => clean(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const num = (t: string) => { const m = clean(t).replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
const stratId = (t: string) => clean(t).toUpperCase().replace(/\s+/g, '').match(/^(FO|FA|DO|DA)[-.]?(\d)/)?.slice(1, 3).join('') ?? '';

/** Tabla «Listado maestro» (ID | Tipo | Estrategia | Componentes) o «Priorización» (Rank | ID | C1 | C2 | Puntaje | Nivel). */
function stratTable(rows: string[][]): { kind: 'catalog'; items: StratCat[] } | { kind: 'ranking'; items: StratRank[] } | null {
  const h = rows[0].map(norm);
  const col = (re: RegExp) => h.findIndex((x) => re.test(x));
  const cId = col(/^id\b|^n\.?o\b/);
  if (cId < 0) return null;
  const cTipo = col(/tipo/), cEst = col(/estrategia/), cComp = col(/componente|motiva/);
  if (cTipo >= 0 && cEst >= 0 && cComp >= 0) {
    const items = rows.slice(1).map((r) => ({ id: stratId(r[cId] ?? ''), tipo: clean(r[cTipo] ?? ''), estrategia: (r[cEst] ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').trim(), comps: clean(r[cComp] ?? '') })).filter((x) => x.id);
    return items.length ? { kind: 'catalog', items } : null;
  }
  const cRank = col(/rank|ranking|orden/), c1 = col(/c1|impacto/), c2 = col(/c2|viabilidad/), cSc = col(/punt/), cNiv = col(/nivel|prioridad/);
  if (cRank >= 0 && c1 >= 0 && c2 >= 0 && cSc >= 0) {
    const items = rows.slice(1).map((r, i) => ({ rank: num(r[cRank] ?? '') || i + 1, id: stratId(r[cId] ?? ''), estrategia: cEst >= 0 ? clean(r[cEst] ?? '') : '', c1: num(r[c1] ?? ''), c2: num(r[c2] ?? ''), score: num(r[cSc] ?? ''), nivel: cNiv >= 0 ? clean(r[cNiv] ?? '') : '' }))
      .filter((x) => x.id && !isNaN(x.c1) && !isNaN(x.c2));
    return items.length ? { kind: 'ranking', items } : null;
  }
  return null;
}

/* ---------------------------------------------------------------- Pareto 80/20 y cronograma */
const anyId = (t: string) => { const m = clean(t).toUpperCase().match(/\b(FO|FA|DO|DA)\s*[-.]?\s*(\d)\b/); return m ? m[1] + m[2] : ''; };
/** Hitos separados por «;» o <br>: un hito empieza en «M1 (mes 3):»; los fragmentos que siguen sin ese marcador son parte del hito anterior. */
const milestones = (raw: string): string[] => {
  const parts = raw.split(/<br\s*\/?>|;/i).map((x) => clean(x.replace(/^\s*([-*•]|\d+[.)])\s+/, ''))).filter(Boolean);
  if (!parts.some((x) => /^M\d/i.test(x))) return parts;
  const out: string[] = [];
  parts.forEach((x) => { if (/^M\d/i.test(x) || !out.length) out.push(x); else out[out.length - 1] += '; ' + x; });
  return out;
};
function paretoTable(rows: string[][]): { kind: 'pareto'; items: ParetoRow[] } | { kind: 'plan'; items: PlanRow[] } | null {
  const h = rows[0].map(norm);
  const col = (re: RegExp) => h.findIndex((x) => re.test(x));
  const cRank = col(/rank|ranking/), cId = col(/^id\b/), cSc = col(/punt/), cAc = col(/acum/), cPct = h.findIndex((x, i) => /individual|^%/.test(x) && i !== cAc);
  if (cRank >= 0 && cId >= 0 && cSc >= 0 && cAc >= 0) {
    const items = rows.slice(1).map((r, i) => ({ rank: num(r[cRank] ?? '') || i + 1, id: stratId(r[cId] ?? ''), score: num(r[cSc] ?? ''), pct: cPct >= 0 ? num(r[cPct] ?? '') : NaN, cum: num(r[cAc] ?? ''), vital: /vital/i.test(r.join(' ')) })).filter((x) => x.id && !isNaN(x.cum));
    return items.length ? { kind: 'pareto', items } : null;
  }
  const cEst = col(/estrategia/), cPl = col(/plazo/), cPe = col(/periodo/), cHi = col(/hito/), cRe = col(/responsable/), cDe = col(/dependencia/);
  if (cEst >= 0 && cPl >= 0 && cHi >= 0 && cRe >= 0) {
    const items = rows.slice(1).map((r) => ({
      id: anyId(r[cEst] ?? '') || anyId(r.join(' ')), estrategia: (r[cEst] ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').trim(), plazo: clean(r[cPl] ?? ''), periodo: cPe >= 0 ? clean(r[cPe] ?? '') : '',
      hitos: milestones(r[cHi] ?? ''), responsable: clean(r[cRe] ?? ''), dependencia: cDe >= 0 ? clean(r[cDe] ?? '') : '',
    })).filter((x) => x.estrategia);
    return items.length ? { kind: 'plan', items } : null;
  }
  return null;
}

/* ---------------------------------------------------------------- matriz BCG */
const bcgClass = (t: string): BcgQ | undefined => {
  const x = plain(t).toLowerCase();
  if (/estrella/.test(x)) return 'E';
  if (/interrog|dilema|inc[oó]gnita|signo/.test(x)) return 'I';
  if (/vaca/.test(x)) return 'V';
  if (/perro|lastre/.test(x)) return 'P';
  return undefined;
};
/** Celdas sin dato o marcadas como supuesto: no se ubican en ningún cuadrante. */
const UNKNOWN = /no verificable|no disponible|por verificar|sin datos|\[supuesto|\bn\/d\b/i;
const clean = (c: string) => c.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();

/** Tabla de unidades de negocio con una columna "Cuadrante". */
function bcgUnits(rows: string[][]): BcgUnit[] | null {
  const head = rows[0];
  const cq = head.findIndex((h) => /cuadrante/i.test(h));
  if (cq < 0) return null;
  const ce = head.findIndex((h) => /estrategia/i.test(h));
  const extra = head.map((h, c) => [clean(h), c] as const).filter(([h, c]) => c > 0 && c !== cq && c !== ce && /ingres|crecim|cuota|meta/i.test(h));
  const units: BcgUnit[] = [];
  rows.slice(1).forEach((r) => {
    const q = bcgClass(r[cq] ?? '');
    if (!q || !clean(r[0] ?? '')) return;
    const detail = extra.map(([h, c]) => `${h.replace(/\s*\(.*$/, '')}: ${clean(r[c] ?? '') || 'n/d'}`).join(' · ');
    units.push({ q, name: clean(r[0]), strategy: ce >= 0 ? clean(r[ce] ?? '') || undefined : undefined, detail: detail || undefined });
  });
  return units.length ? units : null;
}

/** Esquema 2×2 del agente (filas: crecimiento alto/bajo; columnas: cuota alta/baja). */
function bcg2x2(rows: string[][]): BcgUnit[] | null {
  const head = rows[0];
  const hi = head.findIndex((h, c) => c > 0 && /alt|fuerte/i.test(h)), lo = head.findIndex((h, c) => c > 0 && /baj|d[eé]bil/i.test(h));
  if (hi < 0 || lo < 0 || !head.some((h) => /cuota|participaci/i.test(h))) return null;
  const units: BcgUnit[] = [];
  rows.slice(1).forEach((r) => {
    const rowHigh = /alt/i.test(clean(r[0] ?? '')) ? true : /baj/i.test(clean(r[0] ?? '')) ? false : undefined;
    if (rowHigh === undefined) return;
    ([[hi, true], [lo, false]] as const).forEach(([c, colHigh]) => {
      (r[c] ?? '').split(/<br\s*\/?>|;/i).map((x) => clean(x.replace(/^\s*([-*•]|\d+[.)])\s+/, ''))).filter((x) => x && !/^(n\/d|ninguna?|—|-|vac[ií]o)$/i.test(x) && !UNKNOWN.test(x))
        .forEach((name) => units.push({ q: rowHigh ? (colHigh ? 'E' : 'I') : (colHigh ? 'V' : 'P'), name }));
    });
  });
  return units.length ? units : null;
}

/** Cuadrante en el que el texto ubica a la empresa («Cuadrante resultante: Maxi-Maxi (FO)»). */
function activeQuadrant(after: string): string | undefined {
  const m = after.match(/cuadrante[^a-z\n]{0,12}(?:resultante|principal|estrat[eé]gico)?[^a-z\n]{0,6}(maxi|mini)\W*(maxi|mini)/i);
  if (!m) return undefined;
  return ({ 'maxi-maxi': 'FO', 'maxi-mini': 'FA', 'mini-maxi': 'DO', 'mini-mini': 'DA' } as Record<string, string>)[`${m[1]}-${m[2]}`.toLowerCase()];
}

/** El modelo a veces ordena mal: el ranking se ordena por puntaje (C1 × C2; desempate mayor C1 y luego ID) y se numera de nuevo. */
const rankStrategies = (items: StratRank[]): StratRank[] =>
  items.map((x) => ({ ...x, score: isNaN(x.score) ? x.c1 * x.c2 : x.score })).sort((a, b) => b.score - a.score || b.c1 - a.c1 || a.id.localeCompare(b.id)).map((x, i) => ({ ...x, rank: i + 1 }));
/** Pareto: mismo orden por puntaje, % individual y acumulado recalculados; las 4 de mayor puntaje (20 % de 16 estrategias) son las vitales. */
const rankPareto = (items: ParetoRow[], order: StratRank[] = []): ParetoRow[] => {
  const ok = items.length > 2 && items.every((x) => !isNaN(x.score));
  if (!ok) return items;
  const total = items.reduce((a, x) => a + x.score, 0);
  let cum = 0;
  const pos = (id: string) => { const k = order.findIndex((o) => o.id === id); return k < 0 ? 99 : k; };
  return [...items].sort((a, b) => b.score - a.score || pos(a.id) - pos(b.id) || a.id.localeCompare(b.id)).map((x, i) => { cum += (x.score / total) * 100; return { ...x, rank: i + 1, pct: Math.round((x.score / total) * 1000) / 10, cum: Math.round(cum * 10) / 10, vital: i < 4 }; });
};

export function splitQuadrants(md: string): Seg[] {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const found: { start: number; end: number; kind: QuadKind; cells: Record<string, string>; pos?: boolean }[] = [];
  const bcgUnitsFound: { start: number; units: BcgUnit[] }[] = [];
  const bcg2: { start: number; end: number; units: BcgUnit[] }[] = [];
  const par: { start: number; end: number; t: NonNullable<ReturnType<typeof paretoTable>> }[] = [];
  const strat: { start: number; end: number; t: NonNullable<ReturnType<typeof stratTable>> }[] = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) fence = !fence;
    if (fence || !lines[i].includes('|') || !isSep(lines[i + 1] ?? '')) continue;
    const rows = [splitRow(lines[i])];
    let j = i + 2;
    for (; j < lines.length && lines[j].trim() && lines[j].includes('|'); j++) rows.push(splitRow(lines[j]));
    const st = stratTable(rows);
    if (st) { strat.push({ start: i, end: j, t: st }); i = j - 1; continue; }
    const pt = st ? null : paretoTable(rows);
    if (pt) { par.push({ start: i, end: j, t: pt }); i = j - 1; continue; }
    const bu = bcgUnits(rows);
    const b2 = bu ? null : bcg2x2(rows);
    if (bu) bcgUnitsFound.push({ start: i, units: bu });
    else if (b2) bcg2.push({ start: i, end: j, units: b2 });
    else {
      /* Cuadro 2×2 en una sola tabla: una fila intermedia solo con rótulos («Oportunidades | Amenazas») abre el bloque siguiente. */
      const labelRow = (r: string[]) => { const c = r.filter((x) => x.trim()); return c.length >= 2 && (c.every((x) => match(SWOT, x)) || c.every((x) => match(CROSS, x))); };
      const blocks: string[][][] = [[rows[0]]];
      rows.slice(1).forEach((r) => { if (labelRow(r)) blocks.push([r]); else blocks[blocks.length - 1].push(r); });
      blocks.forEach((b) => { const e = b.length > 1 ? extract(b) : null; if (e) found.push({ start: i, end: j, ...e }); });
    }
    i = j - 1;
  }
  /* Tablas contiguas del mismo tipo (solo separadas por líneas en blanco) forman un único cuadro. */
  const groups: (typeof found)[] = [];
  found.forEach((f) => {
    const g = groups[groups.length - 1];
    const prev = g?.[g.length - 1];
    if (g && prev.kind === f.kind && !f.pos && !prev.pos && lines.slice(prev.end, f.start).every((l) => !l.trim())) g.push(f); else groups.push([f]);
  });
  const reps: { start: number; end: number; seg: Seg | null }[] = [];
  const need = { swot: ['F', 'D', 'O', 'A'], cross: ['FO', 'FA', 'DO', 'DA'] };
  let posSeen = false;
  for (const g of groups) {
    /* El cuadrante estratégico es un solo cuadro: otras tablas con filas FO/FA/DO/DA (p. ej. la suma de puntajes del desempate) quedan como texto. */
    if (g[0].pos && posSeen) continue;
    const cells = Object.assign({}, ...g.map((x) => x.cells)) as Record<string, string>;
    if (!need[g[0].kind].every((k) => cells[k])) continue;
    const end = g[g.length - 1].end;
    if (g[0].pos) posSeen = true;
    reps.push({ start: g[0].start, end, seg: { type: 'quad', kind: g[0].kind, cells, pos: !!g[0].pos, active: g[0].pos ? activeQuadrant(lines.slice(end).join('\n')) : undefined } });
  }
  /* Pareto y cronograma forman un solo cuadro, en el lugar de la primera tabla. */
  if (par.length) {
    const pareto = rankPareto(par.flatMap((x) => (x.t.kind === 'pareto' ? x.t.items : [])), rankStrategies(strat.flatMap((x) => (x.t.kind === 'ranking' ? x.t.items : []))));
    const plan = par.flatMap((x) => (x.t.kind === 'plan' ? x.t.items : []));
    par.forEach((x, k) => reps.push({ start: x.start, end: x.end, seg: k === 0 ? { type: 'pareto', pareto, plan } : null }));
  }
  /* Listado maestro y priorización forman un solo cuadro, en el lugar de la primera tabla. */
  if (strat.length) {
    const catalog = strat.flatMap((x) => (x.t.kind === 'catalog' ? x.t.items : []));
    const ranking = rankStrategies(strat.flatMap((x) => (x.t.kind === 'ranking' ? x.t.items : [])));
    strat.forEach((x, k) => reps.push({ start: x.start, end: x.end, seg: k === 0 ? { type: 'strat', catalog, ranking } : null }));
  }
  /* BCG: el cuadro se arma con la tabla de unidades (que se conserva debajo); el esquema 2×2 del agente sobra. */
  if (bcgUnitsFound.length) {
    reps.push({ start: bcgUnitsFound[0].start, end: bcgUnitsFound[0].start, seg: { type: 'bcg', units: bcgUnitsFound.flatMap((x) => x.units) } });
    bcg2.forEach((x) => reps.push({ start: x.start, end: x.end, seg: null }));
  } else if (bcg2.length) {
    reps.push({ start: bcg2[0].start, end: bcg2[0].end, seg: { type: 'bcg', units: bcg2.flatMap((x) => x.units) } });
    bcg2.slice(1).forEach((x) => reps.push({ start: x.start, end: x.end, seg: null }));
  }
  reps.sort((x, y) => x.start - y.start);
  const out: Seg[] = [];
  let at = 0;
  for (const r of reps) {
    const before = lines.slice(at, r.start).join('\n').trim();
    if (before) out.push({ type: 'md', text: before });
    if (r.seg) out.push(r.seg);
    at = r.end;
  }
  const rest = lines.slice(at).join('\n').trim();
  if (rest) out.push({ type: 'md', text: rest });
  return out;
}

/* ---------------------------------------------------------------- índice de fases */
export interface OutlineItem { id: string; text: string; level: number }
export const headingText = (s: string) => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim();
export const headingId = (s: string) => 'h-' + (headingText(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x');

/** Entradas del índice para los cuadros que sustituyen a las tablas (id = ancla del componente). */
export const COMPONENT_ITEMS: Record<string, string> = { swot: 'Matriz FODA', cross: 'Matriz cruzada', pos: 'Cuadrante estratégico', strat: 'Catálogo y ponderación', pareto: 'Pareto 80/20', cronograma: 'Cronograma de vitales', bcg: 'Matriz BCG' };
export const SECTION_ID: Record<string, string> = { swot: 'sec-foda', cross: 'sec-cruzada', pos: 'sec-cuadrante', strat: 'sec-estrategias', pareto: 'sec-pareto', cronograma: 'cronograma', bcg: 'sec-bcg' };

/** Encabezados de la sección (sin su propio título), para el índice lateral. Los cuadros rediseñados aparecen con su nombre y su ancla. */
/** Un informe con 3 o más cuadros rediseñados (la pestaña FODA) se muestra sección por sección. */
export const isStepped = (md: string) => splitQuadrants(md).filter((x) => x.type !== 'md').length >= 3;

/** `plain`: documentos (Plan estratégico, Informe de gestión) que se leen como texto corrido: solo sus títulos, sin cuadros rediseñados. */
export function outline(md: string, plain = false): OutlineItem[] {
  const segs: Seg[] = plain ? [{ type: 'md', text: md }] : splitQuadrants(md);
  const hasComponent = segs.some((x) => x.type !== 'md');
  const items: OutlineItem[] = [];
  const seen = new Set<string>();
  const push = (id: string, text: string, level: number) => { if (!seen.has(id)) { seen.add(id); items.push({ id, text, level }); } };
  let first = true;
  segs.forEach((seg, i) => {
    if (seg.type === 'md') {
      if (segs[i - 1]?.type === 'quad' && (segs[i - 1] as { pos?: boolean }).pos) return; /* el dictamen va dentro del cuadro de la Fase 7 */
      let fence = false;
      seg.text.split('\n').forEach((l) => {
        if (/^\s*```/.test(l)) fence = !fence;
        const m = !fence && l.match(/^(#{2,4})\s+(.*?)\s*#*\s*$/);
        if (!m) return;
        const isTitle = first && m[1].length === 2;
        first = false;
        /* Los rótulos «FASE n» y «(a) …» solo anteceden a un cuadro que ya figura con su nombre. */
        if (isTitle || (hasComponent && /^(fase\s*\d+\b|\(?[a-z]\)\s)/i.test(headingText(m[2])))) return;
        push(headingId(m[2]), headingText(m[2]), m[1].length);
      });
      return;
    }
    first = false;
    const key = seg.type === 'quad' ? (seg.kind === 'cross' && seg.pos ? 'pos' : seg.kind) : seg.type;
    if (COMPONENT_ITEMS[key]) push(SECTION_ID[key], COMPONENT_ITEMS[key], 2);
    if (seg.type === 'pareto' && seg.plan.length) push(SECTION_ID.cronograma, COMPONENT_ITEMS.cronograma, 3);
  });
  return items;
}
