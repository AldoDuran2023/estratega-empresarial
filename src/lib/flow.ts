import { callPhase, filePayload } from './api';
import { analysisStages, EXT_OK, RESEARCH_STAGES, SUNAT } from './constants';
import {
  addMsg, ensureChat, newChat, getChat, getState, patchChat, patchFlow, patchMsg, patchMsgData, requestFocus, resetDraft,
  setDraft, setState, toast, truncateBefore,
} from './store';
import type { ApiResponse, AskMsg, CardMsg, Empresa, CompanyMsg, Fase, NoticeAction, NoticeData, Run, SelectorMsg, Stage, ToolId } from './types';
import { hostOf, isAnalysis, lastReport } from './workspace';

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
/** Si el sondeo informa fuentes o etapa reales, sustituyen a la vista estimada del panel. */
function noteProgress(r: ApiResponse) {
  const src = r.fuentes;
  const real = Array.isArray(src) && src.length
    ? src.map((x, k) => {
      const o = typeof x === 'string' ? { url: x, titulo: x } : x;
      return { at: 0, until: k < src.length - 1 ? 0 : Infinity, d: o.dominio || hostOf(o.url ?? ''), t: o.titulo || o.title || o.url || '' };
    })
    : null;
  setState((s) => (s.work ? { work: { ...s.work, real: real ?? s.work.real, label: r.etapa || s.work.label } } : {}));
}

/** Con `kind`, el avance se muestra en el panel central (el chat solo lleva el título). */
async function call(chatId: string, fase: Fase, payload: Record<string, unknown>, stages: Stage[], kind?: 'research' | 'analysis'): Promise<ApiResponse> {
  const ctl = controller!;
  const t0 = Date.now();
  setState({ progress: { stages, t0, compact: !!kind }, ...(kind ? { work: { chatId, kind, stages, t0, real: null, label: '' }, chatPane: false, reveal: null } : {}) });
  const { settings } = getState();
  const to = setTimeout(() => ctl.abort('timeout'), settings.timeout * 1000);
  try { return await callPhase(settings, getChat(chatId)!.sessionId, fase, payload, ctl.signal, kind ? noteProgress : undefined); } finally { clearTimeout(to); setState({ progress: null }); }
}

function reportError(chatId: string, e: unknown) {
  const sig = controller?.signal;
  const { settings } = getState();
  const err = e as Error;
  const why = sig?.aborted
    ? (sig.reason === 'timeout' ? 'El análisis está tardando más de lo habitual y se detuvo antes de terminar. Vuelve a intentarlo; si la empresa tiene mucha información, puedes ampliar el tiempo máximo en Ajustes.' : 'Detenido por ti.')
    : (e instanceof TypeError ? `No se pudo conectar con ${settings.url}. Causas habituales: el workflow no está publicado, la URL es incorrecta o no permite CORS desde este dominio. Revisa la pestaña Ejecuciones en n8n para ver si la fase llegó a correr.` : err.message);
  addMsg(chatId, { role: 'error', text: why });
  if (isAnalysis(getChat(chatId))) setState({ chatPane: true, chatUnread: false });
}

