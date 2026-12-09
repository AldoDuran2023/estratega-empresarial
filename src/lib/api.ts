import { SUNAT } from './constants';
import type { ApiResponse, Empresa, Estructura, Fase, Settings, Stage } from './types';
import { sleep } from './utils';

export interface FilePayload { name: string; type: string; size: number; data: string }
type Payload = Record<string, unknown>;

/* ---------------------------------------------------------------- modo demo (sin webhook) */
const BCP: Empresa = { ruc: '20100047218', razon_social: 'BANCO DE CREDITO DEL PERU', estado: 'ACTIVO', condicion: 'HABIDO', direccion: 'JR. CENTENARIO NRO 156 URB. LADERAS DE MELGAREJO', fecha_sunat: '2026-10-05' };
const DEMO_EMPRESA = (ruc: string): Empresa => ({ ruc, razon_social: 'EMPRESA DE DEMOSTRACION S.A.C.', estado: 'ACTIVO', condicion: 'HABIDO', direccion: 'AV. EJEMPLO 123, LIMA', fecha_sunat: '2026-10-05' });

/* Informe de demostración con la estructura real del backend: dos documentos, 12 y 13 secciones numeradas. */
const DEMO_PLAN = ['Resumen ejecutivo', 'Presentación de la empresa', 'Direccionamiento estratégico', 'Análisis externo (PEST y Porter)', 'Análisis interno', 'Diagnóstico integrado (FODA, matrices EFE y EFI)', 'Formulación de estrategias', 'Objetivos estratégicos medibles (Cuadro de Mando Integral)', 'Plan de acción', 'Indicadores de control', 'Conclusiones y recomendaciones', 'Referencias'];
const DEMO_GESTION = ['Datos generales y periodo evaluado', 'Resumen ejecutivo', 'Introducción', 'Marco estratégico', 'Resultados de gestión (meta vs. real)', 'Indicadores (KPI)', 'Análisis financiero y presupuestal', 'Actividades y proyectos ejecutados', 'Análisis de desviaciones y acciones correctivas', 'Riesgos y dificultades', 'Conclusiones y recomendaciones', 'Plan de mejora', 'Referencias'];
const DEMO_BODY: Record<string, string> = {
  'plan:2': 'Empresa de ejemplo del sector financiero con presencia nacional.',
  'plan:4': '#### PESTEL\n\n| Dimensión | Factor | Impacto |\n|---|---|---|\n| Económico | Crecimiento del crédito | Alto |\n| Tecnológico | Pagos instantáneos | Alto |\n\n#### Cinco fuerzas de Porter\n\n- **Rivalidad:** alta, con pocos competidores grandes.\n- **Nuevos entrantes:** media, por las fintech.',
  'plan:5': '#### Perfil competitivo y matriz BCG\n\n| Unidad | Cuadrante | Estrategia sugerida |\n|---|---|---|\n| Banca minorista | Estrella | Invertir |\n| Banca corporativa | Vaca lechera | Mantener y cosechar |\n| Seguros | Perro | Desinvertir |',
  'plan:6': '#### FODA resumido\n\n| Fortaleza | Debilidad | Oportunidad | Amenaza |\n|---|---|---|---|\n| F1 Red nacional | D1 Dependencia de agencias | O1 Bancarización digital | A1 Fintech |\n| F2 Marca reconocida | D2 Rotación de personal | O2 Pagos instantáneos | A2 Regulación más estricta |',
  'plan:12': '- Banco Central de Reserva del Perú. (2026). *Cuadros anuales*. https://www.bcrp.gob.pe',
  'gestion:13': '- Demo. (2026). *Dossier de ejemplo*.',
};
function demoInforme(): Pick<ApiResponse, 'informe' | 'estructura'> {
  const docs = [['plan', 'Plan estratégico', DEMO_PLAN], ['gestion', 'Informe de gestión', DEMO_GESTION]] as const;
  const estructura = { documentos: docs.map(([id, titulo, secs]) => ({ titulo, secciones: secs.map((t, i) => ({ n: i + 1, titulo: t, markdown: `### ${i + 1}. ${t}\n\n${DEMO_BODY[`${id}:${i + 1}`] ?? 'Contenido de ejemplo (modo demo).'}` })) })) };
  const tec = [
    '### Matriz 1. Misión, visión, estrategias y tecnologías digitales (S/TD)',
    '',
    '| Empresa/Institución | Misión | Visión | Estrategia vital (ID y nombre) | S/TD existentes (software y tecnologías digitales) | Fuente (APA 7) |',
    '|---|---|---|---|---|---|',
    '| Empresa de demostración S.A.C. | Dato no disponible | Dato no disponible | FO1: Digitalizar la banca minorista | CRM en la nube<br>Analítica predictiva | (Demo, 2026)<br>(Demo, 2026) |',
    '| — | — | — | FA1: Reforzar la ciberseguridad | Autenticación multifactor<br>Detección de intrusiones | (Demo, 2026)<br>(Demo, 2026) |',
    '| — | — | — | DO1: Automatizar procesos de agencias | RPA<br>Modelado de procesos BPMN | (Demo, 2026)<br>(Demo, 2026) |',
    '| — | — | — | DA1: Retener talento | Data warehouse<br>Analítica predictiva | (Demo, 2026)<br>(Demo, 2026) |',
    '',
    '### Matriz 2. Justificación del despliegue según Pareto',
    '',
    '| Estrategia vital | Pareto (puntaje, % individual y % acumulado) | Justificación del despliegue de los S/TD | Primera etapa (Sí/No y por qué) | Fuente (APA 7) |',
    '|---|---|---|---|---|',
    '| FO1 | 20 · 25,0 % · 25,0 % | Aprovecha la bancarización digital (O1) sobre la red nacional (F1). | Sí. Plazo corto en el cronograma. | (Demo, 2026) |',
    '| FA1 | 18 · 22,5 % · 47,5 % | Neutraliza la amenaza de fintech (A1). | Sí. Riesgo alto y sin dependencias. | (Demo, 2026) |',
    '| DO1 | 15 · 18,8 % · 66,3 % | Reduce la dependencia de agencias (D1). | No. Depende de la nube de FO1. | (Demo, 2026) |',
    '| DA1 | 12 · 15,0 % · 81,3 % | Anticipa la rotación de personal (D2). | No. Requiere datos del CRM. | (Demo, 2026) |',
    '',
    '### Matriz 3. Costos, presupuesto e ingeniería financiera (estimación aproximada)',
    '',
    '| Estrategia vital | Tecnología digital | Concepto | Costo estimado (S/) | Fuente (APA 7, si existe) | Cálculo | Total en S/ |',
    '|---|---|---|---|---|---|---|',
    '| FO1 | CRM en la nube | OPEX | S/ 38 000 al año | — | 40 usuarios x USD 21 x 12 meses = USD 10 080; x 3,75 = S/ 37 800 (≈ S/ 38 000) | S/ 38 000 |',
    '| FO1 | Analítica predictiva | CAPEX | S/ 60 000 | — | 1 proyecto de 2 meses x 2 analistas x S/ 15 000 = S/ 60 000 | S/ 60 000 |',
    '| **TOTAL FO1** | | | | | 38 000 + 60 000 | **S/ 98 000** |',
    '',
    'Presupuesto de referencia: costos operativos anuales aproximados de S/ 2 400 000 (modo demo, estimación).',
    '',
    'Inversión sobre el presupuesto: S/ 98 000 / S/ 2 400 000 = 4,1 %; asumible en un ejercicio.',
    '',
    'Retorno aproximado: payback de 20 a 26 meses; financiamiento sugerido: recursos propios y leasing tecnológico (modo demo).',
    '',
    '### Referencias',
    '',
    '- Demo. (2026). *Fuente de ejemplo*. https://ejemplo.pe',
  ].join('\n');
  const brechas = [
    '### Matriz 1. Alineamiento con los lineamientos de la PNTD',
    '',
    '| OP | Lineamiento | Situación actual de la empresa | Nivel de cumplimiento | Fuente (APA 7) |',
    '|---|---|---|---|---|',
    '| OP2 | 2.1 Transformación y resiliencia digital de las MYPE/PYME | Canales digitales parciales en agencias. | Medio | (Demo, 2026) |',
    '| OP5 | 5.2 Cultura de gestión de riesgos y confianza digitales | Sin evidencia en el dossier. | Sin evidencia | — |',
    '',
    'No aplican: 1.1, 1.3, 3.5, 4.2 (modo demo).',
    '',
    '### Matriz 2. Brechas y plan de cierre',
    '',
    '| ID | Lineamiento | Brecha | Magnitud | Estrategia vital relacionada | Acción para cerrarla | S/TD sugerido | Plazo |',
    '|---|---|---|---|---|---|---|---|',
    '| B1 | 5.2 | Posible brecha en gestión de riesgos digitales (sin evidencia). | Alta | FA1 | Diagnóstico de ciberseguridad y plan de respuesta. | Autenticación multifactor | Corto |',
    '| B2 | 2.1 | Canales digitales parciales frente a lo que pide la PNTD. | Media | FO1 | Digitalizar el flujo de atención. | CRM en la nube | Mediano |',
    '',
    '### Resumen',
    '',
    'Brechas: 1 alta, 1 media, 0 bajas. Cerrar primero B1 y B2 (modo demo).',
    '',
    '### Referencias',
    '',
    '- Presidencia del Consejo de Ministros. (2023). *Política Nacional de Transformación Digital al 2030*.',
  ].join('\n');
  const sitd = ['### 2.1 Diagnóstico de los sistemas de información y tecnologías digitales actuales', '', '| Dominio | S/TD existente | Madurez | Fuente (APA 7) |', '|---|---|---|---|', '| Aplicaciones y ERP | Dato no disponible | Dato no disponible | — |', '', '### 2.2 Identificación de problemas y necesidades tecnológicas', '', '| ID | Problema | Causa | Necesidad tecnológica | Prioridad |', '|---|---|---|---|---|', '| P-TI1 | Atención sin canal digital (demo) | D1 | CRM en la nube | Alta |', '', '### 2.3 Objetivos estratégicos de sistemas y tecnologías digitales', '', '| ID | Objetivo | Estrategia vital | Meta |', '|---|---|---|---|', '| OE-TI1 | Digitalizar la atención en 12 meses (demo) | FO1 | KPI-V1 |', '', '### 2.4 Formulación de estrategias de sistemas y tecnologías digitales', '', '| ID | Estrategia | Objetivo | Vital | Iniciativa |', '|---|---|---|---|---|', '| E-TI1 | Canal digital de atención | OE-TI1 | FO1 | CRM |', '', '### 2.5 Alineamiento con los objetivos empresariales y la Agenda Digital Peruana', '', '| Estrategia | Objetivo empresarial | OP PNTD | Nivel | Fuente |', '|---|---|---|---|---|', '| E-TI1 | Visión | OP2 2.1 | Alto | (PCM, 2023) |', '', '### Referencias', '', '- Presidencia del Consejo de Ministros. (2023). *Política Nacional de Transformación Digital al 2030*.'].join('\n');
  const arq = ['### 3.1 Modelo general de arquitectura de sistemas y tecnologías digitales', '', '| Capa | Componentes | Estado | Vital |', '|---|---|---|---|', '| Canales | Web y WhatsApp | Nuevo | FO1 |', '', '```mermaid', 'flowchart TB', '  subgraph C1["Canales"]', '    A1["Web"]', '    A2["WhatsApp"]', '  end', '  subgraph C2["Aplicaciones"]', '    B1["CRM"]', '  end', '  A1 --> B1', '  A2 --> B1', '```', '', '### 3.2 Arquitectura de procesos empresariales', '', 'Modo demo.', '', '### Referencias', '', 'Sin fuentes externas adicionales.'].join('\n');
  const impl = ['### Resumen ejecutivo', '', 'Resumen de ejemplo (modo demo).', '', '### 4.1 Proyectos estratégicos de sistemas y tecnologías digitales', '', '| ID | Proyecto | Estrategia | Tecnología | Responsable | Prioridad |', '|---|---|---|---|---|---|', '| PR1 | CRM en la nube | FO1 | CRM | Gerencia comercial | Alta |', '', '### Conclusiones', '', '- Conclusión de ejemplo.', '', '### Recomendaciones', '', '- Recomendación de ejemplo.', '', '### Referencias', '', 'Sin fuentes externas adicionales.'].join('\n');
  (estructura.documentos as Estructura["documentos"]).push({ titulo: 'Plan estratégico de SI y TD (PESI)', secciones: [{ n: '', titulo: 'Resumen ejecutivo', markdown: 'Resumen de ejemplo (modo demo).' }, { n: '2.1', titulo: 'Diagnóstico de los sistemas de información y tecnologías digitales actuales', markdown: sitd.split('### 2.2')[0].replace(/^###.*\n/, '') }, { n: '3.1', titulo: 'Modelo general de arquitectura de sistemas y tecnologías digitales', markdown: arq.split('### 3.2')[0].replace(/^###.*\n/, '') }] });
  const analisis = [{ titulo: 'Tecnología digital', markdown: tec }, { titulo: 'Brechas de política digital', markdown: brechas }, { titulo: 'Diagnóstico de S/TD', markdown: sitd }, { titulo: 'Arquitectura de S/TD', markdown: arq }, { titulo: 'Implementación de S/TD', markdown: impl }];
  const informe = `> Modo demo: no hay webhook configurado; este informe es de ejemplo.\n\n${estructura.documentos.map((d) => `## ${d.titulo}\n\n${d.secciones.map((x) => x.markdown).join('\n\n')}`).join('\n\n')}\n\n## Tecnología digital\n\n${tec}`;
  const L = (codigo: string, nombre: string, nivel: 'Alto' | 'Medio' | 'Bajo' | 'Sin evidencia' | 'No aplica', situacion: string) => ({ codigo, op: `OP${codigo[0]}`, nombre, aplica: nivel !== 'No aplica', nivel, puntaje: nivel === 'No aplica' ? null : { Alto: 3, Medio: 2, Bajo: 1, 'Sin evidencia': 0 }[nivel], situacion, fuente: '(Demo, 2026)' });
  const det = [
    L('1.2', 'Infraestructura de conectividad', 'Bajo', 'Conectividad solo en sedes principales (modo demo).'),
    L('2.1', 'Transformación digital de MIPYME', 'Medio', 'Canales digitales parciales en agencias.'),
    L('2.3', 'Comercio electrónico', 'Alto', 'Venta en línea con pasarela de pago.'),
    L('3.1', 'Enfoque digital en políticas', 'No aplica', 'Solo compete al Estado.'),
    L('4.1', 'Talento digital STEAM', 'Sin evidencia', 'El dossier no informa prácticas de talento.'),
    L('5.1', 'Seguridad y confianza digital', 'Bajo', 'Sin certificaciones de seguridad visibles.'),
    L('5.2', 'Gestión de riesgos digitales', 'Sin evidencia', 'Sin evidencia en el dossier.'),
    L('6.1', 'Espacios de innovación', 'Medio', 'Piloto de analítica con un proveedor.'),
  ];
  const OPS: [string, string][] = [['OP1', 'Acceso inclusivo y de calidad al entorno digital'], ['OP2', 'Economía digital y procesos productivos'], ['OP3', 'Servicios públicos digitales'], ['OP4', 'Talento digital'], ['OP5', 'Seguridad y confianza digital'], ['OP6', 'Uso ético y adopción de tecnologías exponenciales']];
  const objetivos = OPS.map(([op, nombre]) => { const d = det.filter((x) => x.op === op); const ap = d.filter((x) => x.aplica); const prom = ap.length ? ap.reduce((a, x) => a + (x.puntaje ?? 0), 0) / ap.length : null; return { op, nombre, lineamientos: d.length, aplicables: ap.length, promedio: prom, cumplimiento: prom === null ? null : Math.round((prom / 3) * 100), detalle: d }; });
  const ap = det.filter((x) => x.aplica);
  const brechas_pnt = {
    version: 1, politica: 'Política Nacional de Transformación Digital al 2030 (PCM, 2023)', max: 3,
    escala: [{ nivel: 'Sin evidencia', puntaje: 0 }, { nivel: 'Bajo', puntaje: 1 }, { nivel: 'Medio', puntaje: 2 }, { nivel: 'Alto', puntaje: 3 }],
    cumplimientoGlobal: Math.round((ap.reduce((a, x) => a + (x.puntaje ?? 0), 0) / ap.length / 3) * 100),
    resumen: { lineamientos: det.length, aplicables: ap.length, alto: ap.filter((x) => x.puntaje === 3).length, medio: ap.filter((x) => x.puntaje === 2).length, bajo: ap.filter((x) => x.puntaje === 1).length, sinEvidencia: ap.filter((x) => x.puntaje === 0).length, brechasAlta: 1, brechasMedia: 1, brechasBaja: 0 },
    objetivos,
    brechas: [
      { id: 'B1', lineamiento: '5.2', op: 'OP5', brecha: 'Posible brecha en gestión de riesgos digitales (sin evidencia).', magnitud: 'Alta', vital: 'FA1', accion: 'Diagnóstico de ciberseguridad y plan de respuesta.', std: 'Autenticación multifactor', plazo: 'Corto' },
      { id: 'B2', lineamiento: '2.1', op: 'OP2', brecha: 'Canales digitales parciales frente a lo que pide la PNTD.', magnitud: 'Media', vital: 'FO1', accion: 'Digitalizar el flujo de atención.', std: 'CRM en la nube', plazo: 'Mediano' },
    ],
  };
  return { informe, estructura: { ...estructura, analisis, brechas_pnt } };
}

function demo(fase: Fase, p: Payload): ApiResponse {
  const txt = String(p.entrada ?? '');
  const files = (p.files as FilePayload[] | undefined) ?? [];
  const urls = (p.urls as string[] | undefined) ?? [];
  if (fase === 'identificar') {
    if (files.length || urls.length) {
      const n = (files[0]?.name ?? '').replace(/\.[^.]+$/, '') || String(urls[0] ?? '').replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
      return { status: 'confirmar_documento', detectado: { nombre: n || 'Empresa del documento', ruc: '', giro: 'Por confirmar', pais: 'Perú', mvv_encontrado: true }, dossier_usuario: 'A) Ficha: (demostración)\n\nB) Misión, visión y valores: (demostración)', avisos: [] };
    }
    const excl = (p.excluir as string[] | undefined) ?? [];
    if (excl.length) return { status: 'sin_fuentes', mensaje: 'No encontré más empresas con esos datos. Prueba con otro nombre o la URL exacta del sitio.' };
    const m = txt.match(/\b\d{11}\b/);
    if (m) return { status: 'confirmar_empresa', origen: 'demo', empresa: m[0] === BCP.ruc ? BCP : DEMO_EMPRESA(m[0]), verificar_url: SUNAT };
    if (/bcp|credito/i.test(txt) || /viabcp/i.test(String(p.sitio ?? ''))) return { status: 'confirmar_empresa', origen: 'demo', candidatos: [{ ...BCP, url: 'https://www.viabcp.com' }], verificar_url: SUNAT };
    return { status: 'sin_fuentes', mensaje: 'No se encontraron fuentes verificables en internet. Sube un documento con datos de la empresa o entrega la URL específica para buscar la información.' };
  }
  if (fase === 'confirmar') {
    const bcp = p.ruc === BCP.ruc;
    return { status: 'confirmada', empresa: bcp ? BCP : DEMO_EMPRESA(String(p.ruc)), dossier: bcp ? { estado: 'vigente', dias: 12, fecha: '2026-10-06' } : { estado: 'inexistente', dias: null, fecha: null } };
  }
  if (fase === 'recopilar') return { status: 'dossier_listo', origen: 'internet', dossier_texto: 'A) Ficha: (demostración)\n\nFuentes (Referencias APA 7):\nDemo. (2026). Dossier de ejemplo.' };
  if (fase === 'analizar') {
    return { status: 'ok', ...demoInforme() };
  }
  return { status: 'fase_desconocida' };
}

/* ---------------------------------------------------------------- webhook */
async function request(s: Settings, sessionId: string, fase: Fase, payload: Payload, signal: AbortSignal): Promise<ApiResponse> {
  if (!s.url) { await sleep(fase === 'analizar' ? 9000 : fase === 'recopilar' ? 8000 : 1100); return demo(fase, payload); }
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
export async function callPhase(s: Settings, sessionId: string, fase: Fase, payload: Payload, signal: AbortSignal, onProgress?: (r: ApiResponse) => void): Promise<ApiResponse> {
  let r = await request(s, sessionId, fase, payload, signal);
  if (r?.status === 'en_curso' && r.job_id) {
    const jobId = r.job_id;
    let fallos = 0;
    for (;;) {
      await sleep(4000);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      try { r = await request(s, sessionId, 'estado', { job_id: jobId }, signal); fallos = 0; } catch (e) {
        // El trabajo sigue corriendo en el servidor: un fallo puntual al consultar (red, 502/504 de la pasarela) no lo cancela.
        if (signal.aborted || ++fallos > 30) throw e;
        continue;
      }
      if (r.status !== 'en_curso') break;
      onProgress?.(r);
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
