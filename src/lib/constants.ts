import type { Settings, Stage, ToolId } from './types';

export const TOOLS: Record<ToolId, string> = { completo: 'Plan estratégico e Informe de gestión', pest: 'PESTEL', porter: '5 Fuerzas de Porter', foda: 'FODA', mvv: 'Misión, visión y valores' };
export const EXT_OK = ['pdf', 'txt', 'md', 'csv', 'json'];
export const SUNAT = 'https://e-consultaruc.sunat.gob.pe/';
export const EXAMPLE_TEXT = 'Analiza la empresa BCP (Banco de Crédito del Perú), banca en Perú. RUC 20100047218';
export const DEFAULT_URL = import.meta.env.VITE_WEBHOOK_URL ?? 'https://joshtemp1.app.n8n.cloud/webhook/estratega';
export const HIDE_SETTINGS = import.meta.env.VITE_HIDE_SETTINGS === 'true';
export const DEFAULT_SETTINGS: Settings = { url: DEFAULT_URL, method: 'POST', headerName: '', headerValue: '', timeout: 1500, maxMb: 10 };

export const RESEARCH_STAGES: Stage[] = [
  { l: 'Consultando la web oficial de la empresa', s: 40 },
  { l: 'Buscando fuentes confiables: sector y competidores', s: 50 },
  { l: 'Buscando fuentes confiables: entorno del país', s: 50 },
  { l: 'Ordenando las fuentes en formato APA 7', s: 10 },
];

/** Progreso por estimación: el backend no informa avance real. El análisis siempre es completo. */
export function analysisStages(tools: ToolId[]): Stage[] {
  if (!tools.includes('completo')) {
    const set = new Set<ToolId>(tools);
    const st: Stage[] = [{ l: 'Preparando los datos', s: 6 }];
    if (set.has('pest')) st.push({ l: 'Analista PESTEL', s: 35 });
    if (set.has('porter')) st.push({ l: 'Analista de las 5 Fuerzas de Porter', s: 35 });
    if (set.has('foda')) st.push({ l: 'Analista FODA y cuadrante estratégico', s: 70 });
    if (set.has('mvv')) st.push({ l: 'Misión, visión y valores', s: 15 });
    st.push({ l: 'Armando el informe', s: 20 });
    return st;
  }
  return [
    { l: 'Preparando los datos', s: 6 },
    { l: 'Analista PESTEL', s: 20 },
    { l: 'Analista de las 5 Fuerzas de Porter', s: 20 },
    { l: 'Perfil competitivo y matriz BCG', s: 25 },
    { l: 'FODA, estrategias y cuadrante estratégico', s: 50 },
    { l: 'Misión, visión y valores', s: 10 },
    { l: 'Tecnología digital de las 4 estrategias vitales', s: 25 },
    { l: 'Brechas frente a la Política Nacional de Transformación Digital', s: 20 },
    { l: 'KPI de las estrategias vitales', s: 15 },
    { l: 'Plan estratégico (secciones 1 a 7: diagnóstico, EFE/EFI y estrategias)', s: 40 },
    { l: 'Plan estratégico (secciones 8 a 12: objetivos, acciones e indicadores)', s: 40 },
    { l: 'Informe de gestión', s: 35 },
    { l: 'Armando los dos documentos con referencias APA 7', s: 20 },
  ];
}
