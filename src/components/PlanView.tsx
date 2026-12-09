import { useEffect, useMemo, useRef, useState } from 'react';
import { headingId } from '../lib/quadrants';
import { Markdown } from './Markdown';

interface Sec { n: string; title: string; heading: string; body: string }

/** Parte el documento en sus secciones numeradas (`### 1. Título`); lo anterior al primer `###` es la portada. */
function split(md: string): { lead: string; secs: Sec[] } {
  const parts: string[] = [];
  let cur: string[] = [];
  let fence = false;
  /* Si los capítulos vienen numerados («### 3. Título»), solo esos parten el documento: un «### Misión» dentro de un capítulo es un subtítulo, no otro capítulo. */
  const numbered = /^###\s+\d+(?:\.\d+)*[.)]?\s/m.test(md);
  const brk = numbered ? /^###\s+(?:\d+(?:\.\d+)*[.)]?|[–-])\s/ : /^###\s+(?!#)/;
  for (const l of md.split('\n')) {
    if (/^\s*```/.test(l)) fence = !fence;
    if (!fence && brk.test(l) && cur.length) { parts.push(cur.join('\n')); cur = []; }
    cur.push(l);
  }
  parts.push(cur.join('\n'));
  const hasLead = !brk.test(parts[0].split('\n')[0]);
  const secs = (hasLead ? parts.slice(1) : parts).map((p): Sec => {
    const [first, ...rest] = p.split('\n');
    const heading = first.replace(/^###\s+(?:[–-]\s+)?/, '').replace(/\*\*/g, '').trim();
    const m = heading.match(/^(\d+(?:\.\d+)*)[.)]?\s+(.*)$/);
    return { n: m?.[1] ?? '', title: m?.[2] || heading, heading, body: rest.join('\n').trim() };
  });
  return { lead: hasLead ? parts[0] : '', secs };
}

interface Props { md: string; label: string; empresa?: string; ruc?: string; ts?: number }

/** Título corto para el índice: sin el paréntesis aclaratorio («Direccionamiento estratégico (misión, visión, valores)» → «Direccionamiento estratégico»). */
const short = (t: string) => t.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+con\s+oportunidades.*$/i, '').replace(/\s+/g, ' ').trim() || t;
const isRefs = (t: string) => /referencias|fuentes|bibliograf/i.test(t);
const Arrow = ({ left }: { left?: boolean }) => <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style={{ transform: left ? 'rotate(180deg)' : undefined }}><path d="M5 12h14m0 0-6-6m6 6-6 6" /></svg>;

/**
 * Plan estratégico e Informe de gestión como documento: un capítulo por vez (índice a la izquierda) con encabezados en formato APA 7
 * (nivel 1 centrado en negrita; nivel 2 a la izquierda en negrita; nivel 3 en negrita cursiva), tipografía con serifas y referencias con sangría francesa.
 */
export function PlanView({ md, label, empresa, ruc, ts }: Props) {
  const { lead, secs } = useMemo(() => split(md), [md]);
  const [at, setAt] = useState(0);
  const root = useRef<HTMLElement>(null);
  const safe = Math.min(at, Math.max(0, secs.length - 1));
  const cur = secs[safe];
  const fecha = ts ? new Date(ts).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const mins = useMemo(() => secs.map((x) => Math.max(1, Math.round(x.body.split(/\s+/).filter(Boolean).length / 200))), [secs]);
  const totalMin = mins.reduce((a, b) => a + b, 0);
  const scroller = () => root.current?.closest<HTMLElement>('.ws-panel') ?? null;
  const go = (i: number) => { setAt(Math.max(0, Math.min(secs.length - 1, i))); scroller()?.scrollTo({ top: 0 }); };

  /* Los accesos del menú lateral (subsecciones) abren el capítulo que contiene el encabezado pedido. */
  useEffect(() => {
    const onGoto = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const k = secs.findIndex((x) => headingId(x.heading) === id || x.body.split('\n').some((l) => { const m = l.match(/^#{2,5}\s+(.*?)\s*#*\s*$/); return m && headingId(m[1]) === id; }));
      if (k < 0) return;
      setAt(k);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const sc = scroller(), el = sc?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
        if (sc && el) sc.scrollTo({ top: sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12, behavior: 'smooth' });
        else sc?.scrollTo({ top: 0 });
      }));
    };
    window.addEventListener('plan-goto', onGoto);
    return () => window.removeEventListener('plan-goto', onGoto);
  }, [secs]);
  useEffect(() => { setAt(0); }, [md]);
  /* Avisa al menú lateral qué capítulo se lee, para resaltarlo. */
  useEffect(() => { if (cur) window.dispatchEvent(new CustomEvent('plan-at', { detail: headingId(cur.heading) })); }, [cur]);

  return (
    <article ref={root} className="tw-iso rs-glass pl" aria-label={label}>
      <header className="pl-top">
        <div className="pl-top-t">
          <span className="rs-lbl">{label}</span>
          <h2>{empresa || label}</h2>
        </div>
        <div className="pl-chips">
          {ruc && <span className="pl-chip mono">RUC {ruc}</span>}
          {fecha && <span className="pl-chip">{fecha}</span>}
          {secs.length > 1 && <span className="pl-chip">{secs.length} capítulos · ≈ {totalMin} min</span>}
          <span className="pl-chip">APA 7</span>
        </div>
      </header>

      <div className="pl-grid">
        {secs.length > 1 && (
          <nav className="pl-index" aria-label="Capítulos">
            <span className="rs-lbl pl-index-h">Contenido</span>
            <ol>
              {secs.map((x, i) => (
                <li key={i}>
                  <button type="button" className={i === safe ? 'on' : ''} aria-current={i === safe ? 'true' : undefined} title={x.title} onClick={() => go(i)}>
                    <b>{x.n ? x.n.padStart(2, '0') : '·'}</b><span>{short(x.title)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <section className="pl-page" aria-live="polite">
          <div className="pl-paper">
            {lead.trim() && safe === 0 && <div className="pl-lead pl-doc md"><Markdown text={lead.replace(/^\s*#{1,2}\s[^\n]*\n?/, '')} /></div>}
            {cur && (
              <>
                <p className="pl-meta">{cur.n ? `Capítulo ${cur.n} de ${secs.length}` : `${safe + 1} de ${secs.length}`} · ≈ {mins[safe]} min de lectura</p>
                <h3 className="pl-h1" id={headingId(cur.heading)}>{cur.title}</h3>
                <div className={`pl-doc md${isRefs(cur.title) ? ' pl-refs' : ''}`}><Markdown text={cur.body} /></div>
              </>
            )}
          </div>
          {secs.length > 1 && (
            <div className="pl-pager">
              <button type="button" className="rs-btn" disabled={safe === 0} onClick={() => go(safe - 1)}><Arrow left />{safe > 0 ? short(secs[safe - 1].title) : 'Anterior'}</button>
              <span className="pl-pos">{safe + 1} / {secs.length}</span>
              <button type="button" className="rs-btn solid" disabled={safe === secs.length - 1} onClick={() => go(safe + 1)}>{safe < secs.length - 1 ? short(secs[safe + 1].title) : 'Siguiente'}<Arrow /></button>
            </div>
          )}
        </section>
      </div>
      <footer className="pl-foot">Documento generado por Estratega Empresarial a partir de las fuentes citadas (APA 7). Las cifras y supuestos marcados deben ser validados por la dirección antes de su aprobación.</footer>
    </article>
  );
}
