import { useCallback, useEffect, useRef, useState } from 'react';
import { getState, setDraft, toast } from './store';
import { startDictation, voiceSupported, type Dictation } from './voice';
import { loadWhisper, startRecording, transcribe, type Recorder } from './whisper';

export type VoiceState = 'idle' | 'listening' | 'recording' | 'transcribing';

/* Una vez que el dictado del navegador falla por red, se usa la transcripción local el resto de la sesión. */
let useLocal = !voiceSupported;

const join = (base: string, t: string) => (t ? base + (base && !/\s$/.test(base) ? ' ' : '') + t : base);

/** Entrada de voz: dictado del navegador y, si no está disponible, grabación + Whisper en el equipo. */
export function useVoice() {
  const [state, setStateRaw] = useState<VoiceState>('idle');
  const [pct, setPct] = useState<number | null>(null);
  const cur = useRef<VoiceState>('idle');
  const dict = useRef<Dictation | null>(null);
  const rec = useRef<Recorder | null>(null);
  const base = useRef('');
  const set = (s: VoiceState) => { cur.current = s; setStateRaw(s); };

  const startLocal = useCallback(async () => {
    try {
      rec.current = await startRecording();
      set('recording');
      loadWhisper(setPct).catch(() => {}); // descarga el modelo mientras se habla
    } catch {
      set('idle');
      toast('No se pudo acceder al micrófono. Revisa el permiso del navegador.', true, 6000);
    }
  }, []);

  const stopLocal = useCallback(async () => {
    const r = rec.current;
    if (!r) return;
    set('transcribing');
    try {
      const text = await transcribe(await r.stop(), setPct);
      if (text) setDraft({ text: join(base.current, text) }); else toast('No se entendió el audio. Intenta de nuevo.', true);
    } catch {
      toast('No se pudo transcribir el audio. Revisa tu conexión (el modelo se descarga la primera vez).', true, 6000);
    } finally { rec.current = null; setPct(null); set('idle'); }
  }, []);

  const toggle = useCallback(() => {
    if (cur.current === 'transcribing') return;
    if (cur.current === 'recording') { void stopLocal(); return; }
    if (cur.current === 'listening') { dict.current?.stop(); return; }
    base.current = getState().draft.text;
    if (useLocal) { void startLocal(); return; }
    set('listening');
    dict.current = startDictation(
      (t) => setDraft({ text: join(base.current, t) }),
      () => { dict.current = null; if (cur.current === 'listening') set('idle'); },
      (code, msg) => {
        if (code === 'network') {
          useLocal = true;
          toast('El dictado del navegador no tiene conexión con su servicio. Se usará la transcripción en tu equipo (la primera vez descarga ~80 MB).', false, 8000);
          set('idle');
          void startLocal();
        } else toast(msg, true, 6000);
      },
    );
  }, [startLocal, stopLocal]);

  /** Detiene el dictado sin transcribir (por ejemplo, al enviar el mensaje). */
  const cancel = useCallback(() => { dict.current?.stop(); if (cur.current === 'recording') void stopLocal(); }, [stopLocal]);
  useEffect(() => () => { dict.current?.stop(); }, []);

  return { state, pct, toggle, cancel };
}
