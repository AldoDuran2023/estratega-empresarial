/**
 * Detecta en el Markdown del informe el FODA (Fortalezas/Debilidades/Oportunidades/Amenazas) y la matriz
 * cruzada (FO/FA/DO/DA) aunque el agente los haya escrito como varias tablas, y los devuelve como un
 * único cuadro de 2×2. El resto del texto no se toca.
 */
export type QuadKind = 'swot' | 'cross';
export type BcgQ = 'E' | 'I' | 'V' | 'P';
export interface BcgUnit { q: BcgQ; name: string; strategy?: string; detail?: string }
export type Seg = { type: 'md'; text: string } | { type: 'quad'; kind: QuadKind; cells: Record<string, string>; active?: string } | { type: 'bcg'; units: BcgUnit[] };

const SWOT: [string, RegExp][] = [['F', /^fortalez/i], ['D', /^debilidad/i], ['O', /^oportunidad/i], ['A', /^amenaza/i]];
const CROSS: [string, RegExp][] = [['FO', /\(fo\b|^(fo\b|maxi\W*maxi)/i], ['FA', /\(fa\b|^(fa\b|maxi\W*mini)/i], ['DO', /\(do\b|^(do\b|mini\W*maxi)/i], ['DA', /\(da\b|^(da\b|mini\W*mini)/i]];

const plain = (c: string) => c.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').replace(/^[\s([\d.)\-–:]+/, '').trim();
const match = (set: [string, RegExp][], cell: string) => {
  const t = plain(cell);
  return t.length <= 60 ? set.find(([, re]) => re.test(t))?.[0] : undefined;
};
/** Celda cuyo texto empieza con una etiqueta en negrita ("**Fortalezas** …"): devuelve su clave y el resto. */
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
    body.forEach((r) => {
      const l = match(SWOT, r[0] ?? '') ?? labelled(SWOT, r[0] ?? '')?.[0];
      if (l === 'F' || l === 'D') { cells[l + 'O'] = r[colO] ?? ''; cells[l + 'A'] = r[colA] ?? ''; }
    });
    if (Object.keys(cells).length === 4) return { kind: 'cross', cells };
  }
  /* Cuadrante estratégico: una fila por cuadrante (Maxi-Maxi, Maxi-Mini…) con su tipo y sus estrategias. */
  const byRow: Record<string, string> = {};
  body.forEach((r) => { const k = match(CROSS, r[0] ?? '') ?? labelled(CROSS, r[0] ?? '')?.[0]; if (k) byRow[k] = r.slice(1).filter(Boolean).join('<br>'); });
  if (Object.keys(byRow).length === 4) return { kind: 'cross', cells: byRow, pos: true };
  const cross: Record<string, string> = {};
  head.forEach((h, c) => { const k = match(CROSS, h); if (k) cross[k] = body.map((r) => r[c] ?? '').filter(Boolean).join('<br>'); });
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
  const extra = head.map((h, c) => [clean(h), c] as const).filter(([h, c]) => c > 0 && c !== cq && c !== ce && /ingres|crecim|cuota/i.test(h));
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
  const m = after.match(/cuadrante[^a-z\n]{0,12}(?:resultante|estrat[eé]gico)?[^a-z\n]{0,6}(maxi|mini)\W*(maxi|mini)/i);
  if (!m) return undefined;
  return ({ 'maxi-maxi': 'FO', 'maxi-mini': 'FA', 'mini-maxi': 'DO', 'mini-mini': 'DA' } as Record<string, string>)[`${m[1]}-${m[2]}`.toLowerCase()];
}

export function splitQuadrants(md: string): Seg[] {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const found: { start: number; end: number; kind: QuadKind; cells: Record<string, string>; pos?: boolean }[] = [];
  const bcgUnitsFound: { start: number; units: BcgUnit[] }[] = [];
  const bcg2: { start: number; end: number; units: BcgUnit[] }[] = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) fence = !fence;
    if (fence || !lines[i].includes('|') || !isSep(lines[i + 1] ?? '')) continue;
    const rows = [splitRow(lines[i])];
    let j = i + 2;
    for (; j < lines.length && lines[j].trim() && lines[j].includes('|'); j++) rows.push(splitRow(lines[j]));
    const bu = bcgUnits(rows);
    const b2 = bu ? null : bcg2x2(rows);
    if (bu) bcgUnitsFound.push({ start: i, units: bu });
    else if (b2) bcg2.push({ start: i, end: j, units: b2 });
    else { const e = extract(rows); if (e) found.push({ start: i, end: j, ...e }); }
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
  for (const g of groups) {
    const cells = Object.assign({}, ...g.map((x) => x.cells)) as Record<string, string>;
    if (!need[g[0].kind].every((k) => cells[k])) continue;
    const end = g[g.length - 1].end;
    reps.push({ start: g[0].start, end, seg: { type: 'quad', kind: g[0].kind, cells, active: g[0].pos ? activeQuadrant(lines.slice(end).join('\n')) : undefined } });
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

/** Encabezados de la sección (sin su propio título), para el índice lateral. */
export function outline(md: string): OutlineItem[] {
  const items: OutlineItem[] = [];
  const seen = new Set<string>();
  let fence = false;
  md.split('\n').forEach((l) => {
    if (/^\s*```/.test(l)) fence = !fence;
    const m = !fence && l.match(/^(#{2,4})\s+(.*?)\s*#*\s*$/);
    if (!m) return;
    const id = headingId(m[2]);
    if (seen.has(id)) return;
    seen.add(id);
    items.push({ id, text: headingText(m[2]), level: m[1].length });
  });
  /* El primer encabezado de nivel 2 es el título de la sección: no hace falta listarlo. */
  if (items[0]?.level === 2 && items.slice(1).every((x) => x.level > 2)) items.shift();
  return items;
}
