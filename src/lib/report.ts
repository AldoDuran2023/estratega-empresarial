import { TOOLS } from './constants';
import { moveReferencesToEnd } from './references';
import type { AgentMsg, Chat, Run } from './types';

export interface Report { msg: AgentMsg; run?: Run; text: string }

const key = (r?: Run) => (r ? r.ruc || r.nombre || '' : '');

/** Informes de la conversación que pertenecen a una sola empresa: la del informe más reciente. */
export function companyReports(chat: Chat): Report[] {
  const all: Report[] = chat.messages.flatMap((m) => (m.role === 'agent' && m.text ? [{ msg: m, run: m.meta?.run, text: moveReferencesToEnd(m.text) }] : []));
  const k = key(all[all.length - 1]?.run);
  return k ? all.filter((r) => key(r.run) === k) : all.slice(-1);
}

export const toolsLabel = (run?: Run) => (run?.tools ?? []).map((t) => TOOLS[t]).join(' · ');

/** Si el informe nombra un RUC distinto al de la empresa analizada, devuelve ese RUC. */
export function foreignRuc(text: string, run?: Run): string | null {
  if (!run?.ruc) return null;
  const found = text.slice(0, 1200).match(/\b20\d{9}\b/g);
  return found && !found.includes(run.ruc) ? found[0] : null;
}

const PARTS: Record<string, [string, RegExp[]]> = {
  pest: ['PESTEL', [/pest/i]],
  porter: ['Porter', [/porter|fuerzas/i]],
  foda: ['FODA', [/foda/i]],
  mvv: ['Misión, visión y valores', [/misi[oó]n/i, /visi[oó]n/i]],
  competitivo: ['Perfil competitivo', [/competitiv/i]],
  bcg: ['Matriz BCG', [/bcg/i]],
  tec: ['Tecnología digital', [/tecnolog/i]],
  brechas: ['Brechas de política digital', [/brecha/i]],
  plan: ['Plan estratégico', [/plan estrat/i]],
  gestion: ['Informe de gestión', [/gesti[oó]n/i]],
  ejecutivo: ['Informe ejecutivo', [/ejecutivo/i]],
};

/** Partes pedidas que no aparecen como título en el informe (señal de que la respuesta se cortó). */
export function missingParts(text: string, run?: Run): string[] {
  if (!run) return [];
  const asked = run.tools.includes('completo') ? ['plan', 'gestion', 'foda', 'tec', 'brechas'] : run.tools;
  const heads = text.split('\n').filter((l) => /^#{1,4}\s/.test(l)).join('\n');
  return asked.filter((t) => PARTS[t] && !PARTS[t][1].every((re) => re.test(heads))).map((t) => PARTS[t][0]);
}

/** Aviso inicial del backend («> Aviso: no se obtuvo resultado de: …») antes del primer documento: se muestra aparte, no como parte del informe. */
export function splitNotice(md: string): { notice: string; body: string } {
  const m = md.match(/^\s*((?:>[^\n]*\n?)+)/);
  if (!m || !/aviso/i.test(m[1])) return { notice: '', body: md };
  /* Las comprobaciones internas de coherencia/referencias no se muestran al usuario; el resto del aviso sí. */
  const notice = m[1].replace(/^>\s?/gm, '').replace(/\*\*/g, '').replace(/\s*revisar (?:la coherencia|la sección)[^.]*(?:\([^)]*\))?[^.]*\./gi, '').replace(/^\s*Aviso:?\s*$/i, '').trim();
  return { notice, body: md.slice(m[0].length).trimStart() };
}
