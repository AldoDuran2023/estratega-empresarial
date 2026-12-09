/** Lógica del panel de análisis: informe en pestañas y listado de fuentes/actividad durante el trabajo. */
import { extractBlock } from './documents';
import { isFailed } from './report';
import { splitReport } from './sections';
import type { AgentMsg, Chat, Empresa, Estructura, FeedItem, Stage, Work } from './types';

export const lastReport = (c?: Chat): AgentMsg | undefined => {
  const m = [...(c?.messages ?? [])].reverse().find((x) => x.role === 'agent' && x.text);
  return m?.role === 'agent' ? m : undefined;
};

/** El panel de análisis se activa al confirmar la empresa o cuando la conversación ya tiene un informe. */
export const isAnalysis = (c?: Chat) => !!c && (!!c.flow.analysis || c.messages.some((m) => m.role === 'agent'));

export const hostOf = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0];

export const empresaInfo = (c: Chat): Empresa => {
  if (c.flow.empresa) return c.flow.empresa;
  const run = lastReport(c)?.meta?.run;
  return run ? { razon_social: run.nombre, ruc: run.ruc } : {};
};

/* ---------------------------------------------------------------- pestañas */
/** `group` separa visualmente los bloques de pestañas: Empresa, los dos documentos, los análisis y las fuentes. */
export interface Tab { id: string; label: string; /** Etiqueta corta para la fila de pestañas. */ short?: string; md: string; ficha?: boolean; group?: number; /** El analista no devolvió contenido útil (sin tablas ni texto). */ empty?: boolean; /** La sección es un error del proveedor del modelo, no contenido. */ failed?: boolean }

