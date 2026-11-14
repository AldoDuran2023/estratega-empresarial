/**
 * Divide el informe en secciones para mostrarlas como pestañas (una por análisis).
 * Las exportaciones (PDF, Markdown, copiar) siguen usando el informe completo.
 */
export interface Section { id: string; label: string; md: string }

const HEAD = /^(#{1,6})\s+(.*?)\s*#*\s*$/;

/** Categorías reconocibles; el orden importa (la primera que coincide gana). Las últimas cuatro solo existen en informes antiguos. */
const CATS: [string, string, RegExp][] = [
  ['fuentes', 'Fuentes', /^(referencias?|fuentes?|bibliograf)/i],
  ['resumen', 'Informe ejecutivo', /informe ejecutivo|resumen|pr[oó]ximos pasos/i],
  ['gestion', 'Informe de gestión', /informe de gesti[oó]n|gesti[oó]n/i],
  ['plan', 'Plan estratégico', /plan estrat[eé]gico/i],
  ['interpretacion', 'Interpretación', /interpretaci[oó]n|estrategia general/i],
  ['competitivo', 'Perfil competitivo', /perfil competitivo|competitiv/i],
  ['bcg', 'Matriz BCG', /\bbcg\b|boston/i],
  ['perfil', 'Perfil', /perfil|ficha|dossier|la empresa/i],
  ['pest', 'PESTEL', /\bpest/i],
  ['porter', 'Porter', /porter|cinco fuerzas|5 fuerzas/i],
  ['foda', 'FODA', /foda|dofa|swot|cuadrante/i],
  ['mvv', 'Misión y visión', /misi[oó]n|visi[oó]n|valores/i],
  ['tec', 'Tecnología digital', /tecnolog/i],
  ['brechas', 'Brechas PNTD', /brecha/i],
  ['kpi', 'Tablero KPI', /kpi|indicadores|tablero/i],
];

/** Orden de las pestañas: primero los dos documentos entregables (Plan estratégico e Informe de gestión), luego cada análisis a detalle y, al final, las fuentes. */
const ORDER = ['mvv', 'plan', 'resumen', 'gestion', 'pest', 'porter', 'foda', 'competitivo', 'bcg', 'tec', 'brechas', 'kpi', 'interpretacion'];

const clean = (t: string) => t.replace(/[*_`#]/g, '').replace(/^\s*(\d+[.)]|[A-Z][.)]|\d+(\.\d+)+)\s*/, '').trim();

function categorize(title: string): { id: string; label: string } | null {
  const t = clean(title);
  const isKpi = /kpi|indicadores/i.test(t);
  /* "KPI del PEST", "KPI de Porter"… son parte de ese análisis, no del tablero. */
  if (isKpi && /\bpest|porter|foda|plan/i.test(t)) return null;
  for (const [id, label, re] of CATS) if (re.test(t)) return { id, label };
  return null;
}

export function splitReport(md: string): Section[] {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const heads: { i: number; level: number; title: string }[] = [];
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*```/.test(l)) fence = !fence;
    const m = !fence ? l.match(HEAD) : null;
    if (m) heads.push({ i, level: m[1].length, title: m[2] });
  });
  /* Nivel de corte: el más alto que aparece al menos 2 veces (un único H1 es solo el título del informe). */
  const level = [1, 2, 3, 4].find((lv) => heads.filter((h) => h.level === lv).length >= 2);
  if (!level) return [];
  const cuts = heads.filter((h) => h.level === level);
  if (cuts.length < 2) return [];

  const raw: { title: string; md: string }[] = [];
  const pre = lines.slice(0, cuts[0].i).join('\n').trim();
  /* Lo que va antes del primer corte: si es solo un título, se descarta; si tiene texto, es la presentación. */
  if (pre && pre.split('\n').some((l) => l.trim() && !HEAD.test(l))) raw.push({ title: 'Presentación', md: pre });
  cuts.forEach((h, k) => raw.push({ title: h.title, md: lines.slice(h.i, cuts[k + 1]?.i ?? lines.length).join('\n').trim() }));

  const out: Section[] = [];
  let lastKnown = false;
  for (const r of raw) {
    const cat = categorize(r.title);
    const prev = out[out.length - 1];
    if (cat && prev && prev.id === cat.id) { prev.md += `\n\n${r.md}`; continue; }
    if (!cat && prev && lastKnown) { prev.md += `\n\n${r.md}`; continue; }
    if (cat) { out.push({ id: cat.id, label: cat.label, md: r.md }); lastKnown = true; continue; }
    const label = clean(r.title);
    out.push({ id: `s${out.length}`, label: label.length > 22 ? `${label.slice(0, 21).trimEnd()}…` : label || 'Sección', md: r.md });
    lastKnown = false;
  }
  /* Los dos documentos (Plan estratégico e Informe de gestión) van primero; el resto son anexos de detalle. */
  const rank = (id: string) => { const i = ORDER.indexOf(id); return i >= 0 ? i : id === 'fuentes' ? 99 : ORDER.length; };
  out.sort((a, b) => rank(a.id) - rank(b.id));
  return out.length >= 2 ? out : [];
}
