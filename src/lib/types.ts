export type ToolId = 'completo' | 'pest' | 'porter' | 'foda' | 'mvv';

export interface Empresa {
  ruc?: string;
  razon_social?: string;
  nombre_comercial?: string;
  nombre?: string;
  estado?: string;
  condicion?: string;
  direccion?: string;
  giro?: string;
  url?: string;
  fecha_sunat?: string;
}

export interface DossierInfo { estado?: 'vigente' | 'vencido' | 'inexistente'; dias?: number | null; fecha?: string | null }
export interface Detectado { nombre?: string; ruc?: string; giro?: string; pais?: string; mvv_encontrado?: boolean }
export interface Run { via: 'ruc' | 'doc'; ruc?: string; nombre?: string; tools: ToolId[] }

export interface NoticeAction { act: string; label: string }

export interface CompanyData { origen?: string; candidatos: Empresa[]; verificar_url?: string; entrada: string }
export interface DocData { detectado?: Detectado; avisos: string[] }
export interface AskData { nombre: string; sitio: string; falta: ('nombre' | 'sitio')[]; excluir: string[] }
export interface NoticeData { tone: 'info' | 'warn' | 'err'; title: string; text?: string; avisos?: string[]; actions?: NoticeAction[]; link?: string }
export interface SelectorData {
  via: 'ruc' | 'doc';
  empresa: Empresa;
  dossier: DossierInfo;
  mode: 'completo' | 'custom';
  sel: ToolId[];
  actualizar: boolean;
}

interface Base { id: string; ts: number }
export interface UserMsg extends Base { role: 'user'; text: string; meta?: { files: string[]; urls: string[] } }
export interface AgentMsg extends Base { role: 'agent'; text: string; meta?: { run?: Run; estructura?: Estructura } }
export interface ErrorMsg extends Base { role: 'error'; text: string }
interface CardBase extends Base { role: 'card'; done?: boolean; choice?: number | null }
export interface CompanyMsg extends CardBase { kind: 'company'; data: CompanyData }
export interface DocMsg extends CardBase { kind: 'doc'; data: DocData }
export interface NoticeMsg extends CardBase { kind: 'notice'; data: NoticeData }
export interface AskMsg extends CardBase { kind: 'ask'; data: AskData }
export interface SelectorMsg extends CardBase { kind: 'selector'; data: SelectorData }
export type CardMsg = CompanyMsg | DocMsg | NoticeMsg | SelectorMsg | AskMsg;
export type Message = UserMsg | AgentMsg | ErrorMsg | CardMsg;
/** Mensaje sin los campos que asigna el store (id y ts). */
export type NewMessage = Message extends infer M ? (M extends Base ? Omit<M, 'id' | 'ts'> : never) : never;

export interface Flow {
  entrada?: string;
  empresa?: Empresa;
  via?: 'ruc' | 'doc';
  dossier?: DossierInfo;
  docDraft?: string;
  dossierUsuario?: string;
  /** Sitio oficial indicado por el usuario o encontrado en la fuente. */
  sitio?: string;
  /** RUC y nombres ya mostrados y descartados, para no repetirlos al seguir buscando. */
  excluidos?: string[];
  /** El panel de análisis (informe a la izquierda, chat a la derecha) está activo. */
  analysis?: boolean;
}

export interface Chat {
  id: string;
  sessionId: string;
  title: string;
  created: number;
  updated: number;
  messages: Message[];
  flow: Flow;
}

export interface Settings {
  url: string;
  method: 'POST' | 'PUT';
  headerName: string;
  headerValue: string;
  timeout: number;
  maxMb: number;
}

/** Respuesta del webhook de n8n (varía según la fase). */
export interface ApiResponse {
  status?: string;
  mensaje?: string;
  origen?: string;
  empresa?: Empresa;
  candidatos?: Empresa[];
  verificar_url?: string;
  detectado?: Detectado;
  dossier_usuario?: string;
  dossier?: DossierInfo;
  avisos?: string[];
  informe?: string;
  /** Dossier recopilado en internet (fase recopilar); se reenvía en analizar. */
  dossier_texto?: string;
  job_id?: string | number;
  /** Opcionales durante el sondeo (`en_curso`): fuentes y etapa reales que el flujo ya conoce. */
  fuentes?: (string | { url?: string; dominio?: string; titulo?: string; title?: string })[];
  etapa?: string;
  /** Informe estructurado por documentos y secciones (fase analizar). */
  estructura?: Estructura;
}

export interface Estructura {
  documentos: { titulo: string; secciones: { n: number | string; titulo: string; markdown: string }[] }[];
  /** Cada herramienta de análisis a detalle (una pestaña por cada una). */
  analisis?: { titulo: string; markdown: string }[];
  /** Datos de las brechas frente a la PNTD 2030 para graficar (radar/barras por objetivo prioritario). */
  brechas_pnt?: BrechasPnt | null;
}

export interface BrechaLineamiento { codigo: string; op: string; nombre: string; aplica: boolean; nivel: 'Sin evidencia' | 'Bajo' | 'Medio' | 'Alto' | 'No aplica'; puntaje: number | null; situacion: string; fuente: string }
export interface BrechasPnt {
  version: number;
  politica: string;
  escala: { nivel: string; puntaje: number }[];
  max: number;
  /** % global (0-100) = promedio de puntajes de los lineamientos aplicables / max. */
  cumplimientoGlobal: number | null;
  resumen: { lineamientos: number; aplicables: number; alto: number; medio: number; bajo: number; sinEvidencia: number; brechasAlta: number; brechasMedia: number; brechasBaja: number };
  /** Un eje por objetivo prioritario (OP1..OP6); cumplimiento null si ningún lineamiento aplica. */
  objetivos: { op: string; nombre: string; lineamientos: number; aplicables: number; promedio: number | null; cumplimiento: number | null; detalle: BrechaLineamiento[] }[];
  brechas: { id: string; lineamiento: string; op: string; brecha: string; magnitud: 'Alta' | 'Media' | 'Baja' | string; vital: string; accion: string; std: string; plazo: string }[];
}

/** Elemento del listado de fuentes/actividad del panel de investigación. */
export interface FeedItem { at: number; until: number; d: string; t: string }
/** Trabajo largo en curso (investigación o análisis) que se muestra en el panel central. */
export interface Work { chatId: string; kind: 'research' | 'analysis'; stages: Stage[]; t0: number; real: FeedItem[] | null; label: string }

export interface Stage { l: string; s: number }
export type Fase = 'identificar' | 'confirmar' | 'recopilar' | 'analizar' | 'estado';
export type ThemePref = 'light' | 'dark' | 'system';
