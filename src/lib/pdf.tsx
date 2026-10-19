import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const CSS = `
@page { size: A4; margin: 18mm 16mm; }
* { box-sizing: border-box; }
body { font: 11pt/1.55 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1a1a1a; margin: 0; overflow-wrap: anywhere; }
header.doc { border-bottom: 2px solid #1a1a1a; padding-bottom: 8px; margin-bottom: 18px; }
header.doc h1 { font-size: 20pt; margin: 0 0 2px; } header.doc p { margin: 0; color: #666; font-size: 9.5pt; }
h1, h2, h3, h4 { line-height: 1.3; margin: 1.4em 0 .5em; break-after: avoid; }
h1 { font-size: 16pt; } h2 { font-size: 13.5pt; border-bottom: 1px solid #ccc; padding-bottom: .2em; } h3 { font-size: 12pt; } h4 { font-size: 11pt; color: #555; }
p { margin: .6em 0; } ul, ol { padding-left: 1.4em; } li { margin: .2em 0; }
a { color: #1a56b0; text-decoration: none; }
code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: .88em; background: #f1f1f1; padding: .1em .35em; border-radius: 4px; }
pre { background: #f6f6f6; border: 1px solid #ddd; padding: 8px 10px; white-space: pre-wrap; break-inside: avoid; } pre code { background: none; padding: 0; }
blockquote { margin: .8em 0; padding: .1em 1em; border-left: 3px solid #1a56b0; color: #555; }
hr { border: 0; border-top: 1px solid #ccc; margin: 1.4em 0; }
table { border-collapse: collapse; width: 100%; font-size: 9pt; margin: .8em 0; table-layout: auto; }
th, td { border: 1px solid #ccc; padding: 5px 7px; text-align: left; vertical-align: top; }
th { background: #eee; } thead { display: table-header-group; } tr { break-inside: avoid; }
`;

/** Convierte los <br> que escribe el agente dentro de las celdas en saltos de línea reales. */
function remarkBr() {
  type N = { type: string; value?: string; children?: N[] };
  const walk = (n: N) => {
    if (!n.children) return;
    n.children = n.children.map((c) => (c.type === 'html' && /^<br\s*\/?>$/i.test(c.value ?? '') ? { type: 'break' } : c));
    n.children.forEach(walk);
  };
  return (tree: N) => walk(tree);
}

/** Abre el diálogo de impresión con el informe maquetado; "Guardar como PDF" lo descarga. */
export function exportPdf(title: string, markdown: string, subtitle = '') {
  const body = renderToStaticMarkup(<ReactMarkdown remarkPlugins={[remarkGfm, remarkBr]}>{markdown}</ReactMarkdown>);
  const date = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>
<header class="doc"><h1>${esc(title)}</h1><p>${esc(subtitle ? subtitle + ' · ' : '')}${date}</p></header>${body}</body></html>`;

  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  frame.srcdoc = html;
  frame.onload = () => {
    const w = frame.contentWindow!;
    w.onafterprint = () => frame.remove();
    w.focus();
    w.print();
    setTimeout(() => frame.remove(), 120000);
  };
  document.body.appendChild(frame);
}
