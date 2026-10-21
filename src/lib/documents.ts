/** Utilidades para extraer secciones del informe en Markdown. */

/** Bloque de un encabezado (`##`–`####`) cuyo texto cumple `re`, hasta el siguiente encabezado de su mismo nivel o superior. */
export function extractBlock(md: string, re: RegExp): string {
  const lines = md.split('\n');
  const at = lines.findIndex((l) => /^#{2,4}\s/.test(l) && re.test(l.replace(/^#+\s+/, '').replace(/[*_`]/g, '').replace(/^\d+[.)]\s*/, '').trim()));
  if (at < 0) return '';
  const level = lines[at].match(/^#+/)![0].length;
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) { const m = lines[i].match(/^(#+)\s/); if (m && m[1].length <= level) { end = i; break; } }
  return lines.slice(at, end).join('\n').trim();
}
