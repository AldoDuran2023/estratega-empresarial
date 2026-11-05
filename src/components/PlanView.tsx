import { useMemo, useState } from 'react';
import { headingId } from '../lib/quadrants';
import { Icon } from './Icon';
import { Markdown } from './Markdown';

interface Sec { n: string; title: string; heading: string; body: string }

/** Parte el documento en sus secciones numeradas (`### 1. Título`); lo anterior al primer `###` es la portada. */
function split(md: string): { lead: string; secs: Sec[] } {
  const parts: string[] = [];
  let cur: string[] = [];
  let fence = false;
  for (const l of md.split('\n')) {
    if (/^\s*```/.test(l)) fence = !fence;
    if (!fence && /^###\s+(?!#)/.test(l) && cur.length) { parts.push(cur.join('\n')); cur = []; }
    cur.push(l);
  }
  parts.push(cur.join('\n'));
  const hasLead = !/^###\s/.test(parts[0]);
  const secs = (hasLead ? parts.slice(1) : parts).map((p): Sec => {
    const [first, ...rest] = p.split('\n');
    const heading = first.replace(/^###\s+/, '').replace(/\*\*/g, '').trim();
    const m = heading.match(/^(\d+)[.)]\s*(.*)$/);
    return { n: m?.[1] ?? '', title: m?.[2] || heading, heading, body: rest.join('\n').trim() };
  });
  return { lead: hasLead ? parts[0] : '', secs };
}

const isExec = (t: string) => /resumen ejecutivo|resumen para/i.test(t);
const isRefs = (t: string) => /referencias|fuentes|bibliograf/i.test(t);

interface Props { md: string; label: string; empresa?: string; ruc?: string; ts?: number }

/**
 * Plan estratégico e Informe de gestión como documento directivo: portada con datos de control, resumen ejecutivo destacado,
 * capítulos numerados que se pueden contraer para una lectura rápida y referencias al final.
 */
export function PlanView({ md, label, empresa, ruc, ts }: Props) {
  const { lead, secs } = useMemo(() => split(md), [md]);
  const [shut, setShut] = useState<Set<number>>(() => new Set());
  const words = useMemo(() => md.split(/\s+/).filter(Boolean).length, [md]);
  const minutes = Math.max(1, Math.round(words / 200));
  const fecha = ts ? new Date(ts).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const toggle = (i: number) => setShut((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const body = secs.map((_, i) => i).filter((i) => !isExec(secs[i].title));
  const allShut = body.length > 0 && body.every((i) => shut.has(i));
  const sections = secs.length;

  return (
    <article className="doc" aria-label={label}>
      <header className="doc-cover">
        <span className="doc-kind">{label}</span>
        <h2>{empresa || label}</h2>
        <dl className="doc-meta">
          {ruc && <div><dt>RUC</dt><dd>{ruc}</dd></div>}
          {fecha && <div><dt>Emitido</dt><dd>{fecha}</dd></div>}
          <div><dt>Contenido</dt><dd>{sections} {sections === 1 ? 'capítulo' : 'capítulos'}</dd></div>
          <div><dt>Lectura</dt><dd>≈ {minutes} min</dd></div>
          <div><dt>Citas</dt><dd>APA 7</dd></div>
        </dl>
        {body.length > 1 && (
          <button type="button" className="doc-all" onClick={() => setShut(allShut ? new Set() : new Set(body))}>
            {allShut ? 'Expandir todos los capítulos' : 'Contraer a resumen ejecutivo'}
          </button>
        )}
      </header>

      {lead.trim() && <div className="md doc-lead"><Markdown text={lead.replace(/^\s*#{1,2}\s[^\n]*\n?/, '')} /></div>}

      {secs.map((s, i) => {
        const closed = shut.has(i), exec = isExec(s.title), refs = isRefs(s.title);
        const id = `doc-sec-${i}`;
        return (
          <section key={i} className={`doc-sec${exec ? ' exec' : ''}${refs ? ' refs' : ''}${closed ? ' closed' : ''}`}>
            <h3 id={headingId(s.heading)} className="doc-h">
              {s.n ? <span className="doc-n" aria-hidden="true">{s.n.padStart(2, '0')}</span> : <span className="doc-n dot" aria-hidden="true" />}
              <span className="doc-t">{s.title}</span>
              {exec && <span className="doc-tag">Para la alta dirección</span>}
              {!exec && (
                <button type="button" className="doc-tg" aria-expanded={!closed} aria-controls={id} onClick={() => toggle(i)} title={closed ? 'Expandir capítulo' : 'Contraer capítulo'}>
                  <Icon name={closed ? 'plus' : 'panel-close'} /><span className="sr-only">{closed ? 'Expandir' : 'Contraer'} {s.title}</span>
                </button>
              )}
            </h3>
            {!closed && <div id={id} className="md doc-body"><Markdown text={s.body} /></div>}
          </section>
        );
      })}

      <footer className="doc-foot">Documento generado por Estratega Empresarial a partir de las fuentes citadas (APA 7). Las cifras y supuestos marcados deben ser validados por la dirección antes de su aprobación.</footer>
    </article>
  );
}
