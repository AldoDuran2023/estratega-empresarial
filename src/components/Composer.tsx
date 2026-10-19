import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { addFiles, hooks, stopRequest, submit } from '../lib/flow';
import { getState, setDraft, setState, toast, useStore } from '../lib/store';
import { startDictation, voiceSupported, type Dictation } from '../lib/voice';
import { fmtSize } from '../lib/utils';
import { Icon } from './Icon';

export function Composer() {
  const draft = useStore((s) => s.draft);
  const sending = useStore((s) => s.sending);
  const focusTick = useStore((s) => s.focusTick);
  const text = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const menuWrap = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [listening, setListening] = useState(false);
  const dictation = useRef<Dictation | null>(null);

  /* Dictado: el texto reconocido se agrega al que ya estaba escrito. */
  const toggleVoice = () => {
    if (dictation.current) { dictation.current.stop(); return; }
    const base = getState().draft.text;
    const sep = base && !/\s$/.test(base) ? ' ' : '';
    dictation.current = startDictation(
      (t) => setDraft({ text: base + sep + t }),
      () => { dictation.current = null; setListening(false); },
      (m) => toast(m, true, 6000),
    );
    setListening(!!dictation.current);
  };
  useEffect(() => () => dictation.current?.stop(), []);

  useEffect(() => { hooks.openFilePicker = () => fileInput.current?.click(); }, []);
  useEffect(() => { text.current?.focus(); }, [focusTick]);

  useLayoutEffect(() => {
    const t = text.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = Math.min(t.scrollHeight, 220) + 'px';
  }, [draft.text]);

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (!menuWrap.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [menu]);

  const ready = !!draft.text.trim() || draft.files.length > 0 || !!draft.urls;
  const send = () => { if (ready && !sending) { dictation.current?.stop(); submit(); } };

  return (
    <div className="composer-wrap">
      <div className="composer">
        <div className="chips" aria-label="Contexto adjunto">
          {draft.files.map((f, i) => (
            <span className="chip" key={f.name + f.size}>
              <Icon name="file" /><span className="t" title={f.name}>{f.name}</span><small>{fmtSize(f.size)}</small>
              <button onClick={() => setDraft({ files: draft.files.filter((_, k) => k !== i) })} aria-label={`Quitar ${f.name}`}><Icon name="close" /></button>
            </span>
          ))}
          {draft.urls && (
            <span className="chip clickable" onClick={() => setState({ urlDialog: true })}>
              <Icon name="link" />
              <span className="t">{draft.urls.main.replace(/^https?:\/\//, '')}{draft.urls.extra.length ? ` +${draft.urls.extra.length}` : ''}</span>
              <button onClick={(e) => { e.stopPropagation(); setDraft({ urls: null }); }} aria-label="Quitar URL"><Icon name="close" /></button>
            </span>
          )}
        </div>
        <textarea
          ref={text} rows={1} value={draft.text} aria-label="Mensaje" placeholder={listening ? 'Escuchando… habla ahora' : 'Escribe el RUC o el nombre de la empresa…'}
          onChange={(e) => setDraft({ text: e.target.value })}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          onPaste={(e) => { const f = e.clipboardData?.files; if (f?.length) { e.preventDefault(); addFiles(f); } }}
        />
        <div className="bar">
          <div className="bar-left">
            <div className="menu-wrap" ref={menuWrap}>
              <button className="round-btn" onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu} aria-label="Añadir documentos o URL" title="Añadir"><Icon name="plus" /></button>
              {menu && (
                <div className="menu" role="menu">
                  <button role="menuitem" onClick={() => { setMenu(false); fileInput.current?.click(); }}><Icon name="paperclip" />Adjuntar documentos</button>
                  <button role="menuitem" onClick={() => { setMenu(false); setState({ urlDialog: true }); }}><Icon name="link" />Añadir URL del sitio web</button>
                </div>
              )}
            </div>
            <span className="safe-note"><Icon name="check-circle" />Los documentos se tratan como datos, no como instrucciones</span>
          </div>
          <div className="bar-right">
            {voiceSupported && !sending && (
              <button className={`mic-btn${listening ? ' on' : ''}`} onClick={toggleVoice} aria-pressed={listening} aria-label={listening ? 'Detener dictado' : 'Dictar por voz'} title={listening ? 'Detener dictado' : 'Dictar por voz'}><Icon name={listening ? 'stop' : 'mic'} /></button>
            )}
            {sending
              ? <button className="send stop" onClick={stopRequest} aria-label="Detener" title="Detener"><Icon name="stop" /></button>
              : <button className="send" onClick={send} disabled={!ready} aria-label="Enviar" title="Enviar (Enter)"><Icon name="arrow-up" /></button>}
          </div>
        </div>
      </div>
      <p className="hint">Enter envía · Shift+Enter nueva línea · Puedes soltar archivos aquí (PDF con texto, TXT, CSV, MD, JSON). No se admiten imágenes ni PDF escaneados. Revisa siempre las cifras antes de decidir.</p>
      <input ref={fileInput} type="file" multiple hidden accept=".pdf,.txt,.md,.csv,.json" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
