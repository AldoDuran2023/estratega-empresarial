import { SUNAT, TOOLS } from './constants';
import type { ApiResponse, Empresa, Fase, Settings, Stage, ToolId } from './types';
import { sleep } from './utils';

export interface FilePayload { name: string; type: string; size: number; data: string }
type Payload = Record<string, unknown>;

/* ---------------------------------------------------------------- modo demo (sin webhook) */
const BCP: Empresa = { ruc: '20100047218', razon_social: 'BANCO DE CREDITO DEL PERU', estado: 'ACTIVO', condicion: 'HABIDO', direccion: 'JR. CENTENARIO NRO 156 URB. LADERAS DE MELGAREJO', fecha_sunat: '2026-10-05' };
const DEMO_EMPRESA = (ruc: string): Empresa => ({ ruc, razon_social: 'EMPRESA DE DEMOSTRACION S.A.C.', estado: 'ACTIVO', condicion: 'HABIDO', direccion: 'AV. EJEMPLO 123, LIMA', fecha_sunat: '2026-10-05' });

function demo(fase: Fase, p: Payload): ApiResponse {
  const txt = String(p.entrada ?? '');
  const files = (p.files as FilePayload[] | undefined) ?? [];
  const urls = (p.urls as string[] | undefined) ?? [];
  if (fase === 'identificar') {
    if (files.length || urls.length) {
      const n = (files[0]?.name ?? '').replace(/\.[^.]+$/, '') || String(urls[0] ?? '').replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
      return { status: 'confirmar_documento', detectado: { nombre: n || 'Empresa del documento', ruc: '', giro: 'Por confirmar', pais: 'Perú', mvv_encontrado: true }, dossier_usuario: 'A) Ficha: (demostración)\n\nB) Misión, visión y valores: (demostración)', avisos: [] };
    }
    const m = txt.match(/\b\d{11}\b/);
    if (m) return { status: 'confirmar_empresa', origen: 'demo', empresa: m[0] === BCP.ruc ? BCP : DEMO_EMPRESA(m[0]), verificar_url: SUNAT };
    if (/bcp|credito/i.test(txt)) return { status: 'confirmar_empresa', origen: 'demo', candidatos: [BCP], verificar_url: SUNAT };
    return { status: 'sin_fuentes', mensaje: 'No se encontraron fuentes verificables en internet. Sube un documento con datos de la empresa o entrega la URL específica para buscar la información.' };
  }
  if (fase === 'confirmar') {
    const bcp = p.ruc === BCP.ruc;
    return { status: 'confirmada', empresa: bcp ? BCP : DEMO_EMPRESA(String(p.ruc)), dossier: bcp ? { estado: 'vigente', dias: 12, fecha: '2026-10-06' } : { estado: 'inexistente', dias: null, fecha: null } };
  }
  if (fase === 'recopilar') return { status: 'dossier_listo', origen: 'internet' };
  if (fase === 'analizar') {
    const t = ((p.herramientas as ToolId[] | undefined) ?? ['completo']).map((x) => TOOLS[x]).join(', ');
    return {
      status: 'ok',
      informe: `> **Modo demo.** No hay webhook configurado: este informe es de ejemplo.\n\n## Informe de demostración\n\nHerramientas: **${t}**\n\n### Matriz de estrategias (FODA cruzado)\n\n| ID | Estrategia | KPI | Tipo de indicador | Fuente de la información | Responsable | Frecuencia | Meta | Riesgo asociado |\n|---|---|---|---|---|---|---|---|---|\n| FO-1 | Impulsar la venta digital con la base de clientes | % de ventas digitales sobre ventas totales | Cuantitativo · Resultado · Financiera | Informe de ventas del ERP | Gerencia comercial | Mensual | 35 % al cierre del año | Caída de adopción en segmentos de menor ingreso |\n| DO-1 | Reducir la rotación del personal | Tasa de rotación anual | Cuantitativo · Proceso · Aprendizaje y crecimiento | Sistema de RRHH | Gerencia de personas | Trimestral | Menos de 12 % | Pérdida de talento clave hacia la competencia |\n| FA-1 | Diversificar proveedores críticos | % de compras concentradas en el mayor proveedor | Cuantitativo · Proceso · Procesos internos | Registro de compras | Logística | Trimestral | Menos de 40 % | Interrupción de la cadena de suministro |\n\nCuando conectes tu webhook, aquí aparecerá el análisis real.`,
    };
  }
  return { status: 'fase_desconocida' };
}

/* ---------------------------------------------------------------- webhook */
async function request(s: Settings, sessionId: string, fase: Fase, payload: Payload, signal: AbortSignal): Promise<ApiResponse> {
  if (!s.url) { await sleep(fase === 'analizar' ? 3500 : 1100); return demo(fase, payload); }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (s.headerName && s.headerValue) headers[s.headerName] = s.headerValue;
  const res = await fetch(s.url, { method: s.method, headers, body: JSON.stringify({ fase, sessionId, ...payload }), signal });
  const raw = await res.text();
  if (!res.ok) throw new Error(`El servidor respondió ${res.status} ${res.statusText}. ${raw.slice(0, 300)}`);
  let data: ApiResponse | ApiResponse[];
  try { data = JSON.parse(raw); } catch { throw new Error('El webhook no devolvió JSON válido. Revisa que el workflow responda con el nodo "Respond to Webhook".'); }
  return Array.isArray(data) ? data[0] : data;
}

/**
 * Llama a una fase. Recopilar y analizar tardan minutos: el webhook responde al instante con un
 * job_id y aquí se consulta el resultado cada 4 s (fase `estado`).
 */
export async function callPhase(s: Settings, sessionId: string, fase: Fase, payload: Payload, signal: AbortSignal): Promise<ApiResponse> {
  let r = await request(s, sessionId, fase, payload, signal);
  if (r?.status === 'en_curso' && r.job_id) {
    const jobId = r.job_id;
    let fallos = 0;
    for (;;) {
      await sleep(4000);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      try { r = await request(s, sessionId, 'estado', { job_id: jobId }, signal); fallos = 0; } catch (e) {
        if (signal.aborted || !(e instanceof TypeError) || ++fallos > 5) throw e;
        continue;
      }
      if (r.status !== 'en_curso') break;
    }
  }
  return r;
}

export async function testConnection(s: Settings): Promise<{ ok: boolean; msg: string }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (s.headerName && s.headerValue) headers[s.headerName] = s.headerValue;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(s.url, { method: s.method, headers, body: JSON.stringify({ fase: 'ping', sessionId: 'test' }), signal: ctl.signal });
    return { ok: r.ok, msg: r.ok ? `Conexión correcta (${r.status}).` : `El servidor respondió ${r.status}.` };
  } catch { return { ok: false, msg: 'No se pudo conectar (URL, red o CORS).' }; } finally { clearTimeout(t); }
}

const toB64 = (file: File) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1] ?? '');
  r.onerror = () => rej(r.error);
  r.readAsDataURL(file);
});
export const filePayload = async (f: File): Promise<FilePayload> => ({ name: f.name, type: f.type || 'application/octet-stream', size: f.size, data: await toB64(f) });

export type { Stage };
