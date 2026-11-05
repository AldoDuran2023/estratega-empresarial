import { useMemo } from 'react';
import { Markdown } from './Markdown';

/** Parte el documento en sus secciones numeradas (`### 1. Título`); lo anterior al primer `###` es la portada. */
function split(md: string): { lead: string; secs: string[] } {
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
  return { lead: hasLead ? parts[0] : '', secs: hasLead ? parts.slice(1) : parts };
}

/** Plan estratégico e Informe de gestión: cada sección numerada es una tarjeta propia, con sus tablas ajustadas al ancho. */
export function PlanView({ md }: { md: string }) {
  const { lead, secs } = useMemo(() => split(md), [md]);
  return (
    <div className="doc">
      {lead.trim() && <div className="md doc-lead"><Markdown text={lead} /></div>}
      {secs.map((s, i) => <section key={i} className="doc-sec md"><Markdown text={s} /></section>)}
    </div>
  );
}
