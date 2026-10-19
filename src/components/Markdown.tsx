import { memo, type ComponentProps } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ScrollTable } from './ScrollTable';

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

const Link = ({ href, children }: ComponentProps<'a'>) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkBr]} components={{ table: ScrollTable, a: Link }}>
      {text}
    </ReactMarkdown>
  );
});