/** Filas de la ficha de la empresa; el tercer valor marca las que son un estado (Activo/Habido…). */
export function fichaRows(e: Empresa): [string, string][] {
  const rows: [string, string | undefined][] = [
    ['Razón social', e.razon_social || e.nombre], ['Nombre comercial', e.nombre_comercial], ['RUC', e.ruc], ['Estado', e.estado], ['Condición', e.condicion],
    ['Dirección', e.direccion], ['Giro', e.giro], ['Sitio web', e.url], ['Dato SUNAT del', e.fecha_sunat],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
}

/** Referencias de las secciones «Referencias» de los documentos, sin repetir y en orden alfabético (APA 7). */
function mergedReferences(docs: string[]): string {
  const seen = new Set<string>();
  const refs: string[] = [];
  const notes: string[] = [];
  /* Misma fuente escrita de dos formas (con y sin dato extra, con y sin cursiva): se conserva la más completa. */
  const plano = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  for (const d of docs) {
    const block = extractBlock(d, /^referencias?$/i).split('\n').slice(1);
    for (const raw of block) {
      const line = raw.trim().replace(/^[-*]\s+/, '');
      const k = line.toLowerCase().replace(/[*_`\s]+/g, ' ');
      if (!line || /^dato no disponible\.?$/i.test(line) || /\)\.\s*\*?dato no disponible\.?\*?\s*$/i.test(line) || seen.has(k)) continue;
      /* Solo entradas APA (autor y año o «s. f.»); el cierre del documento («---», «Fin del informe», notas) no es una referencia. */
      if (!/\(\s*(?:\d{4}|s\.\s?f\.)[^)]*\)/.test(line)) { if (/^\*[^*].{30,}\*$/.test(line)) notes.push(line.slice(1, -1).trim()); continue; }
      seen.add(k);
      refs.push(line);
    }
  }
  if (!refs.length) return '';
  for (let i = refs.length - 1; i >= 0; i--) { const a = plano(refs[i]); if (refs.some((o, j) => j !== i && plano(o).length > a.length && plano(o).startsWith(a))) refs.splice(i, 1); }
  refs.sort((a, b) => a.replace(/[*_`]/g, '').localeCompare(b.replace(/[*_`]/g, ''), 'es'));
  return `## Fuentes\n\nReferencias en formato APA 7 reunidas de los dos documentos.\n\n${refs.join('\n\n')}${notes.length ? `\n\n${[...new Set(notes)].map((n) => `> ${n}`).join('\n\n')}` : ''}`;
}

/** Orden fijo de las pestañas de detalle: una por herramienta de análisis. */
const ANALYSES: [string, string, RegExp][] = [
  ['mvv', 'Misión y visión', /misi[oó]n|visi[oó]n/i],
  ['pest', 'PESTEL', /pest/i],
  ['porter', 'Porter', /porter|fuerzas/i],
  ['foda', 'FODA', /foda|dofa/i],
  ['competitivo', 'Perfil competitivo', /competitiv/i],
  ['bcg', 'Matriz BCG', /bcg/i],
  ['kpi', 'Tablero KPI', /kpi|tablero/i],
  ['tec', 'Tecnología digital', /tecnolog/i],
  ['brechas', 'Brechas PNTD', /brecha/i],
  ['sitd', 'Diagnóstico de S/TD', /diagn[oó]stico de s\/td/i],
  ['arq', 'Arquitectura de S/TD', /arquitectura/i],
  ['impl', 'Implementación de S/TD', /implementaci[oó]n/i],
  ['interp', 'Interpretación estratégica', /interpretaci/i],
];

/**
 * Pestañas desde el informe estructurado: Empresa (ficha, misión y visión), los dos documentos (resúmenes para la alta dirección),
 * cada herramienta de análisis a detalle y las Fuentes. Devuelve null si el informe no trae `estructura.analisis` (informes antiguos).
 */
function tabsFromEstructura(est: Estructura | undefined, emp: Empresa): Tab[] | null {
  if (!est?.analisis?.length || !est.documentos?.length) return null;
  const docMd = (re: RegExp) => {
    const d = est.documentos.find((x) => re.test(x.titulo));
    return d ? `## ${d.titulo}\n\n${d.secciones.map((s) => `### ${s.n !== '' && s.n !== undefined ? `${s.n}.` : '–'} ${s.titulo}\n\n${s.markdown}`).join('\n\n')}` : '';
  };
  const plan = docMd(/^plan estrat[eé]gico$/i), gestion = docMd(/gesti[oó]n/i), pesi = docMd(/pesi/i);
  const found = est.analisis.map((a) => ({ a, k: ANALYSES.findIndex(([, , re]) => re.test(a.titulo)) }));
  const known = ANALYSES.map((_, i) => found.find((f) => f.k === i)).filter((f): f is NonNullable<typeof f> => !!f);
  const extra = found.filter((f) => f.k < 0);
  /* Un análisis sin tablas y casi sin texto (p. ej. solo un encabezado) es una respuesta cortada: se avisa en vez de pintar una vista vacía. */
  const isEmpty = (md: string) => !/^\s*\|.*\|\s*$/m.test(md) && md.replace(/^#{1,6}.*$/gm, '').replace(/\s+/g, ' ').trim().length < 120;
  const tab = (id: string, label: string, md: string, group: number): Tab => { const failed = isFailed(md); return { id, label, md: `## ${label}\n\n${md}`, group, empty: failed || isEmpty(md), failed }; };
  const mvv = known.find((f) => f.k === 0);
  const tabs: Tab[] = [{ id: 'overview', label: 'Resumen', md: '', group: 0 }];
  /* La misión, visión y valores van dentro de la pestaña Empresa, debajo de la ficha. */
  const hasFicha = fichaRows(emp).length > 0;
  if (hasFicha || mvv) tabs.push({ id: 'empresa', label: 'Empresa', md: mvv ? `## Misión, visión y valores\n\n${mvv.a.markdown}` : '', ficha: hasFicha, group: 0 });
  if (plan) tabs.push({ id: 'plan', label: 'Plan estratégico', md: plan, group: 1 });
  if (gestion) tabs.push({ id: 'gestion', label: 'Informe de gestión', md: gestion, group: 1 });
  if (pesi) tabs.push({ id: 'pesi', label: 'PESI (S/TD)', md: pesi, group: 1 });
  known.filter((f) => f.k > 0).forEach((f) => tabs.push(tab(ANALYSES[f.k][0], ANALYSES[f.k][1], f.a.markdown, 2)));
  extra.forEach((f, i) => tabs.push(tab(`x${i}`, f.a.titulo, f.a.markdown, 2)));
  const tecMd = known.find((f) => ANALYSES[f.k][0] === 'tec')?.a.markdown;
  const brechasMd = known.find((f) => ANALYSES[f.k][0] === 'brechas')?.a.markdown;
  const nuevos = ['sitd', 'arq', 'impl'].map((id) => known.find((f) => ANALYSES[f.k][0] === id)?.a.markdown ?? '');
  const fuentes = mergedReferences([plan, gestion, tecMd ?? '', brechasMd ?? '', ...nuevos].filter(Boolean));
  if (fuentes) tabs.push({ id: 'fuentes', label: 'Fuentes', md: fuentes, group: 3 });
  return tabs;
}

/**
 * Empresa primero (ficha con los datos de SUNAT + presentación del Plan), luego el resto de secciones.
 * Sin datos de la empresa ni presentación no hay pestaña Empresa. Los informes antiguos con sección «Perfil» siguen funcionando.
 */
const SHORT: Record<string, string> = { plan: 'Plan', gestion: 'Gestión', pesi: 'PESI', sitd: 'Diagnóstico', arq: 'Arquitectura', impl: 'Implementación', kpi: 'KPI', tec: 'Tecnología', interp: 'Interpretación', brechas: 'Brechas PNTD', competitivo: 'Competitivo' };
export function workspaceTabs(report: string, emp: Empresa, est?: Estructura): Tab[] {
  const byEstructura = tabsFromEstructura(est, emp);
  if (byEstructura?.length) return byEstructura.map((t) => ({ ...t, short: SHORT[t.id] }));
  const secs = splitReport(report);
  const hasFicha = fichaRows(emp).length > 0;
  if (!secs.length) return [{ id: 'empresa', label: 'Empresa', md: report, ficha: hasFicha }];
  const isProfile = (s: { id: string; label: string }) => s.id === 'perfil' || s.label === 'Presentación';
  /* La pestaña Empresa solo muestra la ficha (datos de SUNAT); con el Plan estratégico la presentación ya está en su sección 2 y no se repite. */
  const intro = secs.filter(isProfile).map((s) => s.md).join('\n\n');
  const rest: Tab[] = secs.filter((s) => !isProfile(s));
  /* La pestaña Fuentes reúne las referencias APA de los dos documentos (cada uno conserva su sección «Referencias»). */
  if (!rest.some((s) => s.id === 'fuentes')) {
    const fuentes = mergedReferences(rest.filter((s) => s.id === 'plan' || s.id === 'gestion').map((s) => s.md));
    if (fuentes) rest.push({ id: 'fuentes', label: 'Fuentes', md: fuentes });
  }
  /* 0 Empresa · 1 los dos documentos · 2 cada análisis a detalle · 3 Fuentes */
  const group = (id: string) => (id === 'empresa' ? 0 : id === 'plan' || id === 'gestion' || id === 'resumen' ? 1 : id === 'fuentes' ? 3 : 2);
  const all = hasFicha || intro ? [{ id: 'empresa', label: 'Empresa', md: intro, ficha: hasFicha }, ...rest] : rest;
  return all.map((t) => ({ ...t, group: group(t.id) }));
}

/* ---------------------------------------------------------------- etapas del trabajo en curso */
/**
 * El backend no informa qué fuentes consulta, así que no se muestran sitios: solo las etapas del flujo,
 * como vista estimada (cada una aparece al llegar su momento aproximado). Los datos reales (`work.real`) la sustituyen.
 */
export function buildItems(_kind: Work['kind'], stages: Stage[]): FeedItem[] {
  let off = 0;
  return stages.map((st) => { const it = { at: off, until: off + st.s, d: '', t: st.l }; off += st.s; return it; });
}
