import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { testConnection } from '../lib/api';
import { deleteChat, getChat, saveSettings, setDraft, setState, toast, useStore } from '../lib/store';
import type { Settings } from '../lib/types';
import { Icon } from './Icon';

function Modal({ open, onClose, labelledBy, children }: { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={labelledBy} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && children}
    </dialog>
  );
}

const Header = ({ id, title, onClose }: { id: string; title: string; onClose: () => void }) => (
  <header><h3 id={id}>{title}</h3><button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button></header>
);

/* ---------------------------------------------------------------- URL del sitio web */
export function UrlDialog() {
  const open = useStore((s) => s.urlDialog);
  const urls = useStore((s) => s.draft.urls);
  const [main, setMain] = useState('');
  const [extra, setExtra] = useState('');
  useEffect(() => { if (open) { setMain(urls?.main ?? ''); setExtra(urls?.extra.join('\n') ?? ''); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => setState({ urlDialog: false });
  const save = (e: FormEvent) => {
    e.preventDefault();
    const m = main.trim();
    const ex = extra.split('\n').map((x) => x.trim()).filter((x) => /^https?:\/\/\S+$/.test(x)).slice(0, 2);
    setDraft({ urls: m ? { main: m, extra: ex } : null });
    close();
  };
  return (
    <Modal open={open} onClose={close} labelledBy="urlTitle">
      <form className="dlg" onSubmit={save}>
        <Header id="urlTitle" title="URL del sitio web" onClose={close} />
        <div className="dlg-body">
          <label className="field"><span>Dirección principal</span>
            <input type="url" value={main} onChange={(e) => setMain(e.target.value)} placeholder="https://www.empresa.com" inputMode="url" required autoFocus />
            <small>Sitio oficial de la empresa: sirve para identificarla y como fuente. Si adjuntas documentos, se leerá junto con ellos y no se buscará en internet.</small></label>
          <label className="field"><span>Páginas adicionales <em>(opcional, una por línea, máximo 2)</em></span>
            <textarea value={extra} onChange={(e) => setExtra(e.target.value)} rows={3} placeholder={'https://www.empresa.com/nosotros\nhttps://www.empresa.com/servicios'} /></label>
        </div>
        <footer><button type="submit" className="btn solid"><Icon name="check" />Guardar</button></footer>
      </form>
    </Modal>
  );
}

/* ---------------------------------------------------------------- conexión */
const PAYLOAD_EXAMPLE = JSON.stringify({
  identificar: { fase: 'identificar', sessionId: '…', entrada: 'nombre de la empresa (o RUC)', sitio: 'https://…', excluir: ['RUC o razón social ya descartados'], urls: ['https://…'], files: [{ name: 'informe.pdf', type: 'application/pdf', size: 1234, data: '<base64>' }] },
  confirmar: { fase: 'confirmar', sessionId: '…', ruc: '20100047218', alias: 'BCP' },
  recopilar: { fase: 'recopilar', sessionId: '…', ruc: '20100047218', forzar: false },
  analizar: { fase: 'analizar', sessionId: '…', ruc: '20100047218', herramientas: ['completo'], dossier_usuario: '(solo si analizas un documento propio)' },
}, null, 2);

export function SettingsDialog() {
  const open = useStore((s) => s.settingsDialog);
  const settings = useStore((s) => s.settings);
  const [f, setF] = useState<Settings>(settings);
  useEffect(() => { if (open) setF(settings); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => setState({ settingsDialog: false });
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setF((p) => ({ ...p, [k]: v }));
  const clean = (): Settings => ({ ...f, url: f.url.trim(), headerName: f.headerName.trim(), timeout: Math.min(3600, Math.max(10, +f.timeout || 1500)), maxMb: Math.min(50, Math.max(1, +f.maxMb || 10)) });

  const save = (e: FormEvent) => {
    e.preventDefault();
    const s = clean();
    saveSettings(s);
    toast(s.url ? 'Conexión guardada.' : 'Sin URL: se usará el modo demo.');
    close();
  };
  const test = async () => {
    const s = clean();
    if (!s.url) return toast('Escribe primero la URL del webhook.', true);
    const r = await testConnection(s);
    toast(r.msg, !r.ok);
  };

  return (
    <Modal open={open} onClose={close} labelledBy="stTitle">
      <form className="dlg" onSubmit={save}>
        <Header id="stTitle" title="Conexión con el agente" onClose={close} />
        <div className="dlg-body">
          <label className="field"><span>URL del webhook</span>
            <input type="url" value={f.url} onChange={(e) => set('url', e.target.value)} placeholder="https://tu-n8n.app.n8n.cloud/webhook/estratega" inputMode="url" />
            <small>Déjala vacía para usar el <b>modo demo</b> (respuestas simuladas, no se envía nada). El workflow debe estar publicado.</small></label>
          <div className="grid2">
            <label className="field"><span>Tiempo máximo de espera (s)</span><input type="number" min={10} max={3600} value={f.timeout} onChange={(e) => set('timeout', +e.target.value)} inputMode="numeric" /></label>
            <label className="field"><span>Tamaño máx. por archivo (MB)</span><input type="number" min={1} max={50} value={f.maxMb} onChange={(e) => set('maxMb', +e.target.value)} inputMode="numeric" /></label>
          </div>
          <p className="note"><b>Privacidad:</b> la empresa y los documentos se envían a la URL que configures. El historial y los datos extraídos de tus documentos se guardan solo en este navegador; el flujo no los comparte con otros usuarios.</p>
          <details className="payload adv"><summary>Avanzado</summary>
            <div className="grid2">
              <label className="field"><span>Método</span><select value={f.method} onChange={(e) => set('method', e.target.value as Settings['method'])}><option>POST</option><option>PUT</option></select></label>
              <span />
              <label className="field"><span>Encabezado de autenticación <em>(opcional)</em></span><input value={f.headerName} onChange={(e) => set('headerName', e.target.value)} placeholder="Authorization" autoComplete="off" /></label>
              <label className="field"><span>Valor del encabezado</span><input type="password" value={f.headerValue} onChange={(e) => set('headerValue', e.target.value)} placeholder="Bearer …" autoComplete="off" /></label>
            </div>
            <p className="sub-sum">Formato de lo que se envía</p>
            <pre>{PAYLOAD_EXAMPLE}</pre>
          </details>
        </div>
        <footer>
          <button type="button" className="btn ghost" onClick={test}><Icon name="globe" />Probar conexión</button>
          <button type="submit" className="btn solid"><Icon name="check" />Guardar</button>
        </footer>
      </form>
    </Modal>
  );
}

/* ---------------------------------------------------------------- confirmar eliminación */
export function ConfirmDeleteDialog() {
  const id = useStore((s) => s.confirmDelete);
  const [title, setTitle] = useState('');
  useEffect(() => { if (id) setTitle(getChat(id)?.title ?? ''); }, [id]);
  const close = () => setState({ confirmDelete: null });
  const confirm = () => { if (id) deleteChat(id); close(); };
  return (
    <Modal open={!!id} onClose={close} labelledBy="delTitle">
      <div className="dlg confirm">
        <Header id="delTitle" title="¿Eliminar conversación?" onClose={close} />
        <div className="dlg-body">
          <p className="confirm-text">Se eliminará <b>{title || 'esta conversación'}</b> junto con todos sus mensajes. Esta acción no se puede deshacer.</p>
        </div>
        <footer>
          <button type="button" className="btn ghost" onClick={close} autoFocus><Icon name="close" />Cancelar</button>
          <button type="button" className="btn danger" onClick={confirm}><Icon name="trash" />Eliminar</button>
        </footer>
      </div>
    </Modal>
  );
}
