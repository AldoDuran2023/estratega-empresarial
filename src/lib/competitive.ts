/** Lectura de la tabla CPM (matriz de perfil competitivo) del Markdown del analista. */
export interface CpmFactor { name: string; weight: number; ratings: number[]; scores: number[] }
export interface Cpm { pre: string; post: string; entities: string[]; factors: CpmFactor[]; totals: number[]; notes: string[] }

const plain = (c = '') => c.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
const nums = (c = '') => (plain(c).replace(/(\d),(\d)/g, '$1.$2').match(/-?\d+(?:\.\d+)?/g) ?? []).map(parseFloat);
const split = (l: string) => { let t = l.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|')) t = t.slice(0, -1); return t.split(/(?<!\\)\|/).map((c) => c.trim()); };
const isSep = (l = '') => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');
const entityName = (h: string) => plain(h).replace(/\[[^\]]*\]/g, '').split(/[:(—–]|\s-\s/)[0].replace(/calificaci[oó]n.*|puntaje.*|pond.*|calif\.?/i, '').trim() || plain(h);

export function parseCpm(md: string): Cpm | null {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((l, i) => l.includes('|') && isSep(lines[i + 1]) && /factor/i.test(l) && /peso/i.test(l));
  if (start < 0) return null;
  const head = split(lines[start]);
  const rows: string[][] = [];
  let end = start + 2;
  for (; end < lines.length && lines[end].trim() && lines[end].includes('|'); end++) rows.push(split(lines[end]));
  /* La fila de totales a veces llega como una tabla aparte, tras una línea en blanco. */
  let k = end;
  while (k < lines.length && !lines[k].trim()) k++;
  if (k > end && k < lines.length && lines[k].trim().startsWith('|') && /^\|\s*[*_]*\s*totales?\b/i.test(lines[k].trim())) { for (; k < lines.length && lines[k].trim().startsWith('|'); k++) if (!isSep(lines[k])) rows.push(split(lines[k])); end = k; }
  const dataCols = head.length - 2;
  const hasCal = head.slice(2).some((h) => /calif/i.test(h) && !/pond|punt/i.test(h)), hasPon = head.slice(2).some((h) => /pond|punt/i.test(h) && !/calif/i.test(h));
  const paired = hasCal && hasPon && dataCols % 2 === 0 && head.slice(2).filter((h) => /calif/i.test(h)).length === dataCols / 2;
  const groups: number[][] = [];
  if (paired) for (let c = 2; c < head.length; c += 2) groups.push([c, c + 1]); else for (let c = 2; c < head.length; c++) groups.push([c]);
  /* Columnas de texto libre (observaciones, ventajas y brechas…): sus celdas no son calificaciones. */
  const numericCell = (c = '') => plain(c).replace(/\[[^\]]*\]/g, '').replace(/[\d.,/()\s=×x+–—;-]/g, '').length <= 3;
  const dataRows = rows.filter((r) => !/total/i.test(plain(r[0])) && plain(r[0]));
  const noteGroups = groups.filter((g) => dataRows.length ? dataRows.filter((r) => g.every((c) => numericCell(r[c]))).length < dataRows.length / 2 : /observ|ventaja|brecha|an[aá]lisis|comentario|nota|justific/i.test(head[g[0]]));
  const sumNotes: string[] = [], rowNotes: string[] = [];
  noteGroups.forEach((g) => rows.forEach((r) => { const t = (r[g[0]] ?? '').replace(/[*_`]/g, '').trim(); if (t && !numericCell(t)) (/total/i.test(plain(r[0])) ? sumNotes : rowNotes).push(/total/i.test(plain(r[0])) ? t : `${plain(r[0])}: ${t}`); }));
  /* La observación de la fila de totales resume las ventajas y brechas; las de cada factor solo se usan si no hay resumen. */
  const notes = sumNotes.length ? sumNotes : rowNotes;
  const keep = groups.filter((g) => !noteGroups.includes(g));
  groups.length = 0; groups.push(...keep);
  const entities = groups.map((g) => entityName(head[g[0]]));
  const totRow = rows.find((r) => /total/i.test(plain(r[0])));
  const factors: CpmFactor[] = rows.filter((r) => r !== totRow && plain(r[0])).map((r) => {
    const w0 = nums(r[1])[0] ?? 0; const weight = w0 > 1 ? w0 / 100 : w0;
    const ratings: number[] = [], scores: number[] = [];
    groups.forEach((g) => {
      const ns = g.flatMap((c) => nums(r[c]));
      const rating = ns.find((n) => Number.isInteger(n) && n >= 1 && n <= 4) ?? ns[0] ?? 0;
      ratings.push(rating); scores.push(ns.find((n) => n !== rating) ?? rating * weight);
    });
    return { name: plain(r[0]), weight, ratings, scores };
  }).filter((f) => f.weight > 0 && f.ratings.some((x) => x > 0));
  if (factors.length < 3 || !entities.length) return null;
  const totals = groups.map((g, j) => { const t = totRow ? g.flatMap((c) => nums(totRow[c])).filter((n) => n !== 1 || g.length > 1).pop() : undefined; return t ?? factors.reduce((s, f) => s + f.scores[j], 0); });
  const pre = lines.slice(0, start).join('\n').replace(/^\s*#{1,6}\s[^\n]*\n?/m, '').trim();
  return { pre, post: lines.slice(end).join('\n').trim(), entities, factors, totals, notes };
}

/** Viñetas de la lectura final: posición, ventajas y brechas (admite «Ventajas:» con sub-viñetas debajo). */
export function parseReading(post: string) {
  const out = { pos: [] as string[], adv: [] as string[], gap: [] as string[], rest: [] as string[] };
  const bucket = (head: string) => (/posici/.test(head) ? out.pos : /ventaja|fortaleza/.test(head) ? out.adv : /brecha|debilidad|d[eé]ficit/.test(head) ? out.gap : null);
  let cur: string[] | null = null;
  post.split('\n').forEach((l) => {
    const m = l.match(/^(\s*)(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (!m) { if (l.trim() && !/^#{1,6}\s/.test(l) && !/^\s*\|/.test(l) && !/^\s*-{3,}\s*$/.test(l)) out.rest.push(l); return; }
    const t = m[2].trim(), head = plain(t).slice(0, 45).toLowerCase(), indent = m[1].length;
    const b = bucket(head);
    if (b && (indent === 0 || !cur)) {
      /* «Ventajas competitivas:» sin más texto abre un grupo; con texto (o «Posición: Líder») es una viñeta completa. */
      const body = t.replace(/^\*{0,2}[^:*]{2,40}:\*{0,2}\s*/, '').trim();
      if (!body || /^\*{0,2}[^:]{2,40}:\*{0,2}$/.test(t)) cur = b; else { b.push(t); cur = b === out.pos ? null : b; }
      return;
    }
    (cur && indent > 0 ? cur : cur && !b && indent === 0 ? (cur = null, out.rest) : out.rest).push(t);
  });
  return out;
}

const NEG = /dependencia|concentraci|d[eé]ficit|brecha|d[eé]bil|limitad|bajo|baja\b|riesgo|falta|escas|vulnerab|rezago|menor\b|no cuenta|sin\s/i;
/** Separa las observaciones de la tabla en frases y las reparte entre ventajas y brechas (por etiqueta o por palabras clave). */
export function classifyNotes(notes: string[]) {
  const adv: string[] = [], gap: string[] = [];
  notes.flatMap((n) => n.split(/<br\s*\/?>|\n/i)).flatMap((n) => n.split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/)).map((t) => t.trim()).filter((t) => t.length > 3).forEach((t) => {
    const lab = t.match(/^(ventajas?|fortalezas?|brechas?|debilidades?)\s*[:\-–]\s*(.*)$/i);
    const body = (lab ? lab[2] : t).replace(/^[-*•]\s*/, '');
    (lab ? /^(brecha|debilidad)/i.test(lab[1]) : NEG.test(t) && !/liderazgo|amplio|fuerte|s[oó]lid/i.test(t.slice(0, 25))) ? gap.push(body) : adv.push(body);
  });
  return { adv, gap };
}
