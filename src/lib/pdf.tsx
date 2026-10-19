import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Cell, Link } from './mdComponents';

export interface PdfDoc { empresa: string; ruc?: string; herramientas?: string; markdown: string }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const cssStr = (s: string) => s.replace(/[\\"\n]/g, ' ');

/** Con 6 o más columnas una tabla no cabe legible en vertical: va en su propia hoja horizontal. */
const WIDE_COLS = 6;
const WIDE_CSS = `
@page wide { size: A4 landscape; margin: 16mm 12mm 18mm; }
.tall { page: tall; }
.wide { page: wide; }
.wide table { font-size: 8.5pt; } .wide th { font-size: 8pt; } .wide th, .wide td { padding: 6px 8px; }
.wide > :first-child { margin-top: 0; }
`;

/** Las tablas anchas (con el título que las precede) se envuelven en una sección con su propia página apaisada. */
function isolateWideTables(html: string): { html: string; wide: boolean } {
  let wide = false;
  const out = html.replace(/(<h([1-6])[^>]*>(?:(?!<\/h\2>)[\s\S])*<\/h\2>\s*)?<table>([\s\S]*?)<\/table>/g, (all, head: string | undefined, _lvl: string, inner: string) => {
    if ((inner.match(/<th[\s>]/g) ?? []).length < WIDE_COLS) return all;
    wide = true;
    return `<section class="wide">${head ?? ''}<table>${inner}</table></section>`;
  });
  if (!wide) return { html: out, wide };
  /* El resto del contenido, entre tablas anchas, se agrupa en bloques verticales para forzar el cambio de hoja. */
  const parts = out.split(/(<section class="wide">[\s\S]*?<\/section>)/g);
  return { html: parts.map((x) => (!x.trim() ? '' : x.startsWith('<section class="wide">') ? x : `<div class="tall">${x}</div>`)).join(''), wide };
}

const CSS = `
@page { size: A4; margin: 20mm 16mm 20mm; @bottom-left { content: var(--foot); font: 8pt "Nunito Sans", sans-serif; color: #667; } @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 8pt "Nunito Sans", sans-serif; color: #667; } }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 10.5pt/1.55 "Nunito Sans", "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #172033; margin: 0; overflow-wrap: anywhere; }
.cover { border-top: 6px solid #0f2a5c; padding: 18px 0 16px; margin-bottom: 22px; border-bottom: 1px solid #cfd6e4; }
.cover .kicker { font-size: 8.5pt; letter-spacing: .14em; text-transform: uppercase; color: #1d4ed8; font-weight: 700; margin: 0 0 6px; }
.cover h1 { font: 700 24pt/1.15 "Nunito Sans", "Segoe UI", Arial, sans-serif; color: #0f2a5c; margin: 0 0 14px; }
.meta { display: grid; grid-template-columns: repeat(3, auto); gap: 4px 28px; justify-content: start; font-size: 9pt; }
.meta dt { color: #667; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .08em; } .meta dd { margin: 0 0 6px; font-weight: 600; }
h1, h2, h3, h4 { line-height: 1.3; break-after: avoid; color: #0f2a5c; }
h1 { font: 700 16pt "Nunito Sans", "Segoe UI", Arial, sans-serif; margin: 1.6em 0 .5em; }
h2 { font: 700 13.5pt "Nunito Sans", "Segoe UI", Arial, sans-serif; margin: 1.6em 0 .6em; padding: 0 0 4px; border-bottom: 1px solid #cfd6e4; }
h3 { font-size: 11.5pt; margin: 1.3em 0 .4em; } h4 { font-size: 10.5pt; color: #51607a; margin: 1.1em 0 .3em; }
p { margin: .55em 0; } ul, ol { padding-left: 1.4em; } li { margin: .2em 0; }
a { color: #1d4ed8; text-decoration: none; }
code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: .88em; background: #eef1f7; padding: .1em .35em; border-radius: 4px; }
blockquote { margin: .8em 0; padding: .2em 0; color: #3b4863; font-style: italic; }
hr { border: 0; border-top: 1px solid #cfd6e4; margin: 1.4em 0; }
table { border-collapse: collapse; width: 100%; font-size: 8pt; margin: .8em 0 1.2em; }
th, td { border: 1px solid #cfd6e4; padding: 5px 6px; text-align: left; vertical-align: top; }
th, td { overflow-wrap: break-word; }
td a { overflow-wrap: anywhere; word-break: break-all; font-size: .92em; }
th:first-child, td:first-child { white-space: nowrap; }
th { background: #0f2a5c; color: #fff; font-weight: 600; font-size: 7.5pt; overflow-wrap: normal; word-break: normal; } tbody tr:nth-child(even) td { background: #f6f8fc; }
thead { display: table-header-group; } tr { break-inside: avoid; }
.badge { display: inline-block; padding: 1px 7px; border-radius: 999px; font-weight: 600; font-size: 7.5pt; white-space: nowrap; border: 1px solid; }
.badge.pos { background: #e4f6ec; color: #11663f; border-color: #a9dcc0; } .badge.neg { background: #fdeaea; color: #962323; border-color: #f0b6b6; }
.badge.hi { background: #dbe6fb; color: #123a8f; border-color: #9db8ee; } .badge.mid { background: #eaf0fc; color: #2d4f9e; border-color: #c4d3f3; }
.badge.lo, .badge.term { background: #f1f3f8; color: #4a566e; border-color: #d3d9e6; }
.idtag { font: 700 7.5pt ui-monospace, Menlo, monospace; color: #0f2a5c; background: #e6ecf8; padding: 1px 5px; border-radius: 4px; white-space: nowrap; }
.disclaimer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #cfd6e4; font-size: 8pt; color: #667; }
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
export function exportPdf({ empresa, ruc, herramientas, markdown }: PdfDoc) {
  const body = renderToStaticMarkup(<ReactMarkdown remarkPlugins={[remarkGfm, remarkBr]} components={{ a: Link, td: Cell }}>{markdown}</ReactMarkdown>);
  const date = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });
  const meta = [ruc ? ['RUC', ruc] : null, ['Emitido', date], herramientas ? ['Análisis', herramientas] : null]
    .filter((x): x is string[] => !!x).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  const cover = `<header class="cover"><p class="kicker">Informe de análisis estratégico</p><h1>${esc(empresa)}</h1><dl class="meta">${meta}</dl></header>`;
  const disclaimer = '<p class="disclaimer">Informe generado con asistencia de IA a partir de fuentes públicas y documentos aportados. Verifica las cifras con las fuentes citadas antes de tomar decisiones.</p>';
  const { html: content, wide } = isolateWideTables(cover + body + disclaimer);
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;600;700;800&display=swap"><title>Informe estratégico - ${esc(empresa)}</title>
<style>:root { --foot: "Estratega Empresarial · ${cssStr(empresa)}"; }${CSS}${wide ? WIDE_CSS : ''}</style></head><body>
${content}</body></html>`;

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
