/** Lectura de la lista de referencias APA 7 de la pestaña «Fuentes». */
export interface Ref { raw: string; plain: string; author: string; year: string; title: string; url: string; tags: string[]; group: 'estado' | 'organismos' | 'academico' | 'prensa' | 'otros' }
export interface Refs { items: Ref[]; notes: string[] }

const strip = (s: string) => s.replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
/** Clasifica la fuente por el tipo de institución (autor o dominio), válido para cualquier sector. */
export function groupOf(author: string, url = ''): Ref['group'] {
  const a = author.toLowerCase(), u = url.toLowerCase();
  if (/(^|\/\/)([^/]*\.)?(gob|gov|mil)\.[a-z.]+(\/|$)/.test(u) || /\b(ministerio|superintendencia|banco central|instituto nacional|congreso|gobierno|municipalidad|presidencia|poder judicial|defensor[ií]a|sunat|sunarp|indecopi|osce|inei|bcrp|sbs|smv|osinergmin|ositran|sunass|mef|produce|mtc)\b/.test(a)) return 'estado';
  if (/\.(edu|ac)(\.[a-z]{2})?(\/|$)|universidad|university|instituto|escuela|colegio|facultad|repositorio|revista|journal|scielo|sunedu|concytec|research/.test(a + ' ' + u)) return 'academico';
  if (/banco mundial|world bank|fondo monetario|fmi|imf|oecd|ocde|cepal|eclac|naciones unidas|onu|bid\b|banco interamericano|oit|ilo\b|omc|wto|oms|who\b|fao|c[aá]mara|gremio|asociaci[oó]n|confederaci[oó]n|sociedad nacional|federaci[oó]n|consejo/.test(a)) return 'organismos';
  if (/diario|gesti[oó]n|el comercio|la rep[uú]blica|rpp|andina|infobae|reuters|bloomberg|forbes|semana econ|expreso|per[uú]\s?21|america economia|news|times|prensa|peri[oó]dico|televisi[oó]n|radio/.test(a + ' ' + u.replace(/^https?:\/\/(www\.)?/, ''))) return 'prensa';
  return 'otros';
}

export function parseRefs(md: string): Refs | null {
  const items: Ref[] = [], notes: string[] = [];
  md.replace(/\r\n?/g, '\n').split(/\n{2,}/).forEach((blk) => {
    const t = blk.trim();
    if (!t || /^#{1,6}\s/.test(t)) return;
    if (t.startsWith('>')) { notes.push(strip(t.replace(/^>\s*/gm, ''))); return; }
    if (!/\(\s*(?:\d{4}|s\.\s?f\.)[^)]*\)/.test(t)) return;
    const url = t.match(/https?:\/\/[^\s)>\]]+/)?.[0]?.replace(/[.,;]+$/, '') ?? '';
    const plain = strip(url ? t.replace(url, '') : t).replace(/\s+\.$/, '.');
    const m = plain.match(/^(.*?)\.\s*\(([^)]*)\)\./);
    const author = (m?.[1] ?? plain.split('. (')[0]).trim(), year = (m?.[2] ?? '').trim();
    const title = t.match(/\*([^*]+)\*/)?.[1]?.trim() ?? plain.replace(/^.*?\)\.\s*/, '').split(/\.\s/)[0];
    const tags: string[] = [];
    if (/\[nota informativa\]/i.test(t)) tags.push('Nota informativa');
    if (/\[nivel 3[^\]]*\]/i.test(t)) tags.push('Nivel 3: referencial');
    if (url) tags.push('Enlace directo');
    if (/s\.\s?f\./i.test(year)) tags.push('Sin fecha');
    items.push({ raw: t, plain, author, year, title, url, tags, group: groupOf(author, url) });
  });
  return items.length ? { items, notes } : null;
}

const key = (r: Ref, i: number) => `${r.author.split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, '')}${(r.year.match(/\d{4}/) ?? ['sf'])[0]}${String.fromCharCode(97 + (i % 26))}`;
export const toBibtex = (items: Ref[]) => items.map((r, i) => `@misc{${key(r, i)},\n  author = {${r.author}},\n  year = {${r.year.replace(/,.*$/, '')}},\n  title = {${r.title}},${r.url ? `\n  url = {${r.url}},` : ''}\n  note = {${r.plain.replace(/[{}]/g, '')}}\n}`).join('\n\n');
export const toRis = (items: Ref[]) => items.map((r) => ['TY  - ELEC', `AU  - ${r.author}`, `PY  - ${(r.year.match(/\d{4}/) ?? [''])[0]}`, `TI  - ${r.title}`, r.url && `UR  - ${r.url}`, 'ER  - '].filter(Boolean).join('\n')).join('\n\n');
