import { callPhase, filePayload } from './api';
import { analysisStages, EXT_OK, RESEARCH_STAGES, SUNAT } from './constants';
import {
  addMsg, ensureChat, newChat, getChat, getState, patchChat, patchFlow, patchMsg, patchMsgData, requestFocus, resetDraft,
  setDraft, setState, toast, truncateBefore,
} from './store';
import type { ApiResponse, CardMsg, Empresa, CompanyMsg, Fase, NoticeAction, NoticeData, Run, SelectorMsg, Stage, ToolId } from './types';

/** El Composer registra aquí cómo abrir el selector de archivos del sistema. */
export const hooks = { openFilePicker: () => {} };

let controller: AbortController | null = null;
export const stopRequest = () => controller?.abort('user');

const NOTICE_ACTIONS: NoticeAction[] = [{ act: 'n-docs', label: 'Subir documentos' }, { act: 'n-url', label: 'Pegar una URL' }, { act: 'n-focus', label: 'Escribir otro nombre o RUC' }];

function addNotice(chatId: string, tone: NoticeData['tone'], title: string, text: string | undefined, extra: Partial<NoticeData> = {}) {
  return addMsg(chatId, { role: 'card', kind: 'notice', data: { tone, title, text, ...extra } });
}

/* ---------------------------------------------------------------- archivos */
export function addFiles(list: FileList | File[]) {
  const { settings, draft } = getState();
  const max = settings.maxMb * 1048576;
  const files = [...draft.files];
  for (const f of [...list]) {
    const ext = (f.name.split('.').pop() ?? '').toLowerCase();
    if (!EXT_OK.includes(ext)) { toast(f.type.startsWith('image/') ? `“${f.name}”: no se admiten imágenes. Sube un documento con texto.` : `“${f.name}”: formato no admitido. Usa PDF con texto, TXT, CSV, MD o JSON (Word y Excel: guárdalos como PDF o CSV).`, true, 6000); continue; }
    if (f.size > max) { toast(`“${f.name}” supera ${settings.maxMb} MB.`, true); continue; }
    if (files.some((x) => x.name === f.name && x.size === f.size)) continue;
    if (files.length >= 8) { toast('Máximo 8 archivos por mensaje.', true); break; }
    files.push(f);
  }
  setDraft({ files });
}

/* ---------------------------------------------------------------- ejecución con progreso */
async function call(chatId: string, fase: Fase, payload: Record<string, unknown>, stages: Stage[]): Promise<ApiResponse> {
  const ctl = controller!;
  setState({ progress: { stages, t0: Date.now() } });
  const { settings } = getState();
  const to = setTimeout(() => ctl.abort('timeout'), settings.timeout * 1000);
  try { return await callPhase(settings, getChat(chatId)!.sessionId, fase, payload, ctl.signal); } finally { clearTimeout(to); setState({ progress: null }); }
}

function reportError(chatId: string, e: unknown) {
  const sig = controller?.signal;
  const { settings } = getState();
  const err = e as Error;
  const why = sig?.aborted
    ? (sig.reason === 'timeout' ? `Se agotó el tiempo de espera (${settings.timeout} s). Puedes subirlo en Conexión y ajustes.` : 'Detenido por ti.')
    : (e instanceof TypeError ? `No se pudo conectar con ${settings.url}. Causas habituales: el workflow no está publicado, la URL es incorrecta o no permite CORS desde este dominio. Revisa la pestaña Ejecuciones en n8n para ver si la fase llegó a correr.` : err.message);
  addMsg(chatId, { role: 'error', text: why });
}

/** Ejecuta `fn` marcando la app como ocupada. Si devuelve false o falla, llama a `onFail`. */
async function busy(chatId: string, fn: () => Promise<boolean | void>, onFail?: () => void) {
  if (getState().sending) return;
  controller = new AbortController();
  setState({ sending: true });
  let ok = false;
  try { ok = (await fn()) !== false; } catch (e) { reportError(chatId, e); } finally {
    controller = null;
    setState({ sending: false, progress: null });
  }
  if (!ok) onFail?.();
}

/* ---------------------------------------------------------------- identificar */
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** ¿El texto se refiere a la empresa ya confirmada de este chat? Solo así se queda en la misma conversación. */
function mentionsCompany(e: Empresa, text: string): boolean {
  const t = norm(text);
  if (!t) return false;
  if (e.ruc && t.includes(e.ruc)) return true;
  return [e.razon_social, e.nombre_comercial, e.nombre].some((n) => { const x = norm(n ?? ''); return x.length > 2 && (x.includes(t) || t.includes(x)); });
}

