/**
 * Mueve las fuentes y referencias del informe al final, bajo un único encabezado "Referencias".
 *
 * El agente suele ponerlas al inicio ("Perfil y fuentes") o entre las secciones. Aquí se detectan:
 *  - secciones cuyo encabezado es de fuentes/referencias (se mueven completas);
 *  - encabezados mixtos como "Perfil y fuentes" (se queda "Perfil" y se extrae el bloque de fuentes);
 *  - bloques con una etiqueta "Fuentes:" / "**Referencias**" dentro de una sección.
 * Las columnas "Fuente" de las tablas son evidencia de cada fila y no se tocan.
 */
const SRC = /(fuentes?|referencias?|bibliograf[ií]a)/i;
const HEAD = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const ONLY_SRC = /^(?:\d+[.)]\s*|[A-Z][.)]\s*)?(?:fuentes?|referencias?|bibliograf[ií]a)(?:\s+(?:consultadas?|utilizadas?|del dossier|y referencias?|y notas?|bibliogr[aá]ficas?))*\s*:?\s*$/i;
const LABEL = /^\s*(?:[-*]\s+)?(?:\*\*|__)?\s*(?:fuentes?|referencias?|bibliograf[ií]a)(?:\s+[\wáéíóúñ ]{0,30})?\s*:?\s*(?:\*\*|__)?\s*:?\s*$/i;
const INLINE = /^\s*(?:\*\*|__)?\s*(?:fuentes?|referencias?)\s*(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(\S.*)$/i;
const LIST = /^\s*([-*+]|\d+[.)])\s/;
const BOLD_LABEL = /^\s*(?:\*\*|__)[^*_\n]{1,60}(?:\*\*|__)\s*:?\s*$/;

/** Informes nuevos: cada documento trae su sección numerada («### 12. Referencias»), que se deja donde está. */
const NUMBERED_REFS = /^#{2,4}\s+\d+[.)]\s*(?:fuentes?|referencias?|bibliograf[ií]a)\s*$/im;

export function moveReferencesToEnd(md: string): string {
  if (NUMBERED_REFS.test(md)) return md;
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const isHeading = (l: string, fence: boolean) => !fence && HEAD.test(l);

  /* 1) Secciones completas de fuentes. */
  const kept: string[] = [];
  const refs: string[][] = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*```/.test(l)) fence = !fence;
    const m = isHeading(l, fence) ? l.match(HEAD) : null;
    if (m && ONLY_SRC.test(m[2].replace(/[*_`]/g, '').trim())) {
      const level = m[1].length;
      const block: string[] = [];
      let f = false, j = i + 1;
      for (; j < lines.length; j++) {
        if (/^\s*```/.test(lines[j])) f = !f;
        const h = !f && lines[j].match(HEAD);
        if (h && h[1].length <= level) break;
        block.push(lines[j]);
      }
      refs.push(block);
      i = j - 1;
      continue;
    }
    kept.push(l);
  }

  /* 2) Encabezados mixtos ("Perfil y fuentes") y 3) bloques con etiqueta "Fuentes:". */
  const out: string[] = [];
  fence = false;
  let inSection = false;
  for (let i = 0; i < kept.length; i++) {
    const l = kept[i];
    if (/^\s*```/.test(l)) fence = !fence;
    const m = isHeading(l, fence) ? l.match(HEAD) : null;
    if (m) {
      inSection = true;
      const text = m[2].replace(/[*_`]/g, '');
      if (SRC.test(text) && text.trim().split(/\s+/).length > 1) {
        const clean = m[2].replace(/\s*(?:,|y|e|&)\s*(?:fuentes?|referencias?|bibliograf[ií]a)\b/i, '').replace(/\b(?:fuentes?|referencias?)\s*(?:y|e|&)\s*/i, '').trim();
        out.push(`${m[1]} ${clean || m[2]}`);
        continue;
      }
    }
    const inl = inSection && !fence ? l.match(INLINE) : null;
    if (inl && !LABEL.test(l)) { refs.push([LIST.test(inl[1]) ? inl[1] : `- ${inl[1]}`]); continue; }
    if (inSection && !fence && LABEL.test(l)) {
      const block: string[] = [];
      let j = i + 1;
      for (; j < kept.length; j++) {
        if (HEAD.test(kept[j]) || BOLD_LABEL.test(kept[j]) || (kept[j].trim() === '' && kept[j + 1] !== undefined && !/^\s*([-*+]|\d+[.)])\s|^\s{2,}\S/.test(kept[j + 1] ?? '') && block.some((b) => b.trim()))) break;
        block.push(kept[j]);
      }
      if (block.some((b) => b.trim())) { refs.push(block); i = j - 1; continue; }
    }
    out.push(l);
  }

  const items = refs.map((b) => b.join('\n').trim()).filter(Boolean);
  if (!items.length) return md;
  const seen = new Set<string>();
  const merged = items.join('\n\n').split('\n').filter((l) => {
    const k = l.trim().replace(/^(?:[-*+]|\d+[.)])\s+/, '').replace(/[\s*_`]+/g, ' ').replace(/[.\s]+$/, '').toLowerCase();
    if (!k) return true;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).join('\n').replace(/\n{3,}/g, '\n\n').split('\n').filter((l, i, a) => l.trim() || !(LIST.test(a[i - 1] ?? '') && LIST.test(a[i + 1] ?? ''))).join('\n').trim();
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n\n## Referencias\n\n${merged}\n`;
}
