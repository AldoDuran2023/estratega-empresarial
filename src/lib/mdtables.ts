/** Utilidades para leer las tablas Markdown de las secciones del agente. */
export const clean = (s = '') => s.replace(/<br\s*\/?>/gi, ' ').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim();
export const noData = (s = '') => /^dato no disponible|^sin dato|^no disponible$/i.test(clean(s));

export type Table = { head: string[]; rows: string[][] };
export function parseTable(block: string): Table | null {
  const lines = block.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('|'));
  if (lines.length < 3) return null;
  const cells = (l: string) => l.replace(/^\||\|$/g, '').split('|').map(clean);
  const head = cells(lines[0]);
  const rows = lines.slice(2).map(cells).filter((r) => r.some(Boolean));
  return rows.length ? { head, rows } : null;
}

/** Divide por encabezados «###»: título y cuerpo de cada subsección. */
export function subsections(md: string): { title: string; body: string }[] {
  return md.split(/^###\s+/m).slice(1).map((p) => { const nl = p.indexOf('\n'); return { title: clean(p.slice(0, nl < 0 ? p.length : nl)), body: nl < 0 ? '' : p.slice(nl + 1) }; });
}
