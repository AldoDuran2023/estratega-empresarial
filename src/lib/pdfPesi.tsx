import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Cell, Matrix, RefLine, diagramOf, isMatrix } from '../components/PesiView';
import { parseTable } from './mdtables';
import { Link } from './mdComponents';
import { esc, isolateWideTables, printHtml, remarkBr, WIDE_CSS } from './pdf';
import { CHAPTERS, groupSections, mergeRefs, segments, splitPesi, tidy } from './pesi';
import { normalizeTables } from './tables';

/**
 * PDF del PESI en formato APA 7: portada, contenido, capítulos con encabezados por nivel, tablas con rótulo «Tabla n» y título en cursiva,
 * figuras UML/BPMN (SVG vectorial), referencias con sangría francesa y tipografía Times New Roman, listo para imprimir y entregar.
 */

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
const cssStr = (x: string) => x.replace(/[\\"\n]/g, ' ');
const label = (t: string) => t.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

const CSS = `
:root { --muted: #4a4a52; --faint: #7a7a84; --text: #111; --bg: #fff; --accent: #4b3a9c; --mono: "Courier New", monospace;
  --g-fill: #fafafa; --g-fill-2: #f3f3f5; --g-fill-3: #ececf0; --g-edge: #c9c9d0;
  --c-green: #1d7a50; --c-blue: #2a62a8; --c-amber: #a86a12; --c-red: #b03030; --c-violet: #62479f; --c-teal: #1b7f80; }
@page { size: A4; margin: 25mm 25mm 25mm; @bottom-center { content: "Página " counter(page) " de " counter(pages); font: 9pt "Times New Roman", Times, serif; color: #555; } @bottom-left { content: var(--foot); font: 8.5pt "Times New Roman", Times, serif; color: #777; } }
@page :first { @bottom-center { content: none; } @bottom-left { content: none; } }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html { font: 12pt/1.5 "Times New Roman", Times, "Liberation Serif", serif; color: #000; }
body { margin: 0; overflow-wrap: break-word; }
p { margin: 0 0 .7em; text-align: left; orphans: 3; widows: 3; } ul, ol { margin: 0 0 .8em; padding-left: 1.6em; } li { margin: .15em 0; }
a { color: #000; text-decoration: none; word-break: break-all; }
strong { font-weight: 700; }
.cover { min-height: 235mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 6px; break-after: page; }
.cover .kick { font-size: 12pt; letter-spacing: .12em; text-transform: uppercase; margin: 0 0 40px; }
.cover h1 { font: 700 22pt/1.25 "Times New Roman", Times, serif; margin: 0 0 18px; max-width: 150mm; }
.cover h2 { font: 700 15pt/1.3 "Times New Roman", Times, serif; margin: 0 0 40px; }
.cover p { margin: 2px 0; font-size: 12pt; text-align: center; }
.cover .ia { margin-top: 70px; font-size: 9.5pt; color: #555; max-width: 120mm; font-style: italic; }
.toc { break-after: page; }
.toc h1 { font: 700 14pt "Times New Roman", Times, serif; text-align: center; margin: 0 0 14px; }
.toc ol { list-style: none; padding: 0; margin: 0; } .toc > ol > li { margin: .5em 0 .1em; font-weight: 700; } .toc ol ol { padding-left: 1.8em; font-weight: 400; margin: .1em 0 .4em; }
.toc ol ol li { margin: .05em 0; font-size: 11pt; } .toc .n { display: inline-block; min-width: 2.6em; }
h1.ch { font: 700 14pt/1.3 "Times New Roman", Times, serif; text-align: center; margin: 0 0 1.1em; break-before: page; break-after: avoid; }
h1.ch small { display: block; font-weight: 700; font-size: 12pt; }
h2.sec { font: 700 12.5pt/1.3 "Times New Roman", Times, serif; margin: 1.5em 0 .6em; break-after: avoid; }
h1.ch + h2.sec { margin-top: 0; }
h1.ch.flow { text-align: left; font-size: 13pt; margin: 1.6em 0 .6em; break-before: auto; }
h1.ch.flow.brk { break-before: page; text-align: center; }
.lv3 { font: italic 700 12pt/1.35 "Times New Roman", Times, serif; margin: 1.2em 0 .4em; break-after: avoid; }
.sum { margin: 0 0 1em 0; padding: 6px 12px; border-left: 3px solid #999; background: #f6f6f7; font-size: 11pt; }
.sum b { display: block; font-size: 9.5pt; letter-spacing: .08em; text-transform: uppercase; margin-bottom: 2px; }
h6.cap { margin: 1.2em 0 .35em; font: 400 11.5pt/1.35 "Times New Roman", Times, serif; break-after: avoid; }
h6.cap b { display: block; font-weight: 700; } h6.cap i { display: block; font-style: italic; }
table { width: 100%; border-collapse: collapse; margin: 0 0 .3em; font: 400 9.5pt/1.35 "Times New Roman", Times, serif; border-top: 1.5px solid #000; border-bottom: 1.5px solid #000; }
th { text-align: left; font-weight: 700; padding: 4px 6px; border-bottom: 1px solid #000; vertical-align: bottom; }
td { padding: 4px 6px; vertical-align: top; border: 0; }
thead { display: table-header-group; } tr { break-inside: avoid; }
.note { font: 400 9.5pt/1.4 "Times New Roman", Times, serif; margin: .2em 0 1.2em; color: #222; }
.cchip { font: 700 .85em "Courier New", monospace; }
.mx { display: grid; gap: 6px 10px; padding: 6px 0; border-top: 1.5px solid #000; border-bottom: 1.5px solid #000; font: 400 9.5pt/1.4 "Times New Roman", Times, serif; break-inside: auto; }
.mx h5 { margin: 4px 0 0; padding: 3px 8px; border-radius: 4px; font: 700 10pt "Times New Roman", Times, serif; background: #ececf0; }
.mx h5[data-c="green"] { background: #dcf0e5; } .mx h5[data-c="blue"] { background: #dde8f6; } .mx h5[data-c="amber"] { background: #f6ead4; } .mx h5[data-c="red"] { background: #f6dede; }
.mx ul { list-style: none; margin: 0; padding: 0 2px; } .mx li { padding-left: 10px; position: relative; margin: 0 0 4px; } .mx li::before { content: "•"; position: absolute; left: 0; }
.fig { margin: 1.2em 0; break-inside: avoid; }
.fig svg { display: block; width: 100%; height: auto; max-height: 150mm; margin: 4px auto; }
.fig svg text, .fig svg tspan { font-family: Arial, Helvetica, sans-serif; stroke: none; }
.refs { list-style: none; padding: 0; margin: 0; } .refs li { padding-left: 1.27cm; text-indent: -1.27cm; margin: 0 0 .75em; }
.refs a { word-break: break-all; }
${''}
.u-svg { width: 100%; height: auto; }
.u-box { fill: #f4f4f6; stroke: #7d7d86; stroke-width: 1.3; } .u-q { stroke: var(--q, #7d7d86); } .u-new { stroke: #4b3a9c; stroke-dasharray: 6 3; } .u-ext { stroke-dasharray: 3 3; fill: #fff; }
.u-t { fill: #111; font-size: 12px; font-weight: 700; } .u-s { fill: #4a4a52; font-size: 10.5px; } .u-s.c, .u-v.c { text-anchor: middle; }
.u-v { font-size: 10px; font-weight: 800; fill: var(--q, #4a4a52); } .u-line { fill: none; stroke: #55555d; stroke-width: 1.3; } .u-hitpath { fill: none; stroke: transparent; }
.u-ao { fill: none; stroke: #55555d; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; } .u-af { fill: #55555d; }
.u-lane { fill: #fbfbfc; stroke: #b9b9c2; } .u-lane-h { fill: #ececf0; } .u-bound { fill: #fbfbfc; stroke: #8a8a93; stroke-width: 1.5; }
.u-actor { fill: none; stroke: #111; stroke-width: 1.6; stroke-linecap: round; } .u-init { fill: #111; } .u-fin { fill: none; stroke: #111; stroke-width: 1.6; }
.u-ico { fill: none; stroke: #55555d; stroke-width: 1.2; } .u-div { stroke: #9a9aa3; } .u-pill { fill: #fff; stroke: #b9b9c2; } .u-lbl { font-style: italic; }
.u-ev { fill: #fff; stroke: #1d7a50; stroke-width: 1.8; } .u-ev.end { stroke: #b03030; stroke-width: 3.6; } .u-none { font-size: 11pt; color: #555; }
.u-layers { display: flex; flex-direction: column; gap: 12px; font-family: Arial, Helvetica, sans-serif; }
.u-layer { position: relative; display: grid; grid-template-columns: 52mm minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 6px 10px; border-radius: 8px; text-align: left; background: #f4f4f6; border: 1.4px solid #8a8a93; font: inherit; color: #111; }
.u-layer.new { border-style: dashed; border-color: #4b3a9c; } .u-layer + .u-layer::before { content: '↓'; position: absolute; left: 50%; top: -13px; font-size: 10px; color: #777; }
.u-pkg small { display: block; font-size: 8pt; color: #666; } .u-pkg b { display: block; font-size: 10pt; } .u-lc { font-size: 9pt; color: #333; }
.u-tags { display: flex; gap: 3px; flex-wrap: wrap; margin-top: 3px; } .u-tags code { padding: 1px 5px; border-radius: 5px; font: 700 8pt "Courier New", monospace; color: var(--q, #444); background: #ececf0; }
.u-layer em { font-style: normal; font-size: 8pt; font-weight: 700; padding: 2px 8px; border-radius: 99px; background: #e4e4e8; } .u-layer em.new { background: #e3def5; color: #4b3a9c; }
`;

const md = (text: string) => renderToStaticMarkup(
  <ReactMarkdown remarkPlugins={[remarkGfm, remarkBr]} components={{ a: Link, h3: ({ children }) => <h3 className="lv3">{children}</h3>, h4: ({ children }) => <h3 className="lv3">{children}</h3>, h5: ({ children }) => <h3 className="lv3">{children}</h3> }}>
    {normalizeTables(text)}
  </ReactMarkdown>);

/** Documento HTML del PESI listo para imprimir; devuelve null si no se reconocen capítulos. */
export function pesiHtml(markdown: string, empresa: string, ruc?: string, opts: { flat?: boolean; titulo?: string } = {}): string | null {
  const flat = !!opts.flat, titulo = opts.titulo ?? 'Plan estratégico de SI y TD (PESI)';
  const secs = splitPesi(markdown);
  if (secs.length < 3) return null;
  const hasClosing = secs.some((s) => /^conclusiones$/i.test(s.title)) && secs.some((s) => /^recomendaciones$/i.test(s.title));
  const groups = groupSections(secs, flat);
  const extra: string[] = [];
  const tc: Record<string, number> = {}, fc: Record<string, number> = {};
  const rendered = new Map<number, string>();

  secs.forEach((sec, idx) => {
    const ch = flat ? '' : sec.n.match(/^(\d+)/)?.[1] ?? '';
    const lab = (k: number) => (ch ? `${ch}.${k}` : `${k}`);
    const td = tidy(sec.body, hasClosing);
    extra.push(...td.refs);
    if (/^referencias$/i.test(sec.title)) { extra.push(...sec.body.split('\n')); return; }
    const out: string[] = [];
    if (td.lead) out.push(`<aside class="sum"><b>Resumen de la sección</b>${md(td.lead)}</aside>`);
    const d = flat ? undefined : diagramOf(sec);
    const tb = d ? parseTable(td.body) : null;
    let segs = segments(td.body, sec.title);
    if (d && tb) {
      segs = segs.filter((s) => s.k !== 'mer');
      const mm = /```mermaid\n([\s\S]*?)```/.exec(sec.body)?.[1] ?? '';
      const V = d.View;
      const n = (fc[ch] = (fc[ch] ?? 0) + 1);
      out.push(`<figure class="fig"><h6 class="cap"><b>Figura ${lab(n)}</b><i>${esc(label(sec.title))}</i></h6>${renderToStaticMarkup(<V t={tb} mm={mm} big onPick={() => {}} />)}<p class="note"><i>Nota.</i> ${esc(d.uml)}. Elaboración propia con base en las tablas del documento.</p></figure>`);
    }
    for (const s of segs) {
      if (s.k === 'md') out.push(md(s.text));
      else if (s.k === 'mer') continue;
      else {
        const n = (tc[ch] = (tc[ch] ?? 0) + 1);
        const cap = `<h6 class="cap"><b>Tabla ${lab(n)}</b><i>${esc(s.title)}</i></h6>`;
        const note = s.note ? '<p class="note"><i>Nota.</i> «—» y «sin dato» indican información no disponible en las fuentes consultadas.</p>' : '';
        if (isMatrix(s)) out.push(`${cap}${renderToStaticMarkup(<Matrix head={s.head} rows={s.rows} />).replace(/class="pe-mx"/, 'class="mx"')}${note}`);
        else out.push(`${cap}${renderToStaticMarkup(<table><thead><tr>{s.head.map((h, k) => <th key={k}>{h}</th>)}</tr></thead><tbody>{s.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}><Cell text={c} /></td>)}</tr>)}</tbody></table>)}${note}`);
      }
    }
    rendered.set(idx, out.join('\n'));
  });
  const refs = mergeRefs(extra);

  const date = new Date().toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
  const cover = `<section class="cover"><p class="kick">${flat ? 'Documento de gestión estratégica' : 'Plan estratégico de sistemas de información y tecnologías digitales'}</p><h1>${esc(empresa)}</h1><h2>${esc(titulo)}</h2>${ruc ? `<p>RUC ${esc(ruc)}</p>` : ''}<p>${esc(date)}</p><p class="ia">Documento elaborado con asistencia de inteligencia artificial a partir de las fuentes citadas (APA 7). Las cifras y supuestos marcados deben ser validados por la dirección antes de su aprobación.</p></section>`;
  const toc = `<section class="toc"><h1>Contenido</h1><ol>${flat ? secs.map((x) => `<li><span class="n">${esc(x.n)}</span>${esc(label(x.title))}</li>`).join('') : groups.map((g) => `<li>${esc(g.id.startsWith('c') ? `Capítulo ${ROMAN[+g.id.slice(1)]}. ${CHAPTERS[g.id.slice(1)] ?? ''}` : g.label)}${g.items.length > 1 ? `<ol>${g.items.map((i) => `<li><span class="n">${esc(secs[i].n)}</span>${esc(label(secs[i].title))}</li>`).join('')}</ol>` : ''}</li>`).join('')}</ol></section>`;

  const chapters = groups.map((g) => {
    if (g.id === 'all') return g.items.map((i) => {
      const x = secs[i];
      const isRefs = /^referencias$/i.test(x.title);
      const h = `<h1 class="ch flow${isRefs ? ' brk' : ''}">${x.n ? `${esc(x.n)}. ` : ''}${esc(x.title)}</h1>`;
      return isRefs ? `${h}<ul class="refs">${refs.map((r) => `<li>${renderToStaticMarkup(<RefLine raw={r} />)}</li>`).join('')}</ul>` : `${h}${rendered.get(i) ?? ''}`;
    }).join('\n');
    const head = g.id.startsWith('c') ? `<h1 class="ch"><small>Capítulo ${ROMAN[+g.id.slice(1)]}</small>${esc(CHAPTERS[g.id.slice(1)] ?? '')}</h1>` : g.id === 'res' ? '' : '';
    const parts = g.items.map((i) => {
      const s = secs[i];
      const isRefs = /^referencias$/i.test(s.title);
      const h = g.id.startsWith('c') ? `<h2 class="sec">${esc(s.n)} ${esc(s.title)}</h2>` : `<h1 class="ch">${esc(s.title)}</h1>`;
      return isRefs ? `${h}<ul class="refs">${refs.map((r) => `<li>${renderToStaticMarkup(<RefLine raw={r} />)}</li>`).join('')}</ul>` : `${h}${rendered.get(i) ?? ''}`;
    });
    return head + parts.join('\n');
  }).join('\n');

  const { html: content, wide } = isolateWideTables(cover + toc + chapters);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(`${titulo} · ${empresa}`)}</title><style>:root { --foot: "${cssStr(empresa)} · ${cssStr(titulo)}"; }${CSS}${wide ? WIDE_CSS : ''}</style></head><body>${content}</body></html>`;
}

export function exportPesiPdf(markdown: string, empresa: string, ruc?: string, opts?: { flat?: boolean; titulo?: string }): boolean {
  const html = pesiHtml(markdown, empresa, ruc, opts);
  if (!html) return false;
  printHtml(html);
  return true;
}

