/** Lectura de la tabla del tablero de KPI (una fila por estrategia vital). */
export type Persp = 'Procesos internos' | 'Financiera' | 'Clientes / Aprendizaje';
export interface Kpi {
  id: string; fodaCode: string; strategy: string; name: string; tipo: string; formula: string; source: string; freq: string;
  current: string; goal: string; role: string; persp: Persp; goalNum: number | null; goalUnit: '%' | '#'; goalWhen: string; assumption: boolean;
}
export interface SimInput { key: string; label: string }
export interface SimModel { kind: 'ratio' | 'growth' | 'count'; inputs: SimInput[]; unit: '%' | '#'; calc: (v: Record<string, number>) => number | null }

const plain = (c = '') => c.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
/** Fórmulas: se conserva el «*» de la multiplicación (solo se quitan negritas dobles y saltos). */
/** Fórmula legible: sin marcas de LaTeX (\[ \], \( \), $…$), con \times, \div, \frac y \text convertidos a símbolos. */
const unlatex = (c: string) => c
  .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1) ÷ ($2)').replace(/\\text\s*\{([^{}]*)\}/g, '$1')
  .replace(/\\times|\\cdot/g, '×').replace(/\\div/g, '÷').replace(/\\left|\\right/g, '').replace(/\\[[\]()]/g, '').replace(/\$/g, '');
const rawf = (c = '') => unlatex(c.replace(/<br\s*\/?>/gi, ' ')).replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();
const split = (l: string) => { let t = l.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|')) t = t.slice(0, -1); return t.split(/(?<!\\)\|/).map((c) => c.trim()); };
const isSep = (l = '') => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const perspOf = (kpi: string, strategy: string): Persp => {
  const test = (t: string): Persp | null => { const n = norm(t); return /ingres|presupuest|financ|costo|rentab|caja|fondos/.test(n) ? 'Financiera' : /program|oferta|matr|estudiant|cliente|egresad|aprendiz|satisfac|docente/.test(n) ? 'Clientes / Aprendizaje' : /acreditaci|proceso|hito|calidad|cumplimiento|eficien|gestion/.test(n) ? 'Procesos internos' : null; };
  return test(kpi) ?? test(strategy) ?? 'Procesos internos';
};

export function parseKpi(md: string): Kpi[] | null {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((l, i) => l.includes('|') && isSep(lines[i + 1]) && /kpi/i.test(l) && /f[oó]rmula/i.test(l));
  if (start < 0) return null;
  const head = split(lines[start]).map((h) => norm(plain(h)));
  const col = (re: RegExp) => head.findIndex((h) => re.test(h));
  const c = { id: col(/^id\b/), est: col(/estrategia/), kpi: col(/^kpi/), tipo: col(/tipo/), f: col(/formula/), src: col(/fuente/), fr: col(/frecuencia/), cur: col(/valor|linea base|actual/), goal: col(/meta/), role: col(/responsable/) };
  const out: Kpi[] = [];
  for (let j = start + 2; j < lines.length && lines[j].trim() && lines[j].includes('|'); j++) {
    const r = split(lines[j]);
    const g = (i: number) => (i >= 0 ? plain(r[i]) : '');
    const est = g(c.est), m = est.match(/^([A-Z]{2}\d)\s*[:.\-–]\s*(.*)$/);
    const goal = g(c.goal), gn = goal.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(?:\.\d+)?/);
    const kpiName = g(c.kpi);
    out.push({
      id: g(c.id) || `V${out.length + 1}`, fodaCode: m?.[1] ?? '', strategy: m ? m[2] : est, name: kpiName, tipo: g(c.tipo), formula: c.f >= 0 ? rawf(r[c.f]) : '', source: g(c.src), freq: g(c.fr), current: g(c.cur), goal, role: g(c.role),
      persp: perspOf(kpiName, est), goalNum: gn ? parseFloat(gn[0]) : null, goalUnit: /%/.test(goal) ? '%' : '#', goalWhen: goal.match(/(?:para|a|hasta|en)\s+((?:[a-záéíóú]+\.?\s+)?(?:de\s+)?20\d\d)/i)?.[1] ?? '', assumption: /supuesto/i.test(g(c.src) + ' ' + g(c.cur)),
    });
  }
  return out.length ? out : null;
}

/** Motor de simulación según la forma de la fórmula del KPI. */
export function simModel(k: Kpi): SimModel {
  const f = k.formula.replace(/\s+/g, ' ');
  const m = f.match(/\(\s*(.+?)\s*[\/÷]\s*(.+?)\s*\)\s*[*x×]\s*100/i);
  if (m) {
    const [, num, den] = m;
    const diff = num.replace(/^\(|\)$/g, '').split(/\s[−-]\s/);
    if (diff.length === 2 && diff[1].trim().toLowerCase() === den.replace(/^\(|\)$/g, '').trim().toLowerCase()) {
      const base = diff[1].trim().replace(/^./, (x) => x.toUpperCase());
      return { kind: 'growth', unit: '%', inputs: [{ key: 'a', label: diff[0].trim().replace(/^./, (x) => x.toUpperCase()) }, { key: 'b', label: base }], calc: (v) => (v.b ? ((v.a - v.b) / v.b) * 100 : null) };
    }
    const yrs = num.match(/(.*?)(20\d\d)\s*[-–]\s*(20\d\d)/);
    if (yrs) {
      const base = yrs[1].trim() || 'Valor';
      return { kind: 'growth', unit: '%', inputs: [{ key: 'a', label: `${base} ${yrs[2]}` }, { key: 'b', label: `${base} ${yrs[3]} (base)` }], calc: (v) => (v.b ? ((v.a - v.b) / v.b) * 100 : null) };
    }
    return { kind: 'ratio', unit: '%', inputs: [{ key: 'a', label: num }, { key: 'b', label: den }], calc: (v) => (v.b ? (v.a / v.b) * 100 : null) };
  }
  return { kind: 'count', unit: k.goalUnit, inputs: [{ key: 'a', label: f.replace(/^total de\s+/i, '').replace(/^./, (x) => x.toUpperCase()) || 'Valor actual' }], calc: (v) => v.a ?? null };
}
