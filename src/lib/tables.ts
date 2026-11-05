/** Cuenta las celdas de una fila de tabla GFM (sin los pipes de los bordes ni los escapados `\|`). */
const cellCount = (l: string) => {
  let s = l.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).length;
};
const isSep = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');
const isRow = (l: string) => l.trim().startsWith('|');

/**
 * El agente a veces escribe tablas cuya fila separadora (|---|---|) o cuyas filas no tienen tantas columnas como el encabezado.
 * GFM las descarta y se ven como texto con barras. Se reparan: el separador toma el ancho del encabezado y las filas se rellenan.
 * Si una fila trae más celdas que el encabezado se ensancha el encabezado, para no perder datos.
 */
export function normalizeTables(md: string): string {
  if (!md.includes('|')) return md;
  const lines = md.split('\n');
  const out: string[] = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*```/.test(l)) fence = !fence;
    if (fence || !isRow(l) || i + 1 >= lines.length || !isSep(lines[i + 1])) { out.push(l); continue; }
    let j = i + 2;
    while (j < lines.length && isRow(lines[j]) && !isSep(lines[j])) j++;
    const body = lines.slice(i + 2, j);
    const cols = Math.max(cellCount(l), ...body.map(cellCount));
    const pad = (row: string) => {
      const n = cellCount(row);
      if (n >= cols) return row;
      let s = row.trimEnd();
      if (!s.endsWith('|') || s.endsWith('\\|')) s += ' |';
      return s + ' |'.repeat(cols - n);
    };
    /* La tabla necesita una línea en blanco antes del encabezado; si no, el título que la antecede se la come y todo queda como texto. */
    if (out.length && out[out.length - 1].trim() && !isRow(out[out.length - 1])) out.push('');
    out.push(pad(l), `|${' --- |'.repeat(cols)}`, ...body.map(pad));
    i = j - 1;
  }
  return out.join('\n');
}
