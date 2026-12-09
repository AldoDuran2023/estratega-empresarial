/** Utilidades de texto y de disposición para los diagramas UML generados a partir de las tablas. */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'con', 'en', 'para', 'a', 'al', 'un', 'una', 'o', 'por', 'su', 'sus', 'se', 'es']);
export function toks(s: string): string[] {
  return norm(s).replace(/\(.*?\)/g, ' ').split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map((w) => (/.{3,}(?:les|res|nes|des)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w));
}
/** Índice del nombre que mejor corresponde a `piece` (uno contiene las palabras del otro); -1 si ninguno. */
export function best(piece: string, names: string[]): number {
  const A = new Set(toks(piece));
  if (!A.size) return -1;
  let bi = -1, bs = 0;
  names.forEach((n, i) => {
    const B = new Set(toks(n));
    if (!B.size) return;
    let inter = 0; A.forEach((t) => B.has(t) && inter++);
    if (inter !== A.size && inter !== B.size) return;
    const sc = inter / Math.max(A.size, B.size);
    if (sc > bs) { bs = sc; bi = i; }
  });
  return bi;
}
export function wrap(text: string, max: number, lines: number): string[] {
  const out: string[] = []; let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if ((cur + ' ' + w).trim().length <= max) cur = (cur + ' ' + w).trim();
    else { if (cur) out.push(cur); cur = w; }
  }
  if (cur) out.push(cur);
  if (out.length > lines) { const k = out.slice(0, lines); k[lines - 1] = k[lines - 1].slice(0, max - 1).replace(/[\s,;:.]+$/, '') + '…'; return k; }
  return out;
}
export const cut = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1).replace(/[\s,;:.]+$/, '') + '…' : s);

/** Nivel de cada nodo = camino más largo desde una fuente (los ciclos se cortan). */
export function levelsOf(n: number, edges: [number, number][]): number[] {
  const lv = new Array(n).fill(0);
  for (let k = 0; k < n; k++) {
    let ch = false;
    for (const [a, b] of edges) if (lv[b] < lv[a] + 1 && lv[a] + 1 < n) { lv[b] = lv[a] + 1; ch = true; }
    if (!ch) break;
  }
  const u = [...new Set(lv)].sort((a, b) => a - b);
  return lv.map((v) => u.indexOf(v));
}

export type Box = { x: number; y: number; w: number; h: number };
/** Reparte los nodos en columnas por nivel, ordenándolos por la media de sus vecinos para cruzar menos líneas. */
export function layoutColumns(o: { level: number[]; w: number[]; h: number[]; adj: number[][]; gx: number; gy: number; pad: number; top?: number }) {
  const n = o.level.length, L = n ? Math.max(...o.level) + 1 : 0;
  const cols: number[][] = Array.from({ length: L }, () => []);
  o.level.forEach((l, i) => cols[l].push(i));
  const y = new Array(n).fill(0);
  const place = () => cols.forEach((c) => { let acc = 0; c.forEach((i) => { y[i] = acc; acc += o.h[i] + o.gy; }); });
  place();
  for (let s = 0; s < 3; s++) {
    for (let l = 0; l < L; l++) {
      const key = new Map(cols[l].map((i) => { const nb = o.adj[i].filter((j) => o.level[j] !== l); return [i, nb.length ? nb.reduce((a, j) => a + y[j] + o.h[j] / 2, 0) / nb.length : y[i] + o.h[i] / 2] as const; }));
      cols[l].sort((a, b) => key.get(a)! - key.get(b)!);
      place();
    }
  }
  const colH = cols.map((c) => c.reduce((a, i) => a + o.h[i] + o.gy, -o.gy));
  const H = Math.max(0, ...colH);
  cols.forEach((c, l) => { const off = (H - colH[l]) / 2; c.forEach((i) => (y[i] += off)); });
  const colW = cols.map((c) => Math.max(0, ...c.map((i) => o.w[i])));
  const colX: number[] = []; let x = o.pad;
  colW.forEach((w, l) => { colX[l] = x; x += w + o.gx; });
  const top = o.top ?? 0;
  return { x: o.level.map((l, i) => colX[l] + (colW[l] - o.w[i]) / 2), y: y.map((v) => v + o.pad + top), W: x - o.gx + o.pad, H: H + 2 * o.pad + top, colX, colW };
}

/** Trazo entre dos cajas (de borde a borde) y punto medio para la etiqueta. */
export function edgePath(a: Box, b: Box) {
  if (b.x >= a.x + a.w - 1) {
    const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2, dx = Math.max(22, (x2 - x1) / 2);
    return { d: `M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
  }
  if (a.x >= b.x + b.w - 1) {
    const x1 = a.x, y1 = a.y + a.h / 2, x2 = b.x + b.w, y2 = b.y + b.h / 2, dx = Math.max(22, (x1 - x2) / 2);
    return { d: `M${x1} ${y1}C${x1 - dx} ${y1} ${x2 + dx} ${y2} ${x2} ${y2}`, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
  }
  const down = b.y > a.y, x1 = a.x + a.w / 2, y1 = down ? a.y + a.h : a.y, x2 = b.x + b.w / 2, y2 = down ? b.y : b.y + b.h;
  return { d: `M${x1} ${y1}L${x2} ${y2}`, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
}
