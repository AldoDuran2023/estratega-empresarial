/** Color categórico de un código de estrategia FODA: FO verde, FA azul, DO ámbar, DA rojo; F verde, O azul, D ámbar, A rojo. */
export type Cat = 'green' | 'blue' | 'amber' | 'red';

/** Códigos como FO1, FA02, DO3, DA4 o F1, O2, D3, A4. */
export const CODE_RE = /\b(?:F[OA]|D[OA])\s?0?\d{1,2}\b|\b[FODA]0?\d{1,2}\b/g;

export function codeCat(code: string): Cat | null {
  const c = code.replace(/\s/g, '').toUpperCase();
  if (!/^(?:[FD][OA]|[FODA])0?\d/.test(c)) return null;
  const q = /^(FO|FA|DO|DA)/.exec(c)?.[1];
  if (q) return q === 'FO' ? 'green' : q === 'FA' ? 'blue' : q === 'DO' ? 'amber' : 'red';
  const k = c[0];
  return k === 'F' ? 'green' : k === 'O' ? 'blue' : k === 'D' ? 'amber' : k === 'A' ? 'red' : null;
}

export const catVar = (c: Cat | null) => (c ? `var(--c-${c})` : 'var(--muted)');
export const catTint = (c: Cat | null, n = 16) => `color-mix(in srgb, ${catVar(c)} ${n}%, transparent)`;
