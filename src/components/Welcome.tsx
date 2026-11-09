import { useEffect, useRef, useState } from 'react';
import { addFiles, hooks, startFromForm, submit } from '../lib/flow';
import { fmtSize } from '../lib/utils';
import { setDraft, setState, useStore } from '../lib/store';
import { Icon, type IconName } from './Icon';

const ACTIONS: { id: string; icon: IconName; title: string; sub: string; run: () => void }[] = [
  { id: 'web', icon: 'globe', title: 'Usar solo mis páginas web', sub: 'Análisis privado: no busca en internet', run: () => setState({ urlDialog: true }) },
  { id: 'example', icon: 'check-circle', title: 'Probar con un ejemplo', sub: 'Empresa de ejemplo con su RUC', run: () => { startFromForm('BCP (Banco de Crédito del Perú) RUC 20100047218', 'https://www.viabcp.com'); } },
];

function StartForm() {
  const [nombre, setNombre] = useState('');
  const [sitio, setSitio] = useState('');
  const draft = useStore((st) => st.draft);
  const sending = useStore((st) => st.sending);
  const focusTick = useStore((st) => st.focusTick);
  const nameRef = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => { hooks.openFilePicker = () => fileInput.current?.click(); }, []);
  useEffect(() => { nameRef.current?.focus(); }, [focusTick]);
  const adjuntos = draft.files.length > 0 || !!draft.urls;
  const ok = adjuntos ? nombre.trim().length >= 2 : nombre.trim().length >= 2 && sitio.trim().length > 3;
  const go = () => {
    if (!ok || sending) return;
    if (adjuntos) { setDraft({ text: [nombre.trim(), sitio.trim()].filter(Boolean).join(' ') }); submit(); } else startFromForm(nombre, sitio);
  };
  return (
    <form className="card-box start-form" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <label className="field"><span>Nombre de la empresa <b className="req">*</b></span>
        <input ref={nameRef} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Alicorp" autoFocus /></label>
      <label className="field"><span>URL de su sitio web {adjuntos ? <em>(opcional con documentos)</em> : <b className="req">*</b>}</span>
        <input type="url" inputMode="url" value={sitio} onChange={(e) => setSitio(e.target.value)} placeholder="https://www.empresa.com.pe" /></label>
      <div className="chips" aria-label="Contexto adjunto">
        {draft.files.map((f, i) => (
          <span className="chip" key={f.name + f.size}>
            <Icon name="file" /><span className="t" title={f.name}>{f.name}</span><small>{fmtSize(f.size)}</small>
            <button type="button" onClick={() => setDraft({ files: draft.files.filter((_, k) => k !== i) })} aria-label={`Quitar ${f.name}`}><Icon name="close" /></button>
          </span>
        ))}
        {draft.urls && (
          <span className="chip clickable" onClick={() => setState({ urlDialog: true })}>
            <Icon name="link" /><span className="t">{draft.urls.main.replace(/^https?:\/\//, '')}{draft.urls.extra.length ? ` +${draft.urls.extra.length}` : ''}</span>
            <button type="button" onClick={(e) => { e.stopPropagation(); setDraft({ urls: null }); }} aria-label="Quitar URL"><Icon name="close" /></button>
          </span>
        )}
      </div>
      <div className="card-foot">
        <button type="submit" className="btn solid sm" disabled={!ok || sending}><Icon name="check-circle" />Analizar empresa</button>
        <button type="button" className="btn ghost sm" title="Si no tienes el sitio web, el agente busca la empresa en internet" disabled={sending || adjuntos} onClick={() => startFromForm(nombre, sitio, true)}><Icon name="search" />Busca por mí</button>
        <button type="button" className="btn ghost sm" onClick={() => fileInput.current?.click()}><Icon name="paperclip" />Adjuntar documentos</button>
      </div>
      <div className="card-sub">Con documentos adjuntos el análisis es privado y no busca en internet. Puedes soltar archivos en cualquier parte de la pantalla (PDF con texto, TXT, CSV, MD o JSON).</div>
      <input ref={fileInput} type="file" multiple hidden accept=".pdf,.txt,.md,.csv,.json" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
    </form>
  );
}

export function Welcome() {
  return (
    <div className="welcome">
      <div className="orb" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 21 9.5 17.5 20h-11L3 9.5 12 3Z" /><path d="M12 3v8m0 0L3 9.5M12 11l9-1.5M12 11l-5.5 9M12 11l5.5 9" opacity=".55" /></svg></div>
      <h2>Análisis estratégico de empresas peruanas</h2>
      <p className="lead">Escribe el nombre de la empresa y su sitio web. Tú confirmas que es la correcta y luego investigamos en fuentes confiables. Recibes un Plan estratégico y un Informe de gestión, con sus anexos y citas APA 7. Tarda unos 5 minutos.</p>
      <ol className="steps"><li><b>1</b>Identifica</li><li><b>2</b>Confirma</li><li><b>3</b>Investiga</li><li><b>4</b>Informe</li></ol>
      <StartForm />
      <div className="cards">
        {ACTIONS.map((a, i) => (
          <button className="card" key={a.id} onClick={a.run} style={{ ['--i' as string]: i }}><span><Icon name={a.icon} /></span><b>{a.title}</b><small>{a.sub}</small><i className="go" aria-hidden="true"><Icon name="arrow-up" /></i></button>
        ))}
      </div>
    </div>
  );
}
