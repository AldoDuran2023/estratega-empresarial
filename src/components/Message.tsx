import { useMemo } from 'react';
import { moveReferencesToEnd } from '../lib/references';
import { foreignRuc, missingParts, toolsLabel } from '../lib/report';
import { exportPdf } from '../lib/pdf';
import { download, slug } from '../lib/utils';
import { regenerate } from '../lib/flow';
import { toast } from '../lib/store';
import type { Message as Msg } from '../lib/types';
import { CardView } from './Cards';
import { Icon } from './Icon';
import { Markdown } from './Markdown';

function MetaTags({ files, urls }: { files: string[]; urls: string[] }) {
  const tags = [...urls.slice(0, 3).map((u) => ['link', u.replace(/^https?:\/\//, '')] as const), ...files.map((f) => ['file', f] as const)];
  if (!tags.length) return null;
  return <div className="msg-meta">{tags.map(([i, t], k) => <span className="tag" key={k}><Icon name={i} />{t}</span>)}</div>;
}

export function MessageView({ chatId, m, title }: { chatId: string; m: Msg; title: string }) {
  /* Las fuentes y referencias del informe se muestran, copian y descargan al final. */
  const report = useMemo(() => (m.role === 'agent' ? moveReferencesToEnd(m.text) : ''), [m]);
  if (m.role === 'user') {
    return (
      <article className="msg user" data-id={m.id}>
        <div className="bubble">{m.text}</div>
        {m.meta && <MetaTags files={m.meta.files} urls={m.meta.urls} />}
      </article>
    );
  }
  if (m.role === 'card') {
    return (
      <article className="msg agent card-msg" data-id={m.id}>
        <div className="agent-row"><div className="avatar" aria-hidden="true">E</div><div className="card-body"><CardView chatId={chatId} m={m} /></div></div>
      </article>
    );
  }
  if (m.role === 'error') {
    return (
      <article className="msg agent error" data-id={m.id}>
        <div className="agent-row"><div className="avatar" aria-hidden="true">E</div><div className="body"><Icon name="alert" />{m.text}</div></div>
      </article>
    );
  }
  const run = m.meta?.run;
  const empresa = run?.nombre || title;
  const other = foreignRuc(report, run);
  const missing = missingParts(report, run);
  const copy = async () => { try { await navigator.clipboard.writeText(report); toast('Informe copiado.'); } catch { toast('No se pudo copiar.', true); } };
  const pdf = () => {
    if (other) return toast(`Este informe nombra otro RUC (${other}). No se exporta para no mezclar empresas; vuelve a generarlo.`, true, 7000);
    exportPdf({ empresa, ruc: run?.ruc, herramientas: toolsLabel(run), markdown: report });
  };
  return (
    <article className="msg agent report-msg" data-id={m.id}>
      <section className="report">
        <header className="report-head">
          <div>
            <span className="kicker">Informe de análisis estratégico</span>
            <h2>{empresa}</h2>
            <p>{[run?.ruc && `RUC ${run.ruc}`, toolsLabel(run), new Date(m.ts).toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' })].filter(Boolean).join(' · ')}</p>
          </div>
        </header>
        {other && <div className="report-warn" role="alert"><Icon name="alert" />Este informe menciona otro RUC ({other}), distinto al de {empresa}. Revísalo o regenéralo antes de usarlo.</div>}
        {missing.length > 0 && (
          <div className="report-warn partial" role="alert">
            <Icon name="alert" /><span>Informe incompleto: faltan {missing.join(', ')}. La respuesta del agente se cortó antes de terminar.</span>
            {run && <button className="btn solid sm" onClick={() => regenerate(chatId, m.id)}><Icon name="refresh" />Regenerar</button>}
          </div>
        )}
        <div className="body md"><Markdown text={report} /></div>
        <footer className="report-foot">
          <span className="foot-label">Exportar o repetir este informe</span>
          <div className="report-actions">
            <button className="btn solid xs" onClick={pdf} title="Descargar PDF" aria-label="Descargar PDF"><Icon name="file-text" /><span className="lbl">PDF</span></button>
            <button className="btn ghost xs" onClick={() => download(`${slug(empresa)}.md`, report)} title="Descargar Markdown" aria-label="Descargar Markdown"><Icon name="download" /><span className="lbl">Markdown</span></button>
            <button className="btn ghost xs" onClick={copy} title="Copiar informe" aria-label="Copiar informe"><Icon name="copy" /><span className="lbl">Copiar</span></button>
            {run && <button className="btn ghost xs" onClick={() => regenerate(chatId, m.id)} title="Regenerar informe" aria-label="Regenerar informe"><Icon name="refresh" /><span className="lbl">Regenerar</span></button>}
          </div>
        </footer>
      </section>
    </article>
  );
}
