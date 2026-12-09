import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CODE_RE, codeCat } from '../lib/cat';
import { parseTable, type Table } from '../lib/mdtables';
import { CHAPTERS, groupSections, mergeRefs, readMin, segments, splitPesi, tidy, type PSec, type Seg } from '../lib/pesi';
import { headingId } from '../lib/quadrants';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ActivityDiagram, ClassDiagram, ComponentDiagram, DeploymentDiagram, LayersDiagram, UseCaseDiagram, type DiagramProps } from './UmlDiagrams';

/**
 * Plan estratégico de SI y TD (PESI) como documento: capítulos I–IV de la guía y cierre, un índice lateral que dice dónde se está,
 * tablas concisas en formato APA 7, diagramas UML/BPMN para cada arquitectura y todas las referencias reunidas al final.
 */

const BOOK = 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10';
const CHEV = 'm9 6 6 6-6 6';
const ARROW = 'M5 12h14m0 0-6-6m6 6-6 6';

const Dep = (p: DiagramProps) => <DeploymentDiagram {...p} />;
export const DIAGRAMS: { n: string; re: RegExp; uml: string; View: (p: DiagramProps) => ReactNode }[] = [
  { n: '3.1', re: /modelo general/i, uml: 'Diagrama de capas (UML)', View: LayersDiagram },
  { n: '3.2', re: /procesos/i, uml: 'Diagrama de procesos (BPMN 2.0)', View: ActivityDiagram },
  { n: '3.3', re: /casos de uso/i, uml: 'Diagrama de casos de uso (UML)', View: UseCaseDiagram },
  { n: '3.4', re: /aplicaciones/i, uml: 'Diagrama de componentes (UML)', View: ComponentDiagram },
  { n: '3.5', re: /entidades/i, uml: 'Diagrama de clases (UML)', View: ClassDiagram },
  { n: '3.6', re: /comunicaciones/i, uml: 'Diagrama de despliegue (UML)', View: Dep },
];
export const diagramOf = (s: PSec) => DIAGRAMS.find((d) => d.n === s.n) ?? (/^3\./.test(s.n) ? DIAGRAMS.find((d) => d.re.test(s.title)) : undefined);

/* ------------------------------------------------------------------ texto en línea de las celdas */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);
  return <>{parts.map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(p)) return <em key={i}>{p.slice(1, -1)}</em>;
    const out: ReactNode[] = []; let last = 0;
    for (const m of p.matchAll(CODE_RE)) {
      const cat = codeCat(m[0]); if (!cat) continue;
      if (m.index! > last) out.push(p.slice(last, m.index));
      out.push(<span key={`${i}-${m.index}`} className="cchip" data-c={cat}>{m[0]}</span>); last = m.index! + m[0].length;
    }
    out.push(p.slice(last));
    return <Fragment key={i}>{out}</Fragment>;
  })}</>;
}
export const Cell = ({ text }: { text: string }) => <>{text.split('\n').map((l, i) => <Fragment key={i}>{i > 0 && <br />}<Inline text={l} /></Fragment>)}</>;


/** Matrices 2×2 (FODA, FODA cruzado): pocas columnas y celdas con listas largas; se muestran como cuadrantes, no como tabla. */
const plain = (c: string) => c.replace(/\*\*/g, '').trim();
export const isMatrix = (t: { head: string[]; rows: string[][] }) => t.head.length <= 3 && t.rows.some((r) => r.some((c) => c.split('\n').length > 1 || c.length > 200));
const isLabelRow = (r: string[]) => r.every((c) => plain(c).length > 0 && plain(c).length < 40 && !c.includes('\n'));
const quadCat = (c: string) => { const t = plain(c).toLowerCase(); return /^fortaleza|^fo\b|maxi-maxi/.test(t) ? 'green' : /^oportunidad|^fa\b|maxi-mini/.test(t) ? 'blue' : /^debilidad|^do\b|mini-maxi/.test(t) ? 'amber' : /^amenaza|^da\b|mini-mini/.test(t) ? 'red' : ''; };
export function Matrix({ head, rows }: { head: string[]; rows: string[][] }) {
  const all = [head, ...rows];
  const cols = head.length;
  return (
    <div className="pe-mx" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {all.map((r, i) => (isLabelRow(r) ? r.map((c, k) => <h5 key={`${i}-${k}`} data-c={quadCat(c)}>{plain(c)}</h5>) : r.map((c, k) => (
        <ul key={`${i}-${k}`}>{c.split('\n').filter(Boolean).map((l, j) => <li key={j}><Inline text={l.replace(/^[•\-*]\s+/, '')} /></li>)}</ul>
      ))))}
    </div>
  );
}

