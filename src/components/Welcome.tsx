import { EXAMPLE_TEXT } from '../lib/constants';
import { hooks } from '../lib/flow';
import { requestFocus, setDraft, setState, toast } from '../lib/store';
import { Icon, type IconName } from './Icon';

const ACTIONS: { id: string; icon: IconName; title: string; sub: string; run: () => void }[] = [
  { id: 'ruc', icon: 'building', title: 'Buscar por RUC o nombre', sub: 'Empresas peruanas', run: requestFocus },
  { id: 'docs', icon: 'paperclip', title: 'Subir documentos', sub: 'PDF con texto, TXT, CSV, MD o JSON', run: () => hooks.openFilePicker() },
  { id: 'web', icon: 'globe', title: 'Analizar una página web', sub: 'Pega la URL de la empresa', run: () => setState({ urlDialog: true }) },
  { id: 'example', icon: 'check-circle', title: 'Probar con un ejemplo', sub: 'Empresa de ejemplo con su RUC', run: () => { setDraft({ text: EXAMPLE_TEXT }); requestFocus(); toast('Ejemplo cargado: revisa el texto y pulsa Enviar.'); } },
];

export function Welcome() {
  return (
    <div className="welcome">
      <div className="orb" aria-hidden="true"><Icon name="chart" /></div>
      <h2>Análisis estratégico de empresas peruanas</h2>
      <p className="lead">Indica el RUC o el nombre de la empresa. Tú confirmas que es la correcta y recién entonces investigamos con fuentes verificables y entregamos un informe con PEST, 5 Fuerzas de Porter, FODA, misión, visión y valores, y sus KPI.</p>
      <ol className="steps"><li><b>1</b>Identifica</li><li><b>2</b>Confirma</li><li><b>3</b>Investiga</li><li><b>4</b>Informe PDF</li></ol>
      <div className="cards">
        {ACTIONS.map((a) => (
          <button className="card" key={a.id} onClick={a.run}><span><Icon name={a.icon} /></span><b>{a.title}</b><small>{a.sub}</small></button>
        ))}
      </div>
    </div>
  );
}