export async function submit() {
  const s = getState();
  if (s.sending) return;
  const d = s.draft;
  const text = d.text.trim();
  if (!text && !d.files.length && !d.urls) return;
  let c = ensureChat();
  /* Una conversación = una empresa. Si ya hay una empresa confirmada y esto habla de otra, se abre un chat nuevo. */
  if (c.flow.empresa && !mentionsCompany(c.flow.empresa, text)) {
    newChat();
    c = ensureChat();
    toast('Es otra empresa: abrí una conversación nueva para no mezclar informes.');
  }
  const files = [...d.files];
  const urls = d.urls ? [d.urls.main, ...d.urls.extra.slice(0, 2)] : [];
  patchChat(c.id, { flow: { entrada: text } });
  addMsg(c.id, { role: 'user', text: text || 'Identifica la empresa con lo que adjunto.', meta: { files: files.map((f) => f.name), urls } });
  resetDraft();
  await busy(c.id, async () => {
    const payload = { entrada: text, urls, files: await Promise.all(files.map(filePayload)) };
    const r = await call(c.id, 'identificar', payload, [{ l: files.length || urls.length ? 'Leyendo tus documentos y la página' : 'Identificando la empresa', s: 25 }]);
    handleIdentify(c.id, r, text);
  });
}

function handleIdentify(chatId: string, r: ApiResponse, entrada: string) {
  switch (r?.status) {
    case 'confirmar_empresa':
      addMsg(chatId, { role: 'card', kind: 'company', data: { origen: r.origen, candidatos: r.candidatos ?? (r.empresa ? [r.empresa] : []), verificar_url: r.verificar_url, entrada } });
      break;
    case 'confirmar_documento':
      patchFlow(chatId, { docDraft: r.dossier_usuario ?? '' });
      addMsg(chatId, { role: 'card', kind: 'doc', data: { detectado: r.detectado, avisos: r.avisos ?? [] } });
      break;
    case 'ruc_invalido':
      addNotice(chatId, 'warn', 'RUC no válido', r.mensaje ?? 'Revisa que el RUC tenga 11 dígitos y empiece con 20.', { actions: [{ act: 'n-focus', label: 'Escribir otro RUC' }] });
      break;
    case 'no_verificado':
      addNotice(chatId, 'warn', 'No se pudo verificar el RUC', r.mensaje, { link: r.verificar_url ?? SUNAT, actions: [{ act: 'n-focus', label: 'Escribir otro RUC' }] });
      break;
    case 'sin_fuentes':
      addNotice(chatId, 'warn', 'No encontré fuentes verificables', r.mensaje, { actions: NOTICE_ACTIONS });
      break;
    case 'error_ia':
      addNotice(chatId, 'err', 'Falló el servicio de IA', r.mensaje ?? 'Intenta de nuevo en unos minutos.', { actions: NOTICE_ACTIONS.slice(2) });
      break;
    case 'sin_informacion':
      addNotice(chatId, 'warn', 'No encontré información de la empresa', r.mensaje, { avisos: r.avisos ?? [], actions: NOTICE_ACTIONS.slice(0, 2) });
      break;
    default:
      addMsg(chatId, { role: 'error', text: `Respuesta inesperada del webhook: ${JSON.stringify(r).slice(0, 300)}` });
  }
}

/* ---------------------------------------------------------------- acciones de las tarjetas */
export async function onCardAct(chatId: string, m: CardMsg, act: string, index?: number) {
  if (act === 'n-docs') return hooks.openFilePicker();
  if (act === 'n-url') return setState({ urlDialog: true });
  if (act === 'n-focus') return requestFocus();
  if (getState().sending) return;

  if (act === 'reject' || act === 'doc-no') {
    patchMsg(chatId, m.id, { done: true, choice: -1 });
    addNotice(chatId, 'info', 'Entendido, no analizo esa empresa', 'Escribe otro nombre o RUC, o sube un documento o una URL con los datos de la empresa.', { actions: NOTICE_ACTIONS });
    return;
  }
  if (act === 'pick' && m.kind === 'company') return pickCandidate(chatId, m, index ?? 0);
  if (act === 'doc-ok') return confirmDoc(chatId, m);
  if (act === 'run' && m.kind === 'selector') return runAnalysis(chatId, m);
}

