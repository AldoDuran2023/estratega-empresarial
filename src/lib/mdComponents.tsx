import type { ComponentProps, ReactNode } from 'react';

const BADGES: [RegExp, string][] = [
  [/^(oportunidad|fortaleza|favorable)$/i, 'pos'],
  [/^(amenaza|debilidad|desfavorable)$/i, 'neg'],
  [/^(alta|alto)$/i, 'hi'],
  [/^(media|medio)$/i, 'mid'],
  [/^(baja|bajo)$/i, 'lo'],
  [/^(corto|mediano|largo)( plazo)?$/i, 'term'],
];
const ID = /^[A-Z]{1,3}-?\d{1,2}$/;

const plain = (c: ReactNode): string => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(plain).join('') : '');

/** Celdas de tabla: etiquetas de color para clasificaciones (oportunidad/amenaza, alta/media/baja) e identificadores. */
export function Cell({ children, node: _n, ...rest }: ComponentProps<'td'> & { node?: unknown }) {
  const t = plain(children).trim();
  const b = BADGES.find(([re]) => re.test(t));
  if (b) return <td {...rest}><span className={`badge ${b[1]}`}>{children}</span></td>;
  if (ID.test(t)) return <td {...rest}><span className="idtag">{children}</span></td>;
  return <td {...rest}>{children}</td>;
}

export const Link = ({ href, children }: ComponentProps<'a'>) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
