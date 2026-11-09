import { useMemo } from 'react';
import { moveReferencesToEnd } from '../lib/references';
import { getChat, setState } from '../lib/store';
import { empresaInfo, workspaceTabs } from '../lib/workspace';
import type { Message as Msg } from '../lib/types';
import { CardView } from './Cards';
import { Icon } from './Icon';

function MetaTags({ files, urls }: { files: string[]; urls: string[] }) {
  const tags = [...urls.slice(0, 3).map((u) => ['link', u.replace(/^https?:\/\//, '')] as const), ...files.map((f) => ['file', f] as const)];
  if (!tags.length) return null;
  return <div className="msg-meta">{tags.map(([i, t], k) => <span className="tag" key={k}><Icon name={i} />{t}</span>)}</div>;
}

export function MessageView({ chatId, m }: { chatId: string; m: Msg }) {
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
  /* El informe completo vive en el panel de análisis; en el chat queda un aviso corto. */
  const chat = getChat(chatId);
  const nSec = chat ? workspaceTabs(report, empresaInfo(chat)).length : 1;
  return (
    <article className="msg agent" data-id={m.id}>
      <div className="agent-row">
        <div className="avatar" aria-hidden="true">E</div>
        <div className="body done-note">
          <Icon name="check-circle" />
          <div>
            <b>Informe listo</b>
            <small>{nSec} {nSec === 1 ? 'sección' : 'secciones'} en el panel de análisis. Para analizar otra empresa, usa «Otra empresa».</small>
            <button className="btn ghost sm" onClick={() => setState({ chatPane: false })}>Ver informe</button>
          </div>
        </div>
      </div>
    </article>
  );
}