export function RefLine({ raw }: { raw: string }) {
  const parts = raw.split(/(\*[^*]+\*|https?:\/\/[^\s)]*[^\s).,;])/g).filter(Boolean);
  return <>{parts.map((x, i) => (/^\*[^*]+\*$/.test(x) ? <em key={i}>{x.slice(1, -1)}</em> : /^https?:\/\//.test(x) ? <a key={i} href={x} target="_blank" rel="noreferrer">{x}</a> : <span key={i}>{x.replace(/\*/g, '')}</span>))}</>;
}

function Dlg({ title, width = '44rem', onClose, children }: { title: string; width?: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogBox label={title} width={width} onClose={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialog-h"><b>{title}</b><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>
        <div className="pt-dialog-b">{children}</div>
      </div>
    </DialogBox>
  );
}

interface Prep { ch: string; sec: PSec; lead: string; segs: Seg[]; dia?: { t: Table; mm: string; d: (typeof DIAGRAMS)[number] }; t0: number; f0: number; isRefs: boolean }
interface Props { md: string; empresa?: string; ruc?: string; ts?: number; /** Título del documento; por omisión, el PESI. */ title?: string; /** Documento sin capítulos agrupados (Plan estratégico, Informe de gestión): lista plana de secciones. */ flat?: boolean }

export function PesiView({ md, ts, title = 'Plan estratégico de SI y TD (PESI)', flat = false }: Props) {
  const secs = useMemo(() => splitPesi(md), [md]);
  const hasClosing = useMemo(() => secs.some((s) => /^conclusiones$/i.test(s.title)) && secs.some((s) => /^recomendaciones$/i.test(s.title)), [secs]);
  const { prep, refs } = useMemo(() => {
    const extra: string[] = [];
    const tc: Record<string, number> = {}, fc: Record<string, number> = {};
    const prep = secs.map((sec): Prep => {
      const ch = flat ? '' : sec.n.match(/^(\d+)/)?.[1] ?? '';
      const t = tc[ch] ?? 0, f = fc[ch] ?? 0;
      const isRefs = /^referencias$/i.test(sec.title);
      const td = tidy(sec.body, hasClosing);
      extra.push(...td.refs);
      if (isRefs) { extra.push(...sec.body.split('\n')); return { ch, sec, lead: '', segs: [], t0: t, f0: f, isRefs }; }
      const segs = segments(td.body, sec.title);
      const d = flat ? undefined : diagramOf(sec);
      const tb = d ? parseTable(td.body) : null;
      const dia = d && tb ? { t: tb, mm: /```mermaid\n([\s\S]*?)```/.exec(sec.body)?.[1] ?? '', d } : undefined;
      const p: Prep = { ch, sec, lead: td.lead, segs: dia ? segs.filter((s) => s.k !== 'mer') : segs, dia, t0: t, f0: f, isRefs };
      tc[ch] = t + p.segs.filter((s) => s.k === 'tbl').length; fc[ch] = f + (dia ? 1 : 0);
      return p;
    });
    return { prep, refs: mergeRefs(extra) };
  }, [secs, hasClosing, flat]);

  const groups = useMemo(() => groupSections(secs, flat), [secs, flat]);
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  const [pick, setPick] = useState<{ t: Table; i: number } | null>(null);
  const [big, setBig] = useState<Prep | null>(null);
  const root = useRef<HTMLElement>(null);
  useEffect(() => { setAt(0); setSeen(new Set([0])); }, [md]);
  const safe = Math.min(at, Math.max(0, prep.length - 1));
  const cur = prep[safe];
  const grp = groups.find((g) => g.items.includes(safe));
  const scroller = () => root.current?.closest<HTMLElement>('.ws-panel') ?? null;
  const go = (i: number) => { const k = Math.max(0, Math.min(prep.length - 1, i)); setAt(k); setSeen((s) => new Set(s).add(k)); scroller()?.scrollTo({ top: 0 }); };
  const jump = (id: string) => root.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  if (!cur || prep.length < 3) return null;

  const fecha = ts ? new Date(ts).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const mins = readMin(secs.map((s) => s.body).join(' '));
  const refIdx = prep.findIndex((p) => p.isRefs);
  const lab = (k: number) => (cur.ch ? `${cur.ch}.${k}` : `${k}`);
  const num = (s: PSec) => (s.n ? s.n : '');
  const label = (s: PSec) => s.title.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

  /* Índice de la sección actual (encabezados, tablas y figuras) para el panel derecho. */
  const outline: { id: string; label: string; kind: 'h' | 't' | 'f' | 's'; lv?: number }[] = [];
  if (cur.lead) outline.push({ id: 'pe-sum', label: 'Resumen', kind: 's' });
  if (cur.dia) outline.push({ id: `pe-f-${cur.f0 + 1}`, label: `Figura ${lab(cur.f0 + 1)}`, kind: 'f' });
  let tn = cur.t0;
  cur.segs.forEach((s) => {
    if (s.k === 'md') s.text.split('\n').forEach((l) => { const m = l.match(/^(#{3,4})\s+(.*)$/); if (m) outline.push({ id: headingId(m[2].replace(/\*\*/g, '')), label: m[2].replace(/\*\*/g, '').replace(/^(?:matriz|fase)\s+/i, (x) => x), kind: 'h', lv: m[1].length }); });
    else if (s.k === 'tbl') { tn++; outline.push({ id: `pe-t-${tn}`, label: `Tabla ${lab(tn)}`, kind: 't' }); }
  });

  const Diagram = ({ p, large }: { p: Prep; large?: boolean }) => {
    const V = p.dia!.d.View;
    return <V t={p.dia!.t} mm={p.dia!.mm} big={large} onPick={(i) => setPick({ t: p.dia!.t, i })} />;
  };

  let tNum = cur.t0;
  const body = cur.isRefs ? (
    <>
      <p className="pe-refs-n">{refs.length} referencias en formato APA 7, reunidas de todo el documento y en orden alfabético.</p>
      <ul className="pe-refs">{refs.map((r, i) => <li key={i}><RefLine raw={r} /></li>)}</ul>
    </>
  ) : (
    <>
      {cur.lead && <aside className="pe-sum" id="pe-sum"><span className="rs-lbl">Resumen de la sección</span><div className="pl-doc md"><Markdown text={cur.lead} /></div></aside>}
      {cur.dia && (
        <figure className="pe-fig" id={`pe-f-${cur.f0 + 1}`}>
          <figcaption><span><b>Figura {lab(cur.f0 + 1)}</b><i>{label(cur.sec)}</i></span><button type="button" className="rs-btn" onClick={() => setBig(cur)}>Ampliar</button></figcaption>
          <div className="pe-canvas"><Diagram p={cur} /></div>
          <p className="pe-note"><i>Nota.</i> {cur.dia.d.uml}. Pulsa un elemento para ver su detalle.</p>
        </figure>
      )}
      {cur.segs.map((s, i) => {
        if (s.k === 'md') return <div key={i} className="pl-doc md"><Markdown text={s.text} /></div>;
        if (s.k === 'mer') return <div key={i} className="pl-doc md"><Markdown text={'```mermaid\n' + s.code + '\n```'} /></div>;
        tNum++;
        return (
          <figure key={i} className="pe-tbl" id={`pe-t-${tNum}`}>
            <figcaption><b>Tabla {lab(tNum)}</b><i>{s.title}</i></figcaption>
            {isMatrix(s) ? <Matrix head={s.head} rows={s.rows} /> : (
              <div className="pe-scroll">
                <table className={s.rows.every((r) => r[0].length <= 26 && !r[0].includes('\n')) ? 'idc' : ''}>
                  <thead><tr>{s.head.map((h, k) => <th key={k}>{h}</th>)}</tr></thead>
                  <tbody>{s.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}><Cell text={c} /></td>)}</tr>)}</tbody>
                </table>
              </div>)}
            {s.note && <p className="pe-note"><i>Nota.</i> «—» y «sin dato» indican información no disponible en las fuentes consultadas.</p>}
          </figure>
        );
      })}
    </>
  );

  return (
    <article ref={root} className="tw-iso rs-glass rs pe" aria-label={title}>
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={BOOK} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>{title}</h2><p>{[fecha, `${prep.length} secciones · ≈ ${mins} min`, 'APA 7'].filter(Boolean).join(' · ')}</p></div>
        <div className="pt-actions">{refIdx >= 0 && <button type="button" className="rs-btn" onClick={() => go(refIdx)}>Referencias <em className="pe-cnt">{refs.length}</em></button>}</div>
      </header>

      <div className="pe-grid">
        <nav className="pe-rail" aria-label="Contenido del documento">
          <div className="pe-rail-h"><span className="rs-lbl">Contenido</span><em>{seen.size} de {prep.length} vistas</em></div>
          <u className="pe-prog"><s style={{ width: `${(seen.size / prep.length) * 100}%` }} /></u>
          <ol className="pe-chs">
            {groups.map((g) => {
              if (g.id === 'all') return <li key={g.id} className="on flat"><ul>{g.items.map((i) => (<li key={i}><button type="button" className={`${i === safe ? 'on' : ''}${seen.has(i) && i !== safe ? ' seen' : ''}`} aria-current={i === safe ? 'true' : undefined} onClick={() => go(i)}><b>{num(prep[i].sec) || '·'}</b><span>{label(prep[i].sec)}</span></button></li>))}</ul></li>;
              const on = g === grp, done = g.items.filter((i) => seen.has(i)).length;
              return (
                <li key={g.id} className={on ? 'on' : ''}>
                  <button type="button" className="pe-ch" aria-expanded={on} onClick={() => go(g.items[0])}>
                    <span className="pe-ch-t">{g.label}</span><em>{done}/{g.items.length}</em>
                    <Ico d={CHEV} size={13} c="currentColor" />
                  </button>
                  {on && g.items.length > 1 && (
                    <ul>{g.items.map((i) => (
                      <li key={i}><button type="button" className={`${i === safe ? 'on' : ''}${seen.has(i) && i !== safe ? ' seen' : ''}`} aria-current={i === safe ? 'true' : undefined} onClick={() => go(i)}>
                        <b>{num(prep[i].sec) || '·'}</b><span>{label(prep[i].sec)}</span>
                      </button></li>))}
                    </ul>)}
                </li>);
            })}
          </ol>
        </nav>

        <section className="pe-main" aria-live="polite">
          <label className="pe-sel"><span className="rs-lbl">Sección</span>
            <select value={safe} onChange={(e) => go(+e.target.value)}>{prep.map((p, i) => <option key={i} value={i}>{num(p.sec) ? `${num(p.sec)} · ` : ''}{label(p.sec)}</option>)}</select>
          </label>
          <div className="pl-paper pe-paper">
            <p className="pl-meta">{flat ? `Sección ${safe + 1} de ${prep.length}` : grp && grp.id.startsWith('c') ? `Capítulo ${grp.label.split(' · ')[0]} · ${CHAPTERS[grp.id.slice(1)]}` : grp?.label} · ≈ {readMin(cur.sec.body)} min</p>
            <h3 className="pl-h1">{num(cur.sec) && <span className="pe-n">{num(cur.sec)}</span>}{cur.sec.title}</h3>
            {body}
          </div>
          <div className="pl-pager">
            <button type="button" className="rs-btn" disabled={safe === 0} onClick={() => go(safe - 1)}><span className="pe-ar l"><Ico d={ARROW} size={14} c="currentColor" /></span>{safe > 0 ? label(prep[safe - 1].sec) : 'Anterior'}</button>
            <span className="pl-pos">{safe + 1} / {prep.length}</span>
            <button type="button" className="rs-btn solid" disabled={safe === prep.length - 1} onClick={() => go(safe + 1)}>{safe < prep.length - 1 ? label(prep[safe + 1].sec) : 'Siguiente'}<Ico d={ARROW} size={14} c="currentColor" /></button>
          </div>
        </section>

        {outline.length > 0 && (
          <aside className="pe-out" aria-label="En esta sección">
            <span className="rs-lbl">En esta sección</span>
            <ul>{outline.map((o, i) => <li key={i} className={`k-${o.kind}${o.lv === 4 ? ' sub' : ''}`}><button type="button" onClick={() => jump(o.id)}>{o.label}</button></li>)}</ul>
          </aside>
        )}
      </div>

      {pick && (
        <Dlg title={pick.t.rows[pick.i][0]} onClose={() => setPick(null)}>
          <dl className="sd-fields">{pick.t.head.map((h, k) => (k > 0 && pick.t.rows[pick.i][k] ? <div key={k}><dt className="rs-lbl">{h.replace(/\s*\(.*$/, '')}</dt><dd>{pick.t.rows[pick.i][k]}</dd></div> : null))}</dl>
        </Dlg>
      )}
      {big?.dia && <Dlg title={`${label(big.sec)} · ${big.dia.d.uml}`} width="80rem" onClose={() => setBig(null)}><div className="ar-big"><Diagram p={big} large /></div></Dlg>}
    </article>
  );
}

