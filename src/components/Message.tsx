import { useMemo } from 'react';
import { moveReferencesToEnd } from '../lib/references';
import { download, slug } from '../lib/utils';
import { regenerate } from '../lib/flow';
import { exportPdf } from '../lib/pdf';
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
  const err = m.role === 'error';
  const copy = async () => { try { await navigator.clipboard.writeText(report || m.text); toast('Copiado.'); } catch { toast('No se pudo copiar.', true); } };
  return (
    <article className={`msg agent${err ? ' error' : ' report'}`} data-id={m.id}>
      <div className="agent-row">
        <div className="avatar" aria-hidden="true">E</div>
        <div className={`body${err ? '' : ' md'}`}>{err ? m.text : <Markdown text={report} />}</div>
      </div>
      <div className="actions">
        <button className="icon-btn" onClick={copy} title="Copiar" aria-label="Copiar respuesta"><Icon name="copy" /></button>
        {m.role === 'agent' && m.meta?.run && <button className="icon-btn" onClick={() => regenerate(chatId, m.id)} title="Regenerar" aria-label="Regenerar respuesta"><Icon name="refresh" /></button>}
        <button className="icon-btn" onClick={() => download(`${slug(title)}.md`, report || m.text)} title="Descargar .md" aria-label="Descargar respuesta"><Icon name="download" /></button>
        {!err && <button className="icon-btn" onClick={() => exportPdf(title, report || m.text)} title="Descargar PDF" aria-label="Descargar informe en PDF"><Icon name="file" /></button>}
      </div>
    </article>
  );
}
