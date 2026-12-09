import { useEffect, useRef, useState } from 'react';
import { addFiles, hooks, startFromForm, submit } from '../lib/flow';
import { fmtSize } from '../lib/utils';
import { setDraft, setState, useStore } from '../lib/store';
import { Icon } from './Icon';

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
    <form className="in-card" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <label className="in-field">
        <span className="in-lbl">Empresa</span>
        <input className="in-big" ref={nameRef} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre o razón social, ej.: Alicorp" autoFocus autoComplete="off" />
      </label>
      <label className="in-field">
        <span className="in-lbl">Sitio web {adjuntos ? <em>opcional con documentos</em> : <em>necesario para verificar la empresa</em>}</span>
        <input type="url" inputMode="url" value={sitio} onChange={(e) => setSitio(e.target.value)} placeholder="https://www.empresa.com.pe" autoComplete="off" />
      </label>
      {(draft.files.length > 0 || draft.urls) && (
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
      )}
      <button type="submit" className="btn solid in-go" disabled={!ok || sending}>Analizar empresa<Icon name="arrow-up" /></button>
      {adjuntos && <p className="in-note"><Icon name="check-circle" />Análisis privado: solo usará tus documentos y páginas, sin buscar en internet.</p>}
      <div className="in-tools" role="group" aria-label="Otras formas de empezar">
        <button type="button" className="in-pill" title="Si no tienes el sitio web, el agente busca la empresa en internet" disabled={sending || adjuntos || nombre.trim().length < 2} onClick={() => startFromForm(nombre, sitio, true)}><Icon name="search" />Buscar por mí</button>
        <button type="button" className="in-pill" onClick={() => fileInput.current?.click()}><Icon name="paperclip" />Documentos</button>
        <button type="button" className="in-pill" onClick={() => setState({ urlDialog: true })}><Icon name="globe" />Mis páginas web</button>
      </div>
      <input ref={fileInput} type="file" multiple hidden accept=".pdf,.txt,.md,.csv,.json" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
    </form>
  );
}

export function Welcome() {
  return (
    <div className="intake">
      <div className="in-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 21 9.5 17.5 20h-11L3 9.5 12 3Z" /><path d="M12 3v8m0 0L3 9.5M12 11l9-1.5M12 11l-5.5 9M12 11l5.5 9" opacity=".55" /></svg></div>
      <h2>¿Qué empresa quieres analizar?</h2>
      <p className="in-lead">Obtén un plan estratégico y un informe de gestión con fuentes citadas, en unos 5 minutos.</p>
      <StartForm />
      <ol className="in-steps" aria-label="Cómo funciona"><li>Identificamos la empresa</li><li>Tú la confirmas</li><li>Investigamos</li><li>Recibes el informe</li></ol>
      <button type="button" className="in-example" onClick={() => startFromForm('BCP (Banco de Crédito del Perú) RUC 20100047218', 'https://www.viabcp.com')}>o prueba con una empresa de ejemplo</button>
    </div>
  );
}
