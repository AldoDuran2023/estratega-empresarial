import { useEffect, useRef, useState } from 'react';
import { activeChat, useStore } from '../lib/store';
import { Icon } from './Icon';
import { MessageView } from './Message';
import { ProgressView } from './Progress';
import { Welcome } from './Welcome';

export function Thread() {
  const chat = useStore((s) => activeChat(s));
  const progress = useStore((s) => s.progress);
  const stream = useRef<HTMLElement>(null);
  const last = chat?.messages[chat.messages.length - 1];
  const count = chat?.messages.length ?? 0;
  const chatId = chat?.id;
  const [away, setAway] = useState(false);

  /* El botón aparece cuando se sube más de ~300 px respecto al final. */
  const onScroll = () => {
    const el = stream.current;
    if (el) setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 300);
  };
  const toBottom = () => stream.current?.scrollTo({ top: stream.current.scrollHeight, behavior: 'smooth' });

  /* Al cambiar de conversación se baja al final sin animación. */
  useEffect(() => { stream.current?.scrollTo({ top: count ? stream.current.scrollHeight : 0, behavior: 'auto' }); }, [chatId]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Mensaje nuevo: el del usuario baja al final; la respuesta del agente se muestra desde su inicio. */
  useEffect(() => {
    const el = stream.current;
    if (!el || !last) return;
    if (last.role === 'user') el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    else el.querySelector(`[data-id="${last.id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.id]);

  useEffect(() => { if (progress) stream.current?.scrollTo({ top: stream.current.scrollHeight, behavior: 'smooth' }); }, [!!progress, count]);

  return (
    <div className="stream-wrap">
      <section className="stream" ref={stream} onScroll={onScroll} aria-live="polite" aria-label="Conversación">
        {!count && <Welcome />}
        <div className="thread">
          {chat?.messages.map((m) => <MessageView key={m.id} chatId={chat.id} m={m} />)}
          {progress && <ProgressView progress={progress} />}
        </div>
      </section>
      {away && count > 0 && <button className="to-bottom" onClick={toBottom} aria-label="Ir al final de la conversación" title="Ir al final"><Icon name="arrow-down" /></button>}
    </div>
  );
}
