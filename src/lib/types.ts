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
export interface AgentMsg extends Base { role: 'agent'; text: string; meta?: { run?: Run } }
export interface ErrorMsg extends Base { role: 'error'; text: string }
interface CardBase extends Base { role: 'card'; done?: boolean; choice?: number | null }
export interface CompanyMsg extends CardBase { kind: 'company'; data: CompanyData }
export interface DocMsg extends CardBase { kind: 'doc'; data: DocData }
export interface NoticeMsg extends CardBase { kind: 'notice'; data: NoticeData }
export interface SelectorMsg extends CardBase { kind: 'selector'; data: SelectorData }
export type CardMsg = CompanyMsg | DocMsg | NoticeMsg | SelectorMsg;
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
  job_id?: string | number;
}

export interface Stage { l: string; s: number }
export type Fase = 'identificar' | 'confirmar' | 'recopilar' | 'analizar' | 'estado';
export type ThemePref = 'light' | 'dark' | 'system';
