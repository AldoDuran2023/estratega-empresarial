/** Lectura de «Interpretación estratégica»: síntesis, mandato, recomendaciones y el cálculo del cuadrante. */
export interface Rec { n: number; title: string; codes: string[]; body: string; goal: string; hito: string; impact: number | null; period: string }
export interface Interp {
  quadText: string; cpmText: string; bcgText: string; brechasText: string; statementTitle: string; statement: string; recs: Rec[];
  ix: number | null; ex: number | null; sums: { F: number | null; D: number | null; O: number | null; A: number | null };
  cpm: { main: number | null; rival: number | null; sector: number | null }; bcg: { name: string; q: string }[]; impacts: Record<string, number>;
  facts: { licencia: string; facultades: string; docentes: string; pbi: string; campus: string }; years: string; names: Record<string, string>; remainder: string;
}

const plain = (s = '') => s.replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
const num = (s?: string) => (s ? parseFloat(s.replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-')) : null);

export function parseInterp(md: string): Interp | null {
  const text = md.replace(/\r\n?/g, '\n');
  const sec = (label: RegExp) => { const m = text.match(new RegExp(`\\*\\*\\s*(?:${label.source})[^*\\n]*\\*\\*:?\\s*([\\s\\S]*?)(?=\\n\\s*(?:\\d+\\)\\s*)?\\*\\*[^*\\n]+:?\\*\\*|\\n#{2,5}\\s|$)`, 'i')); return m ? plain(m[1]) : ''; };
  const brechasText = sec(/brechas de pol[ií]tica digital/), quadText = sec(/cuadrante estrat[eé]gico/), cpmText = sec(/perfil competitivo/), bcgText = sec(/portafolio de negocio|matriz bcg|bcg/);
  const st = text.match(/\*\*\s*Estrategia general:\s*([^*\n]+)\*\*\s*\n+([\s\S]*?)(?=\n\s*(?:\d+\)\s*)?\*\*\s*Recomendaciones|\n#{2,5}\s|$)/i);
  const recBlock = text.match(/\*\*\s*Recomendaciones[^*\n]*\*\*:?\s*\n+([\s\S]*?)(?=\n#{2,5}\s|$)/i)?.[1] ?? '';
  const impacts: Record<string, number> = {};
  [...(st?.[2] ?? '').matchAll(/\(([^)]*?)vitales\s*(\d+(?:[.,]\d+)?)\s*%/gi)].forEach((m) => { const cs = m[1].match(/[A-Z]{2}\d/g) ?? []; const last = cs[cs.length - 1]; if (last) impacts[last] = parseFloat(m[2].replace(',', '.')); });
  [...(st?.[2] ?? '').matchAll(/\b([A-Z]{2}\d)\s*\(\s*vitales?\s*(\d+(?:[.,]\d+)?)\s*%/gi)].forEach((m) => { impacts[m[1].toUpperCase()] = parseFloat(m[2].replace(',', '.')); });
  const recs: Rec[] = [...recBlock.matchAll(/^\s*(\d+)\.\s+\*\*(.+?)\*\*:?\s*([\s\S]*?)(?=\n\s*\d+\.\s+\*\*|$)/gm)].map((m) => {
    const t0 = plain(m[2]).replace(/:\s*$/, ''), paren = t0.match(/\(([^)]*)\)\s*$/)?.[1] ?? '', codes = paren.match(/[A-Z]{2}\d/g) ?? [], title = t0.replace(/\s*\([^)]*\)\s*$/, ''), body = plain(m[3]);
    return { n: +m[1], title, period: paren.match(/([A-Za-záéíóú]+\.?\s+\d{4}\s*[–-]\s*[A-Za-záéíóú]+\.?\s+\d{4})/)?.[1] ?? '', codes, body, goal: body.match(/Objetivo:\s*([^.]*\.?)/i)?.[1]?.trim() ?? '', hito: body.match(/Hito:\s*([^.]*\.?)/i)?.[1]?.trim() ?? '', impact: codes.length ? (impacts[codes[0] as string] ?? null) : null };
  });
  const all = plain(text);
  const ix = num(all.match(/eje interno\s*=\s*[^=]*?=\s*([+\-−–]?\s*\d+(?:[.,]\d+)?)/i)?.[1] ?? all.match(/eje interno[^.]*?([+\-−–]\d+(?:[.,]\d+)?)/i)?.[1]);
  const ex = num(all.match(/eje externo\s*=\s*[^=]*?=\s*([+\-−–]?\s*\d+(?:[.,]\d+)?)/i)?.[1] ?? all.match(/eje externo[^.]*?([+\-−–]\d+(?:[.,]\d+)?)/i)?.[1]);
  const sum = (k: RegExp) => num(all.match(new RegExp(`suma (?:de )?pesos de ${k.source}[^=]*=\\s*(\\d+(?:[.,]\\d+)?)`, 'i'))?.[1]);
  const nn = [...cpmText.matchAll(/(\d[.,]\d{2})/g)].map((m) => num(m[1]) as number);
  const bcg = [...bcgText.matchAll(/(pregrado|posgrado|postgrado|[a-záéíóú]+)\s+se\s+(?:clasifica|ubica)\s+como\s+(estrella|interrogante|vaca|perro)/gi)].map((m) => ({ name: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), q: m[2].toLowerCase() }));
  const yrs = (all.match(/20\d\d/g) ?? []).map(Number).filter((y) => y >= 2026);
  return {
    quadText, cpmText, bcgText, brechasText, statementTitle: plain(st?.[1] ?? ''), statement: plain(st?.[2] ?? ''), recs, ix, ex,
    sums: { F: sum(/fortalezas/), D: sum(/debilidades/), O: sum(/oportunidades/), A: sum(/amenazas/) },
    cpm: { main: nn[0] ?? null, rival: nn[1] ?? null, sector: nn[2] ?? null }, bcg, impacts,
    facts: { licencia: all.match(/licencia[^,.;)]*?(\d+)\s*a[nñ]os/i)?.[1] ?? '', facultades: all.match(/(\d+)\s*facultades/i)?.[1] ?? '', docentes: (() => { const m = all.match(/(\d+)\s*docentes[^,.;]*?(\d+)\s*%/i); return m ? `${m[1]} / ${m[2]}% TC` : ''; })(), pbi: (() => { const a = all.match(/PBI\s*(\d+[.,]\d+)\s*%/i)?.[1], b = all.match(/(\d+)\s*vacantes/i)?.[1]; return a || b ? `${a ? `${a}% PBI` : ''}${a && b ? ' / ' : ''}${b ? `${b} vacantes` : ''}` : ''; })(), campus: all.match(/(\d+(?:\s\d{3})*)\s*m²/i)?.[1] ?? '' },
    years: yrs.length ? `${Math.min(...yrs)}–${Math.max(...yrs)}` : '', names: {}, remainder: '',
  };
}
