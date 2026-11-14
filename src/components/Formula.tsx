import type { ReactNode } from 'react';

/** Quita un par de paréntesis que envuelve toda la expresión. */
function unwrap(s: string): string {
  let t = s.trim();
  while (t.startsWith('(') && t.endsWith(')')) {
    let d = 0, ok = true;
    for (let i = 0; i < t.length - 1; i++) { if (t[i] === '(') d++; else if (t[i] === ')') d--; if (d === 0) { ok = false; break; } }
    if (!ok) break;
    t = t.slice(1, -1).trim();
  }
  return t;
}
/** Posición del primer «÷» o «/» fuera de paréntesis. */
function divAt(s: string): number {
  let d = 0;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '(') d++; else if (c === ')') d--; else if (d === 0 && (c === '÷' || (c === '/' && s[i - 1] === ' '))) return i; }
  return -1;
}
const pretty = (s: string) => s.replace(/\s-\s/g, ' − ').replace(/\*/g, '×').replace(/\s+/g, ' ').trim();

/** Parte de la fórmula del KPI: etiqueta, cociente (numerador/denominador) y factor, si tiene esa forma. */
export function parseFormula(raw: string) {
  let f = raw.trim(), label = '';
  const eq = f.match(/^([^=()]{2,60}?)\s*=\s*(.+)$/);
  if (eq) { label = eq[1].trim(); f = eq[2]; }
  let mult = '';
  const mm = f.match(/^(.*\S)\s*[×*x]\s*(\d+(?:[.,]\d+)?)\s*%?$/);
  if (mm) { f = mm[1]; mult = mm[2]; }
  const body = unwrap(f), i = divAt(body);
  if (i < 0) return { label, mult, num: pretty(body), den: '' };
  return { label, mult, num: pretty(unwrap(body.slice(0, i))), den: pretty(unwrap(body.slice(i + 1))) };
}

/** Fórmula con forma de fórmula: cociente apilado con barra de fracción y factor. */
export function Formula({ f, size = 'md' }: { f: string; size?: 'md' | 'sm' }): ReactNode {
  if (!f.trim()) return <span className="text-[var(--muted)]">—</span>;
  const p = parseFormula(f);
  const txt = size === 'sm' ? 'text-[13px]' : 'text-[15px]';
  const op = <span className="px-2 text-[var(--muted)]" aria-hidden="true">{'='}</span>;
  return (
    <div className={`flex flex-wrap items-center gap-y-2 rounded-lg bg-[var(--panel-3)] px-4 py-3 font-serif italic leading-snug ${txt}`} role="math" aria-label={f}>
      {p.label && <><span className="not-italic">{p.label}</span>{op}</>}
      {p.den ? (
        <span className="inline-flex flex-col items-stretch text-center">
          <span className="border-b border-[var(--text)] px-2 pb-1">{p.num}</span>
          <span className="px-2 pt-1">{p.den}</span>
        </span>
      ) : <span>{p.num}</span>}
      {p.mult && <><span className="px-2.5 text-lg not-italic text-[var(--muted)]" aria-hidden="true">×</span><span className="not-italic">{p.mult}{/%/.test(f) ? ' %' : ''}</span></>}
    </div>
  );
}
