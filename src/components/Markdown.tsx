import { isValidElement, memo, useMemo, type ComponentProps, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Cell, Link } from '../lib/mdComponents';
import { headingId } from '../lib/quadrants';
import { normalizeTables } from '../lib/tables';
import { DataTable } from './DataTable';

const text = (c: ReactNode): string => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(text).join('') : isValidElement(c) ? text((c.props as { children?: ReactNode }).children) : '');
const H = (Tag: 'h2' | 'h3' | 'h4') => ({ children }: ComponentProps<'h2'>) => <Tag id={headingId(text(children))}>{children}</Tag>;
const heads = { h2: H('h2'), h3: H('h3'), h4: H('h4') };

type MdNode = { type: string; value?: string; children?: MdNode[] };

/** Convierte los <br> que escribe el agente dentro de las celdas en saltos de línea reales. */
function remarkBr() {
  const walk = (n: MdNode) => {
    if (!n.children) return;
    n.children = n.children.map((c) => (c.type === 'html' && /^<br\s*\/?>$/i.test(c.value ?? '') ? { type: 'break' } : c));
    n.children.forEach(walk);
  };
  return (tree: MdNode) => walk(tree);
}

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  const src = useMemo(() => normalizeTables(text), [text]);
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkBr]} components={{ table: DataTable, a: Link, td: Cell, ...heads }}>
      {src}
    </ReactMarkdown>
  );
});
