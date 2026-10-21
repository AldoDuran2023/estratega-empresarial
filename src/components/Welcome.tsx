import { EXAMPLE_TEXT } from '../lib/constants';
import { hooks } from '../lib/flow';
import { openChat, requestFocus, setDraft, setState, toast, useStore } from '../lib/store';
import { Icon, type IconName } from './Icon';

const ACTIONS: { id: string; icon: IconName; title: string; sub: string; run: () => void }[] = [
  { id: 'ruc', icon: 'building', title: 'Nombre y sitio web', sub: 'Obligatorios para identificar la empresa', run: requestFocus },
  { id: 'docs', icon: 'paperclip', title: 'Subir documentos', sub: 'PDF con texto, TXT, CSV, MD o JSON', run: () => hooks.openFilePicker() },
  { id: 'web', icon: 'globe', title: 'Analizar una página web', sub: 'Pega la URL de la empresa', run: () => setState({ urlDialog: true }) },
  { id: 'example', icon: 'check-circle', title: 'Probar con un ejemplo', sub: 'Empresa de ejemplo con su RUC', run: () => { setDraft({ text: EXAMPLE_TEXT }); requestFocus(); toast('Ejemplo cargado: revisa el texto y pulsa Enviar.'); } },
];

export function Welcome() {
  const chats = useStore((st) => st.chats);
  const recent = chats.filter((c) => c.messages.length).sort((a, b) => b.updated - a.updated).slice(0, 2);
  return (
    <div className="welcome">
      <div className="orb" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 21 9.5 17.5 20h-11L3 9.5 12 3Z" /><path d="M12 3v8m0 0L3 9.5M12 11l9-1.5M12 11l-5.5 9M12 11l5.5 9" opacity=".55" /></svg></div>
      <h2>Análisis estratégico de empresas peruanas</h2>
      <p className="lead">Indica el nombre de la empresa y la URL de su sitio web (si no los tienes, busco posibles empresas y tú eliges). Tú confirmas que es la correcta y recién entonces investigamos en fuentes confiables y entregamos un Plan estratégico (12 secciones) y un Informe de gestión (13 secciones), con anexos de PESTEL, Porter, perfil competitivo, FODA y matriz BCG, todo citado en APA 7.</p>
      <ol className="steps"><li><b>1</b>Identifica</li><li><b>2</b>Confirma</li><li><b>3</b>Investiga</li><li><b>4</b>Informe PDF</li></ol>
      <div className="cards">
        {ACTIONS.map((a, i) => (
          <button className="card" key={a.id} onClick={a.run} style={{ ['--i' as string]: i }}><span><Icon name={a.icon} /></span><b>{a.title}</b><small>{a.sub}</small><i className="go" aria-hidden="true"><Icon name="arrow-up" /></i></button>
        ))}
      </div>
      {recent.length > 0 && (
        <div className="recent">
          <h3>Continuar donde lo dejaste</h3>
          <ul>{recent.map((c) => <li key={c.id}><button onClick={() => openChat(c.id)}><Icon name="building" /><span><b>{c.title}</b><small>{c.flow.empresa?.ruc ? `RUC ${c.flow.empresa.ruc}` : 'Conversación'}</small></span><Icon name="history" /></button></li>)}</ul>
        </div>
      )}
    </div>
  );
}
