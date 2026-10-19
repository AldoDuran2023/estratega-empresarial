import { cardText } from './Cards';
import { moveReferencesToEnd } from '../lib/references';
import { activeChat, setState, toast, useStore } from '../lib/store';
import { download, slug } from '../lib/utils';
import { Icon } from './Icon';
import { ThemeButton } from './ThemeToggle';

export function Topbar({ dark }: { dark: boolean }) {
  const chat = useStore((s) => activeChat(s));
  const has = !!chat?.messages.length;
  const emp = chat?.flow.empresa;
  const sub = has ? (emp ? `${emp.razon_social || emp.nombre || ''}${emp.ruc ? ' · RUC ' + emp.ruc : ''}` : 'Identificando la empresa') : 'Agente de estrategia empresarial';

  const exportChat = () => {
    if (!chat || !chat.messages.length) return toast('No hay nada que descargar.', true);
    const body = chat.messages.map((m) => {
      const who = m.role === 'user' ? 'Tú' : 'Agente';
      const t = m.role === 'card' ? cardText(m) : m.role === 'agent' ? moveReferencesToEnd(m.text) : m.text;
      return t ? `**${who}:**\n\n${t}` : '';
    }).filter(Boolean).join('\n\n---\n\n');
    download(`${slug(chat.title)}.md`, `# ${chat.title}\n\n${body}`);
  };

  return (
    <header className="topbar">
      <button className="icon-btn only-mobile" onClick={() => setState({ sidebarOpen: true })} aria-label="Abrir menú"><Icon name="menu" /></button>
      <div className="top-title">
        <h1>{has ? chat!.title : 'Nuevo análisis'}</h1>
        <span className="top-sub">{sub}</span>
      </div>
      <div className="top-actions">
        <ThemeButton dark={dark} />
        <button className="icon-btn" onClick={exportChat} aria-label="Descargar conversación (.md)" title="Descargar conversación"><Icon name="download" /></button>
      </div>
    </header>
  );
}
