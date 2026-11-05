/** Lectura de la sección «Tecnología digital»: tres matrices (tecnologías, justificación, costos) y sus referencias APA 7. */
export interface TecTable { head: string[]; rows: string[][] }
export interface TecSection { title: string; kind: 'tecnologias' | 'justificacion' | 'costos' | 'referencias' | 'otro'; table?: TecTable; notes: string[]; refs: string[] }

const split = (l: string) => { let t = l.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|')) t = t.slice(0, -1); return t.split(/(?<!\\)\|/).map((c) => c.trim()); };
const isSep = (l = '') => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');
const norm = (s: string) => s.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`#]/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const blankCell = (c = '') => /^[—–-]*$/.test(c.replace(/<br\s*\/?>/gi, '').replace(/[*_`\s]/g, ''));
/** Líneas de una celda (el agente separa los ítems con <br>). */
export const cellLines = (c = '') => c.split(/<br\s*\/?>/i).map((x) => x.replace(/\*\*/g, '').trim()).filter(Boolean);

const kindOf = (title: string, head: string[]): TecSection['kind'] => {
  const t = norm(title), h = head.map(norm).join(' ');
  if (/referencia/.test(t)) return 'referencias';
  if (/costo|presupuesto|financier/.test(t) || (/costo/.test(h) && /total|calculo/.test(h))) return 'costos';
  if (/justific/.test(t) || /justific/.test(h)) return 'justificacion';
  if (/tecnolog/.test(t) || /tecnolog/.test(h)) return 'tecnologias';
  return 'otro';
};

export function parseTecnologia(md: string): TecSection[] | null {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out: TecSection[] = [];
  const open = (title: string) => { out.push({ title, kind: kindOf(title, []), notes: [], refs: [] }); };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const h = l.match(/^#{2,4}\s+(.*)$/);
    if (h) { if (!/^tecnolog[ií]a digital$/i.test(norm(h[1]).replace(/\s+/g, ' ')) || out.length) open(h[1].trim()); continue; }
    if (!out.length) open('');
    const s = out[out.length - 1];
    if (l.includes('|') && isSep(lines[i + 1]) && !s.table) {
      const head = split(l);
      const rows: string[][] = [];
      let j = i + 2;
      for (; j < lines.length && lines[j].trim() && lines[j].includes('|'); j++) rows.push(split(lines[j]));
      s.table = { head, rows }; s.kind = kindOf(s.title, head); i = j - 1; continue;
    }
    const t = l.trim();
    if (!t) continue;
    if (s.kind === 'referencias' || /^referencia/i.test(norm(s.title))) { s.kind = 'referencias'; s.refs.push(t.replace(/^[-*]\s+/, '')); } else s.notes.push(t);
  }
  const secs = out.filter((s) => s.table || s.refs.length || s.notes.length);
  return secs.some((s) => s.table) ? secs : null;
}

/** Con empresa, misión y visión en las tres primeras columnas: se escriben en la primera fila y el resto va con «—» (la vista las fusiona). */
export const mergesIdentity = (t: TecTable) => t.head.length > 3 && /empresa|instituc/.test(norm(t.head[0])) && /mision/.test(norm(t.head[1])) && /vision/.test(norm(t.head[2])) && t.rows.length > 1 && t.rows.slice(1).every((r) => blankCell(r[0]) && blankCell(r[1]) && blankCell(r[2]));