/** Ejecuta `fn` marcando la app como ocupada. Si devuelve false o falla, llama a `onFail`. */
async function busy(chatId: string, fn: () => Promise<boolean | void>, onFail?: () => void) {
  if (getState().sending) return;
  controller = new AbortController();
  setState({ sending: true });
  let ok = false;
  try { ok = (await fn()) !== false; } catch (e) { reportError(chatId, e); } finally {
    controller = null;
    setState({ sending: false, progress: null, work: null });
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

const URL_RE = /\bhttps?:\/\/[^\s,;]+|\bwww\.[^\s,;]+/i;
const normUrl = (u: string) => { const t = u.trim().replace(/[).,;]+$/, ''); return /^https?:\/\//i.test(t) ? t : t ? `https://${t}` : ''; };
const validUrl = (u: string) => { try { return /\.[a-z]{2,}$/i.test(new URL(normUrl(u)).hostname); } catch { return false; } };

/** Quita órdenes de relleno ("analiza esta empresa X") para que al buscador llegue solo el nombre. */
const cleanName = (t: string) => t
  .replace(/^\s*(por favor[, ]*)?(quiero\s+|necesito\s+|puedes\s+|podr[ií]as\s+)?(analiza(r|me)?|estudia(r)?|investiga(r)?|busca(r)?|haz(me)? (un )?an[aá]lisis (de|a))\s+((a|de|sobre)\s+)?((la|el|esta|este)\s+)?(empresa|compa[nñ][ií]a|instituci[oó]n|organizaci[oó]n)?\s*(llamada\s+|de nombre\s+)?/i, '')
  .replace(/\s+/g, ' ').trim();

/** Inicio desde el formulario: nombre y sitio explícitos, sin interpretar texto libre. */
export async function startFromForm(nombreRaw: string, sitioRaw: string, buscar = false) {
  if (getState().sending) return;
  const nombre = cleanName(nombreRaw);
  const sitio = sitioRaw.trim() ? normUrl(sitioRaw) : '';
  if (!buscar && (nombre.length < 2 || !validUrl(sitio))) return toast('Indica el nombre de la empresa y la URL de su sitio web.', true);
  if (buscar && nombre.length < 2 && !validUrl(sitio)) return toast('Escribe al menos el nombre de la empresa o la URL de su sitio.', true);
  const c = ensureChat();
  patchChat(c.id, { flow: { entrada: nombre, analysis: c.flow.analysis } });
  addMsg(c.id, { role: 'user', text: [nombre, validUrl(sitio) ? sitio : ''].filter(Boolean).join(' · ') });
  await identifyCompany(c.id, nombre, validUrl(sitio) ? sitio : '', []);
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
  patchChat(c.id, { flow: { entrada: text, analysis: c.flow.analysis } });
  addMsg(c.id, { role: 'user', text: text || 'Identifica la empresa con lo que adjunto.', meta: { files: files.map((f) => f.name), urls } });
  resetDraft();
  /* Con documentos adjuntos se analiza el documento (ruta privada). */
  if (files.length) {
    await busy(c.id, async () => {
      const payload = { entrada: text, urls, files: await Promise.all(files.map(filePayload)) };
      handleIdentify(c.id, await call(c.id, 'identificar', payload, [{ l: 'Leyendo tus documentos y la página', s: 25 }]), text);
    });
    return;
  }
  /* Sin documentos, el nombre y la URL del sitio son obligatorios. */
  const enTexto = text.match(URL_RE)?.[0] ?? '';
  const sitio = urls[0] ? normUrl(urls[0]) : enTexto ? normUrl(enTexto) : '';
  const nombre = cleanName(text.replace(URL_RE, ''));
  const falta: AskMsg['data']['falta'] = [];
  if (nombre.length < 2) falta.push('nombre');
  if (!sitio || !validUrl(sitio)) falta.push('sitio');
  if (falta.length) {
    addMsg(c.id, { role: 'card', kind: 'ask', data: { nombre, sitio: validUrl(sitio) ? sitio : '', falta, excluir: [] } });
    return;
  }
  await identifyCompany(c.id, nombre, sitio, []);
}

/** Identifica la empresa por nombre y sitio; si el usuario no los tiene, `nombre` o `sitio` pueden ir vacíos y el agente busca candidatas en internet. */
async function identifyCompany(chatId: string, nombre: string, sitio: string, excluir: string[]) {
  patchFlow(chatId, { sitio, excluidos: excluir });
  await busy(chatId, async () => {
    const r = await call(chatId, 'identificar', { entrada: nombre, sitio, excluir }, [{ l: sitio ? 'Buscando la empresa y verificando su sitio web' : 'Buscando posibles empresas en internet', s: 25 }]);
    handleIdentify(chatId, r, nombre);
  });
}

function handleIdentify(chatId: string, r: ApiResponse, entrada: string) {
  switch (r?.status) {
    case 'confirmar_empresa': {
      const cands = r.candidatos ?? (r.empresa ? [r.empresa] : []);
      const prev = getChat(chatId)?.flow.excluidos ?? [];
      patchFlow(chatId, { excluidos: [...new Set([...prev, ...cands.flatMap((e) => [e.ruc, e.razon_social].filter((x): x is string => !!x))])] });
      addMsg(chatId, { role: 'card', kind: 'company', data: { origen: r.origen, candidatos: cands, verificar_url: r.verificar_url, entrada } });
      break;
    }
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
/** El usuario completa (o deja en blanco) el nombre y el sitio que faltaban. Sin ellos, el agente busca candidatas. */
export async function answerAsk(chatId: string, m: AskMsg, nombre: string, sitio: string, buscar: boolean) {
  if (getState().sending || m.done) return;
  const u = sitio.trim() ? normUrl(sitio) : '';
  if (!buscar && (nombre.trim().length < 2 || !validUrl(u))) return toast('Indica el nombre de la empresa y la URL de su sitio web.', true);
  if (buscar && nombre.trim().length < 2 && !u) return toast('Escribe al menos el nombre de la empresa o la URL de su sitio para que pueda buscar.', true);
  patchMsg(chatId, m.id, { done: true, choice: buscar ? 0 : 1 });
  addMsg(chatId, { role: 'user', text: buscar && !nombre.trim() && !u ? 'No tengo los datos: busca la empresa por mí.' : [nombre.trim(), u].filter(Boolean).join(' · ') });
  patchFlow(chatId, { entrada: nombre.trim() });
  await identifyCompany(chatId, nombre.trim(), validUrl(u) ? u : '', []);
}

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
  if (act === 'more' && m.kind === 'company') {
    patchMsg(chatId, m.id, { done: true, choice: -2 });
    const f = getChat(chatId)!.flow;
    return identifyCompany(chatId, m.data.entrada, f.sitio ?? '', f.excluidos ?? []);
  }
  if (act === 'pick' && m.kind === 'company') return pickCandidate(chatId, m, index ?? 0);
  if (act === 'doc-ok') return confirmDoc(chatId, m);
  if (act === 'run' && m.kind === 'selector') return runAnalysis(chatId, m);
  if (act === 're-research') {
    const e = getChat(chatId)?.flow.empresa;
    if (!e) return requestFocus();
    const run: Run = { via: 'ruc', ruc: e.ruc, nombre: e.razon_social, tools: ['completo'] };
    patchFlow(chatId, { analysis: true });
    return busy(chatId, () => runFull(chatId, run, true), () => leaveAnalysisIfNoReport(chatId));
  }
}

async function pickCandidate(chatId: string, m: CompanyMsg, i: number) {
  const cand = m.data.candidatos[i];
  if (!cand) return;
  if (!cand.ruc) {
    addNotice(chatId, 'warn', 'Falta el RUC', 'Esta fuente no muestra el RUC. Búscalo en la consulta oficial de SUNAT y escríbelo aquí (11 dígitos, empieza con 20) para confirmar la empresa correcta.', { link: m.data.verificar_url ?? SUNAT, actions: [{ act: 'n-focus', label: 'Escribir el RUC' }] });
    return;
  }
  patchMsg(chatId, m.id, { done: true, choice: i });
  if (!getChat(chatId)?.flow.sitio && cand.url) patchFlow(chatId, { sitio: cand.url });
  const ent = String(m.data.entrada ?? '').trim();
  /* Alias corto para reconocer el nombre la próxima vez: el nombre comercial del candidato o un texto de hasta 4 palabras sin dígitos. */
  const palabras = ent.split(/\s+/).filter(Boolean);
  const alias = (cand.nombre_comercial ?? '').trim() || (!/\d/.test(ent) && palabras.length > 0 && palabras.length <= 4 && ent.length <= 40 ? ent.replace(/\s+/g, ' ') : '');
  await busy(chatId, async () => {
    let r = await call(chatId, 'confirmar', { ruc: cand.ruc, alias, razon_social: cand.razon_social ?? cand.nombre ?? '' }, [{ l: 'Confirmando la empresa', s: 10 }]);
    /* OpenRUC caído o en mantenimiento: el buscador ya entregó RUC y nombre, se continúa con ellos (sin estado SUNAT). */
    const nombreCand = cand.razon_social || cand.nombre || cand.nombre_comercial;
    if (r.status === 'no_verificado' && nombreCand) {
      r = { status: 'confirmada', empresa: { ...cand, ruc: cand.ruc, razon_social: nombreCand }, dossier: {} };
      toast('OpenRUC no está disponible; continúo con el RUC y el nombre que encontró el buscador. Verifica los datos en SUNAT.', false, 7000);
    }
    /* El nombre que eligió el usuario manda: si el backend devuelve vacío o solo el RUC, se conserva el del candidato. */
    if (r.status === 'confirmada' && r.empresa && nombreCand) {
      const rs = (r.empresa.razon_social ?? '').trim();
      if (!rs || rs === cand.ruc || /^\d+$/.test(rs)) r = { ...r, empresa: { ...cand, ...r.empresa, razon_social: nombreCand } };
    }
    if (r.status === 'confirmada' && r.empresa) {
      patchFlow(chatId, { empresa: r.empresa, via: 'ruc', dossier: r.dossier ?? {}, analysis: true });
      patchChat(chatId, { title: (r.empresa.razon_social ?? getChat(chatId)!.title).slice(0, 48) });
      addNotice(chatId, 'info', `Empresa confirmada: ${r.empresa.razon_social ?? r.empresa.ruc}`, 'Voy a buscar en internet fuentes confiables (la web oficial, registros públicos y prensa económica) y luego haré el análisis completo. Puede tardar varios minutos; puedes dejar esta pestaña abierta.');
      return runFull(chatId, { via: 'ruc', ruc: r.empresa.ruc, nombre: r.empresa.razon_social, tools: ['completo'] }, true);
    }
    patchMsg(chatId, m.id, { done: false, choice: null });
    handleIdentify(chatId, r, ent);
    return false;
  }, () => { patchMsg(chatId, m.id, { done: false, choice: null }); leaveAnalysisIfNoReport(chatId); });
}

async function confirmDoc(chatId: string, m: CardMsg) {
  if (m.kind !== 'doc') return;
  patchMsg(chatId, m.id, { done: true, choice: 0 });
  const x = m.data.detectado ?? {};
  const empresa = { razon_social: x.nombre ?? 'Empresa del documento', ruc: x.ruc ?? '' };
  patchFlow(chatId, { dossierUsuario: getChat(chatId)!.flow.docDraft ?? '', docDraft: undefined, empresa, via: 'doc', analysis: true });
  patchChat(chatId, { title: (x.nombre ?? getChat(chatId)!.title).slice(0, 48) });
  addNotice(chatId, 'info', `Empresa confirmada: ${empresa.razon_social}`, 'Haré el análisis completo con los datos de tu documento o página. No se busca en internet para mantenerlos privados.');
  await busy(chatId, () => finishAnalysis(chatId, { via: 'doc', ruc: empresa.ruc, nombre: empresa.razon_social, tools: ['completo'] }), () => leaveAnalysisIfNoReport(chatId));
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

/** Si el análisis no llegó a producir un informe, se vuelve al chat de una sola columna. */
function leaveAnalysisIfNoReport(chatId: string) {
  const c = getChat(chatId);
  if (c && !lastReport(c)) patchFlow(chatId, { analysis: false });
}

/* ---------------------------------------------------------------- analizar */
/** Errores de las fases recopilar/analizar: sin dossier (volver a investigar), créditos de IA agotados, fallos del servicio y del RUC. */
function failureNotice(chatId: string, r: ApiResponse, title: string) {
  const msg = r.mensaje ?? '';
  if (r.status === 'falta_dossier') {
    addNotice(chatId, 'warn', 'Faltan los datos de la investigación', msg || 'El análisis necesita los datos recopilados de la empresa y no los encontré en esta conversación. Vuelve a investigar para continuar.', { actions: [{ act: 're-research', label: 'Volver a investigar' }] });
  } else if (/cr[eé]ditos?|quota|saldo/i.test(msg)) {
    addNotice(chatId, 'err', 'Se agotaron los créditos del servicio de IA', msg, { actions: [{ act: 're-research', label: 'Reintentar' }] });
  } else if (r.status === 'ruc_invalido' || r.status === 'no_verificado' || r.status === 'sin_fuentes') {
    handleIdentify(chatId, r, '');
  } else if (r.status === 'error' || r.status === 'error_ia') {
    addNotice(chatId, 'err', 'Falló el servicio de IA', msg || 'Intenta de nuevo en unos minutos.');
  } else addNotice(chatId, 'warn', title, msg || 'Intenta de nuevo.');
}


/** Siempre investiga en internet (fuentes confiables) y luego hace el análisis completo. */
async function runFull(chatId: string, run: Run, forzar: boolean): Promise<boolean> {
  const r = await call(chatId, 'recopilar', { ruc: run.ruc, razon_social: run.nombre, forzar, sitio: getChat(chatId)?.flow.sitio ?? '' }, RESEARCH_STAGES, 'research');
  if (r.status === 'dossier_listo' && !r.dossier_texto) {
    addNotice(chatId, 'warn', 'No se pudo recopilar los datos', 'La investigación no devolvió información utilizable. Intenta de nuevo.');
    return false;
  }
  if (r.status !== 'dossier_listo') {
    failureNotice(chatId, r, 'No se pudo recopilar los datos');
    return false;
  }
  patchFlow(chatId, { dossierUsuario: r.dossier_texto });
  addNotice(chatId, 'info', 'Fuentes recopiladas', 'Ya tengo los datos verificados. Ahora preparo el análisis completo: dos documentos (Plan estratégico e Informe de gestión) con anexos de PESTEL, Porter, perfil competitivo, FODA y matriz BCG, con citas APA 7.');
  return finishAnalysis(chatId, run);
}

/** Sin base de datos: el análisis siempre parte del dossier recopilado en esta conversación (o del documento del usuario). */
const runPayload = (run: Run, dossier: string | undefined) =>
  ({ entrada: run.ruc ? `${run.nombre} (RUC ${run.ruc})` : run.nombre, dossier_usuario: dossier, herramientas: run.tools });

async function runAnalysis(chatId: string, m: SelectorMsg) {
  const d = m.data;
  const tools: ToolId[] = d.mode === 'completo' ? ['completo'] : d.sel.slice();
  if (!tools.length) return toast('Elige al menos una herramienta.', true);
  patchMsg(chatId, m.id, { done: true });
  patchFlow(chatId, { analysis: true });
  await busy(chatId, async () => {
    const run: Run = { via: d.via, ruc: d.empresa.ruc, nombre: d.empresa.razon_social, tools };
    return d.via === 'ruc' ? runFull(chatId, run, true) : finishAnalysis(chatId, run);
  }, () => { patchMsg(chatId, m.id, { done: false }); leaveAnalysisIfNoReport(chatId); });
}

async function finishAnalysis(chatId: string, run: Run): Promise<boolean> {
  const r = await call(chatId, 'analizar', runPayload(run, getChat(chatId)!.flow.dossierUsuario), analysisStages(run.tools), 'analysis');
  if (r.status === 'ok') {
    const msg = addMsg(chatId, { role: 'agent', text: r.informe ?? '(El agente no devolvió texto.)', meta: { run, estructura: r.estructura } });
    /* El informe se muestra en pestañas que van apareciendo una a una. */
    setState({ work: null, reveal: msg.id, chatPane: false });
    return true;
  }
  failureNotice(chatId, r, 'No se pudo analizar');
  return false;
}

export async function regenerate(chatId: string, msgId: string) {
  if (getState().sending) return;
  const c = getChat(chatId);
  const m = c?.messages.find((x) => x.id === msgId);
  const run = m?.role === 'agent' ? m.meta?.run : undefined;
  if (!run) return;
  truncateBefore(chatId, msgId);
  patchFlow(chatId, { analysis: true });
  await busy(chatId, () => finishAnalysis(chatId, run), () => leaveAnalysisIfNoReport(chatId));
}