async function pickCandidate(chatId: string, m: CompanyMsg, i: number) {
  const cand = m.data.candidatos[i];
  if (!cand) return;
  if (!cand.ruc) {
    addNotice(chatId, 'warn', 'Falta el RUC', 'Esta fuente no muestra el RUC. Búscalo en la consulta oficial de SUNAT y escríbelo aquí (11 dígitos, empieza con 20) para confirmar la empresa correcta.', { link: m.data.verificar_url ?? SUNAT, actions: [{ act: 'n-focus', label: 'Escribir el RUC' }] });
    return;
  }
  patchMsg(chatId, m.id, { done: true, choice: i });
  const ent = String(m.data.entrada ?? '').trim();
  /* Alias corto para reconocer el nombre la próxima vez: el nombre comercial del candidato o un texto de hasta 4 palabras sin dígitos. */
  const palabras = ent.split(/\s+/).filter(Boolean);
  const alias = (cand.nombre_comercial ?? '').trim() || (!/\d/.test(ent) && palabras.length > 0 && palabras.length <= 4 && ent.length <= 40 ? ent.replace(/\s+/g, ' ') : '');
  await busy(chatId, async () => {
    const r = await call(chatId, 'confirmar', { ruc: cand.ruc, alias }, [{ l: 'Confirmando y guardando la empresa', s: 10 }]);
    if (r.status === 'confirmada' && r.empresa) {
      patchFlow(chatId, { empresa: r.empresa, via: 'ruc', dossier: r.dossier ?? {} });
      patchChat(chatId, { title: (r.empresa.razon_social ?? getChat(chatId)!.title).slice(0, 48) });
      addMsg(chatId, { role: 'card', kind: 'selector', data: { via: 'ruc', empresa: r.empresa, dossier: r.dossier ?? { estado: 'inexistente' }, mode: 'completo', sel: ['pest', 'porter', 'foda'], actualizar: r.dossier?.estado === 'vencido' } });
      return true;
    }
    patchMsg(chatId, m.id, { done: false, choice: null });
    handleIdentify(chatId, r, ent);
    return false;
  });
}

function confirmDoc(chatId: string, m: CardMsg) {
  if (m.kind !== 'doc') return;
  patchMsg(chatId, m.id, { done: true, choice: 0 });
  const x = m.data.detectado ?? {};
  const empresa = { razon_social: x.nombre ?? 'Empresa del documento', ruc: x.ruc ?? '' };
  patchFlow(chatId, { dossierUsuario: getChat(chatId)!.flow.docDraft ?? '', docDraft: undefined, empresa, via: 'doc' });
  patchChat(chatId, { title: (x.nombre ?? getChat(chatId)!.title).slice(0, 48) });
  addMsg(chatId, { role: 'card', kind: 'selector', data: { via: 'doc', empresa, dossier: {}, mode: 'completo', sel: ['pest', 'porter', 'foda'], actualizar: false } });
}

/** Cambios en los controles del selector de análisis (modo, herramientas, actualizar datos). */
export function changeSelector(chatId: string, m: SelectorMsg, k: 'mode' | 'actualizar', value: string | boolean) {
  if (m.done) return;
  patchMsgData(chatId, m.id, { [k]: value });
}

export function toggleTool(chatId: string, m: SelectorMsg, tool: ToolId, checked: boolean) {
  if (m.done) return;
  const s = new Set<ToolId>(m.data.sel);
  if (checked) s.add(tool); else s.delete(tool);
  patchMsgData(chatId, m.id, { sel: [...s] });
}

/* ---------------------------------------------------------------- analizar */
const runPayload = (run: Run, dossierUsuario: string | undefined) =>
  run.via === 'doc' ? { entrada: run.nombre, dossier_usuario: dossierUsuario, herramientas: run.tools } : { ruc: run.ruc, herramientas: run.tools };

async function runAnalysis(chatId: string, m: SelectorMsg) {
  const d = m.data;
  const tools: ToolId[] = d.mode === 'completo' ? ['completo'] : d.sel.slice();
  if (!tools.length) return toast('Elige al menos una herramienta.', true);
  patchMsg(chatId, m.id, { done: true });
  await busy(chatId, async () => {
    if (d.via === 'ruc') {
      const necesita = d.dossier.estado === 'inexistente' || d.actualizar;
      if (necesita) {
        const r = await call(chatId, 'recopilar', { ruc: d.empresa.ruc, forzar: d.dossier.estado !== 'inexistente' }, RESEARCH_STAGES);
        if (r.status !== 'dossier_listo') {
          if (r.status === 'sin_fuentes') handleIdentify(chatId, r, '');
          else addNotice(chatId, 'warn', 'No se pudo recopilar los datos', r.mensaje ?? 'Intenta de nuevo.');
          return false;
        }
      }
    }
    const run: Run = { via: d.via, ruc: d.empresa.ruc, nombre: d.empresa.razon_social, tools };
    return finishAnalysis(chatId, run);
  }, () => patchMsg(chatId, m.id, { done: false }));
}

async function finishAnalysis(chatId: string, run: Run): Promise<boolean> {
  const r = await call(chatId, 'analizar', runPayload(run, getChat(chatId)!.flow.dossierUsuario), analysisStages(run.tools));
  if (r.status === 'ok') {
    addMsg(chatId, { role: 'agent', text: r.informe ?? '(El agente no devolvió texto.)', meta: { run } });
    return true;
  }
  addNotice(chatId, 'warn', 'No se pudo analizar', r.mensaje ?? 'Intenta de nuevo.');
  return false;
}

export async function regenerate(chatId: string, msgId: string) {
  if (getState().sending) return;
  const c = getChat(chatId);
  const m = c?.messages.find((x) => x.id === msgId);
  const run = m?.role === 'agent' ? m.meta?.run : undefined;
  if (!run) return;
  truncateBefore(chatId, msgId);
  await busy(chatId, () => finishAnalysis(chatId, run));
}
