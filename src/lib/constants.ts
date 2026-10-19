import type { Settings, Stage, ToolId } from './types';

export const TOOLS: Record<ToolId, string> = { completo: 'Análisis completo', pest: 'PEST', porter: '5 Fuerzas de Porter', foda: 'FODA', mvv: 'Misión, visión y valores' };
export const EXT_OK = ['pdf', 'txt', 'md', 'csv', 'json'];
export const SUNAT = 'https://e-consultaruc.sunat.gob.pe/';
export const EXAMPLE_TEXT = 'Analiza la empresa BCP (Banco de Crédito del Perú), banca en Perú. RUC 20100047218';
export const DEFAULT_URL = import.meta.env.VITE_WEBHOOK_URL ?? 'https://joshtemp1.app.n8n.cloud/webhook/estratega';
export const HIDE_SETTINGS = import.meta.env.VITE_HIDE_SETTINGS === 'true';
export const DEFAULT_SETTINGS: Settings = { url: DEFAULT_URL, method: 'POST', headerName: '', headerValue: '', timeout: 600, maxMb: 10 };

export const RESEARCH_STAGES: Stage[] = [
  { l: 'Leyendo el sitio oficial de la empresa', s: 40 },
  { l: 'Buscando competidores y sector', s: 50 },
  { l: 'Buscando el entorno del país', s: 50 },
  { l: 'Guardando los datos para próximas consultas', s: 10 },
];

/** Progreso por estimación: el backend no informa avance real. */
export function analysisStages(tools: ToolId[]): Stage[] {
  const full = tools.includes('completo');
  const set = new Set<ToolId>(full ? ['pest', 'porter', 'foda', 'mvv'] : tools);
  if (set.has('foda')) { set.add('pest'); set.add('porter'); }
  const st: Stage[] = [{ l: 'Preparando los datos', s: 6 }];
  if (set.has('pest')) st.push({ l: 'Analista PEST', s: 35 }, { l: 'KPI del PEST', s: 25 });
  if (set.has('porter')) st.push({ l: 'Analista de las 5 Fuerzas de Porter', s: 35 }, { l: 'KPI de Porter', s: 25 });
  if (set.has('foda')) st.push({ l: 'Analista FODA: matriz, cruce y priorización', s: 70 });
  if (set.has('mvv')) st.push({ l: 'Misión, visión y valores', s: 15 });
  if (full) st.push({ l: 'Tablero de KPI', s: 30 });
  st.push({ l: 'Armando el informe', s: 20 });
  return st;
}
