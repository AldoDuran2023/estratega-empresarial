import { isValidElement, memo, useMemo, type ComponentProps, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CODE_RE, codeCat } from '../lib/cat';
import { Cell, Link } from '../lib/mdComponents';
import { headingId } from '../lib/quadrants';
import { normalizeTables } from '../lib/tables';
import { DataTable } from './DataTable';
import { Mermaid } from './Mermaid';

const text = (c: ReactNode): string => (typeof c === 'string' ? c : Array.isArray(c) ? c.map(text).join('') : isValidElement(c) ? text((c.props as { children?: ReactNode }).children) : '');
const H = (Tag: 'h2' | 'h3' | 'h4') => ({ children }: ComponentProps<'h2'>) => <Tag id={headingId(text(children))}>{children}</Tag>;
const heads = { h2: H('h2'), h3: H('h3'), h4: H('h4') };

type MdNode = { type: string; value?: string; children?: MdNode[]; data?: Record<string, unknown> };

/** Convierte los <br> que escribe el agente dentro de las celdas en saltos de línea reales. */
function remarkBr() {
  const walk = (n: MdNode) => {
    if (!n.children) return;
    n.children = n.children.map((c) => (c.type === 'html' && /^<br\s*\/?>$/i.test(c.value ?? '') ? { type: 'break' } : c));
    n.children.forEach(walk);
  };
  return (tree: MdNode) => walk(tree);
}

/** Colorea los códigos de estrategia (FO1, D2…) según su cuadrante, en todo el informe. */
function remarkCodes() {
  const SKIP = new Set(['code', 'inlineCode', 'link', 'linkReference', 'definition']);
  const walk = (n: MdNode) => {
    if (!n.children || SKIP.has(n.type)) return;
    const out: MdNode[] = [];
    for (const c of n.children) {
      if (c.type !== 'text' || !c.value) { walk(c); out.push(c); continue; }
      let last = 0;
      for (const m of c.value.matchAll(CODE_RE)) {
        const cat = codeCat(m[0]);
        if (!cat) continue;
        if (m.index! > last) out.push({ type: 'text', value: c.value.slice(last, m.index) });
        out.push({ type: 'emphasis', data: { hName: 'span', hProperties: { className: 'cchip', 'data-c': cat } }, children: [{ type: 'text', value: m[0] }] });
        last = m.index! + m[0].length;
      }
      if (last === 0) out.push(c);
      else if (last < c.value.length) out.push({ type: 'text', value: c.value.slice(last) });
    }
    n.children = out;
  };
  return (tree: MdNode) => walk(tree);
}

/** Bloques ```mermaid: diagrama dibujado; cualquier otro bloque de código queda como está. */
function Pre({ children, node: _n, ...rest }: ComponentProps<'pre'> & { node?: unknown }) {
  const c = isValidElement(children) ? (children.props as { className?: string; children?: ReactNode }) : null;
  if (c && /language-mermaid/.test(c.className ?? '')) return <Mermaid code={text(c.children).trim()} />;
  return <pre {...rest}>{children}</pre>;
}

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  const src = useMemo(() => normalizeTables(text), [text]);
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkBr, remarkCodes]} components={{ table: DataTable, a: Link, td: Cell, pre: Pre, ...heads }}>
      {src}
    </ReactMarkdown>
  );
});
