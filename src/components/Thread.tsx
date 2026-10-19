import { useEffect, useRef } from 'react';
import { activeChat, useStore } from '../lib/store';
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

  /* Al cambiar de conversación se baja al final sin animación. */
  useEffect(() => { stream.current?.scrollTo({ top: stream.current.scrollHeight, behavior: 'auto' }); }, [chatId]);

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
    <section className="stream" ref={stream} aria-live="polite" aria-label="Conversación">
      {!count && <Welcome />}
      <div className="thread">
        {chat?.messages.map((m) => <MessageView key={m.id} chatId={chat.id} m={m} title={chat.title} />)}
        {progress && <ProgressView progress={progress} />}
      </div>
    </section>
  );
}
