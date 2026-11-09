import { cardText } from './Cards';
import { exportPdf } from '../lib/pdf';
import { moveReferencesToEnd } from '../lib/references';
import { companyReports, foreignRuc, toolsLabel } from '../lib/report';
import { activeChat, newChat, setState, toast, useStore } from '../lib/store';
import { download, slug } from '../lib/utils';
import { Icon } from './Icon';
import { ThemeButton } from './ThemeToggle';

export function Topbar({ dark }: { dark: boolean }) {
  const chat = useStore((s) => activeChat(s));
  const hidden = useStore((s) => s.sidebarHidden);
  const sending = useStore((st) => st.sending);
  const has = !!chat?.messages.length;
  const emp = chat?.flow.empresa;
  const sub = has ? (emp ? `${emp.ruc ? 'RUC ' + emp.ruc : 'Empresa confirmada'}${emp.estado ? ' · ' + emp.estado : ''}${emp.condicion ? ' · ' + emp.condicion : ''}` : 'Identificando la empresa') : 'Agente de estrategia empresarial';

  const exportChat = () => {
    if (!chat || !chat.messages.length) return toast('No hay nada que descargar.', true);
    const body = chat.messages.map((m) => {
      const who = m.role === 'user' ? 'Tú' : 'Agente';
      const t = m.role === 'card' ? cardText(m) : m.role === 'agent' ? moveReferencesToEnd(m.text) : m.text;
      return t ? `**${who}:**\n\n${t}` : '';
    }).filter(Boolean).join('\n\n---\n\n');
    download(`${slug(chat.title)}.md`, `# ${chat.title}\n\n${body}`);
  };

  /* Solo los informes de una empresa: nunca se juntan análisis de empresas distintas en un mismo PDF. */
  const exportPdfChat = () => {
    const reports = chat ? companyReports(chat) : [];
    if (!chat || !reports.length) return toast('Aún no hay un informe para exportar.', true);
    const run = reports[reports.length - 1].run;
    const other = foreignRuc(reports[reports.length - 1].text, run);
    if (other) return toast(`El informe nombra otro RUC (${other}). No se exporta para no mezclar empresas.`, true, 7000);
    exportPdf({ empresa: run?.nombre || emp?.razon_social || chat.title, ruc: run?.ruc, herramientas: toolsLabel(run), markdown: reports.map((r) => r.text).join('\n\n---\n\n') });
  };

  return (
    <header className="topbar">
      {sending && <i className="top-load" aria-hidden="true" />}
      <button className={`icon-btn tb-menu${hidden ? '' : ' only-mobile'}`} onClick={() => setState({ sidebarOpen: true, sidebarHidden: false })} aria-label="Abrir menú" title="Mostrar barra lateral"><Icon name="menu" /></button>
      <div className="top-title">
        <h1>{has ? chat!.title : 'Nuevo análisis'}</h1>
        <span className="top-sub">{has && emp ? (
          <>
            {emp.ruc && <code className="top-ruc">RUC {emp.ruc}</code>}
            {emp.estado && <span className={`top-st ${/^activo$/i.test(emp.estado) ? 'ok' : 'warn'}`}><i />{emp.estado}</span>}
            {emp.condicion && <span className={`top-st ${/^habido$/i.test(emp.condicion) ? 'ok' : 'warn'}`}><i />{emp.condicion}</span>}
            {!emp.ruc && !emp.estado && !emp.condicion && 'Empresa confirmada'}
          </>
        ) : sub}</span>
      </div>
      <div className="top-actions">
        <span className="dot-home" aria-hidden="true" />
        {has && <button className="btn ghost sm" onClick={newChat} title="Analizar otra empresa"><Icon name="plus" /><span className="lbl">Otra empresa</span></button>}
        {has && <button className="btn ghost sm" onClick={exportChat} title="Descargar la conversación en Markdown"><Icon name="download" /><span className="lbl">Conversación</span></button>}
        {has && !!chat && companyReports(chat).length > 0 && <button className="btn solid sm" onClick={exportPdfChat} title="Descargar el informe en PDF"><Icon name="file-text" /><span className="lbl">Informe PDF</span></button>}
        <ThemeButton dark={dark} />
        <button className="icon-btn tb-close" onClick={() => setState({ chatPane: false })} aria-label="Ocultar el chat" title="Ocultar el chat"><Icon name="close" /></button>
      </div>
    </header>
  );
}
