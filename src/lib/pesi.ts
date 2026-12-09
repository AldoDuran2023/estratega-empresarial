/** Lectura y orden del documento PESI: capítulos de la guía (I–IV), cierre, referencias unificadas y tablas concisas en formato APA 7. */

export interface PSec { n: string; title: string; body: string }
export interface PGroup { id: string; label: string; items: number[] }

const BRK = /^###\s+(?:\d+(?:\.\d+)*[.)]?|[–-])\s/;

/** Parte `## Título\n\n### n. Sección…` en secciones. Los `###` internos de una sección (p. ej. «### Misión») no parten el documento. */
export function splitPesi(md: string): PSec[] {
  const parts: string[] = [];
  let cur: string[] = [];
  let fence = false;
  for (const l of md.split('\n')) {
    if (/^\s*```/.test(l)) fence = !fence;
    if (!fence && BRK.test(l) && cur.length) { parts.push(cur.join('\n')); cur = []; }
    cur.push(l);
  }
  parts.push(cur.join('\n'));
  return parts.filter((p) => BRK.test(p.split('\n')[0])).map((p): PSec => {
    const [first, ...rest] = p.split('\n');
    const heading = first.replace(/^###\s+/, '').replace(/\*\*/g, '').trim();
    const m = heading.match(/^(\d+(?:\.\d+)*)[.)]?\s+(.*)$/);
    return { n: m?.[1] ?? '', title: (m ? m[2] : heading.replace(/^[–-]\s+/, '')).trim(), body: rest.join('\n').trim() };
  });
}

export const CHAPTERS: Record<string, string> = {
  '1': 'Organización y estrategia empresarial',
  '2': 'Diagnóstico y estrategias de S/TD',
  '3': 'Arquitectura de S/TD',
  '4': 'Implementación y seguimiento',
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

/** Agrupa las secciones: resumen, capítulos I–IV (por la primera cifra del número) y cierre (conclusiones, recomendaciones y referencias). */
export function groupSections(secs: PSec[], flat = false): PGroup[] {
  if (flat) return [{ id: 'all', label: 'Secciones', items: secs.map((_, i) => i) }];
  const g: PGroup[] = [];
  const get = (id: string, label: string) => { let x = g.find((k) => k.id === id); if (!x) { x = { id, label, items: [] }; g.push(x); } return x; };
  secs.forEach((s, i) => {
    const ch = s.n.match(/^(\d+)/)?.[1];
    if (ch) get(`c${ch}`, `${ROMAN[+ch] ?? ch} · ${CHAPTERS[ch] ?? 'Capítulo ' + ch}`).items.push(i);
    else if (/resumen/i.test(s.title) && i === 0) get('res', 'Resumen ejecutivo').items.push(i);
    else get('fin', 'Cierre').items.push(i);
  });
  return g.sort((a, b) => (a.id === 'res' ? -1 : b.id === 'res' ? 1 : a.id === 'fin' ? 1 : b.id === 'fin' ? -1 : a.id.localeCompare(b.id)));
}

const isRefLine = (l: string) => /\(\s*(?:\d{4}|s\.\s?f\.)[^)]*\)/.test(l);
const HEAD = /^(?:#{1,6}\s+)/;
const REFHEAD = /^(?:#{1,6}\s+)?\*{0,2}\s*(?:referencias?|fuentes|bibliograf[ií]a)\b[^|]*?\*{0,2}\s*:?\s*$/i;
const SUMHEAD = /^#{3,4}\s+resumen\b.*$/i;
const CLOSEHEAD = /^#{3,4}\s+(?:conclusiones|recomendaciones)\b.*$/i;
const plano = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export interface Tidy { body: string; lead: string; refs: string[] }

/**
 * Limpia una sección: las referencias sueltas se llevan al final del documento, el «Resumen» interno sube al comienzo
 * y las «Conclusiones/Recomendaciones» internas se omiten cuando el documento ya las trae como capítulos de cierre.
 */
export function tidy(body: string, hasClosing: boolean): Tidy {
  const lines = body.split('\n');
  const out: string[] = [], refs: string[] = [], lead: string[] = [];
  let mode: '' | 'refs' | 'sum' | 'drop' = '';
  let fence = false;
  for (const l of lines) {
    if (/^\s*```/.test(l)) fence = !fence;
    if (!fence) {
      if (REFHEAD.test(l.trim())) { mode = 'refs'; continue; }
      if (SUMHEAD.test(l.trim())) { mode = 'sum'; continue; }
      if (hasClosing && CLOSEHEAD.test(l.trim())) { mode = 'drop'; continue; }
      if (mode && (HEAD.test(l) || /^\*\*[^*]+\*\*\s*$/.test(l.trim()))) mode = '';
    }
    if (mode === 'refs') { const t = l.trim().replace(/^[-*]\s+/, ''); if (isRefLine(t)) refs.push(t); continue; }
    if (mode === 'sum') { lead.push(l); continue; }
    if (mode === 'drop') continue;
    out.push(l);
  }
  return { body: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), lead: lead.join('\n').trim(), refs };
}

