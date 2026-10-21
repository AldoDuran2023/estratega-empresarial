/** Lectura del análisis BCG del Markdown del analista: tabla de unidades, notas y dictamen. */
export type BcgQuad = 'E' | 'I' | 'V' | 'P';
export interface BcgRow { name: string; ingresos: string; crecimiento: string; cuota: string; cuadrante: string; estrategia: string; q: BcgQuad | '' }
export interface Bcg { rows: BcgRow[]; note: string; verdict: string[]; grid: boolean }

const plain = (c = '') => c.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
const split = (l: string) => { let t = l.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|')) t = t.slice(0, -1); return t.split(/(?<!\\)\|/).map((c) => c.trim()); };
const isSep = (l = '') => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const quadOf = (t: string): BcgQuad | '' => { const x = norm(t); return /estrella/.test(x) ? 'E' : /interrog|dilema|incognita|signo/.test(x) ? 'I' : /vaca/.test(x) ? 'V' : /perro|lastre/.test(x) ? 'P' : ''; };

export function parseBcg(md: string): Bcg | null {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const tables: { start: number; end: number; rows: string[][] }[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('|') && isSep(lines[i + 1])) {
      const rows = [split(lines[i])]; let j = i + 2;
      for (; j < lines.length && lines[j].trim() && lines[j].includes('|'); j++) rows.push(split(lines[j]));
      tables.push({ start: i, end: j, rows }); i = j - 1;
    }
  }
  const unitT = tables.find((t) => t.rows[0].some((h) => /cuadrante/i.test(norm(h))) && t.rows[0].some((h) => /unidad/i.test(norm(h))));
  if (!unitT) return null;
  const h = unitT.rows[0].map((x) => norm(plain(x)));
  const col = (re: RegExp) => h.findIndex((x) => re.test(x));
  const cU = Math.max(0, col(/unidad/)), cI = col(/ingres/), cC = col(/crecim/), cK = col(/cuota/), cQ = col(/cuadrante/), cS = col(/estrategia/);
  const get = (r: string[], c: number) => (c >= 0 ? plain(r[c]) : '');
  const rows: BcgRow[] = unitT.rows.slice(1).filter((r) => plain(r[cU])).map((r) => ({ name: get(r, cU), ingresos: get(r, cI), crecimiento: get(r, cC), cuota: get(r, cK), cuadrante: get(r, cQ), estrategia: get(r, cS), q: quadOf(get(r, cQ)) }));
  if (!rows.length) return null;
  const grid = tables.some((t) => t !== unitT);
  const gridT = tables.find((t) => t !== unitT);
  const before: string[] = [], after: string[] = [];
  lines.forEach((l, i) => {
    const t = l.trim();
    if (!t || t.includes('|') || /^#{1,6}\s/.test(t) || /^-{3,}$/.test(t)) return;
    ((gridT ? i > gridT.end : i > unitT.end) ? after : before).push(plain(t.replace(/^[-*•]\s+/, '')));
  });
  return { rows, note: before.join(' '), verdict: after, grid };
}