/** Lista única de referencias APA 7: sin repetidas, sin «Dato no disponible», en orden alfabético. */
export function mergeRefs(all: string[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of all) {
    const line = raw.trim().replace(/^[-*]\s+/, '');
    if (!line || !isRefLine(line) || /dato no disponible\.?\*?\s*$/i.test(line)) continue;
    const k = plano(line);
    if (seen.has(k)) continue;
    seen.add(k);
    list.push(line);
  }
  for (let i = list.length - 1; i >= 0; i--) { const a = plano(list[i]); if (list.some((o, j) => j !== i && plano(o).length > a.length && plano(o).startsWith(a))) list.splice(i, 1); }
  return list.sort((a, b) => a.replace(/[*_`]/g, '').localeCompare(b.replace(/[*_`]/g, ''), 'es'));
}

/* ------------------------------------------------------------------ segmentos del cuerpo */
export type Seg = { k: 'md'; text: string } | { k: 'tbl'; head: string[]; rows: string[][]; title: string; note: boolean } | { k: 'mer'; code: string };

const ND = /^\s*(?:dato no disponible|sin dato|no disponible|—|–|-)\.?\s*$/i;
const cell = (s: string) => s.replace(/^\s+|\s+$/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n');
/** Encabezados breves (APA: sin indicaciones entre paréntesis ni ejemplos). */
export const shortHead = (h: string) => { const s = h.replace(/\s*\([^)]*\)/g, '').replace(/\s*,\s*p\.\s*ej\..*$/i, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(); return s || h; };

function toTable(block: string[], title: string): Seg | null {
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell);
  if (block.length < 3) return null;
  let head = cells(block[0]);
  let rows = block.slice(2).map(cells).filter((r) => r.some(Boolean));
  if (!rows.length) return null;
  rows = rows.map((r) => head.map((_, i) => r[i] ?? ''));
  let note = false;
  /* Se omiten las columnas vacías o sin dato en todas las filas. */
  const keep = head.map((_, i) => rows.some((r) => !ND.test(r[i])) || i === 0);
  head = head.filter((_, i) => keep[i]).map(shortHead);
  rows = rows.map((r) => r.filter((_, i) => keep[i]).map((c) => {
    if (/^\s*(?:dato no disponible|sin dato|no disponible)\.?\s*$/i.test(c)) { note = true; return '—'; }
    if (/dato no disponible/i.test(c)) { note = true; return c.replace(/dato no disponible/gi, 'sin dato'); }
    return c;
  }));
  return { k: 'tbl', head, rows, title, note };
}

/** Divide el cuerpo en texto, tablas y diagramas Mermaid. `title` de cada tabla = último encabezado previo (sin «Matriz n.»). */
export function segments(body: string, fallback: string): Seg[] {
  const out: Seg[] = [];
  const lines = body.split('\n');
  let buf: string[] = [];
  let title = fallback;
  const flush = () => { const t = buf.join('\n').trim(); if (t) out.push({ k: 'md', text: t }); buf = []; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const h = l.match(/^#{3,6}\s+(.*)$/) ?? l.match(/^\*\*([^*|]+)\*\*\s*$/);
    if (h) title = h[1].replace(/^(?:matriz|tabla)\s+\d+[.:]?\s*/i, '').replace(/\*\*/g, '').trim() || fallback;
    if (/^\s*```mermaid/.test(l)) {
      const j = lines.findIndex((x, k) => k > i && /^\s*```\s*$/.test(x));
      const end = j < 0 ? lines.length : j;
      flush(); out.push({ k: 'mer', code: lines.slice(i + 1, end).join('\n') }); i = end; continue;
    }
    if (/^\s*\|/.test(l)) {
      let j = i; while (j < lines.length && /^\s*\|/.test(lines[j])) j++;
      const t = toTable(lines.slice(i, j), title);
      if (t) {
        /* El encabezado que precede a la tabla pasa a ser su título («Tabla n» + título): no se repite como encabezado. */
        let k = buf.length - 1; while (k >= 0 && !buf[k].trim()) k--;
        if (k >= 0 && /^(#{3,6}\s|\*\*[^*|]+\*\*\s*$)/.test(buf[k])) buf.splice(k);
        flush(); out.push(t); i = j - 1; continue;
      }
    }
    buf.push(l);
  }
  flush();
  return out;
}

export const readMin = (s: string) => Math.max(1, Math.round(s.split(/\s+/).filter(Boolean).length / 200));
