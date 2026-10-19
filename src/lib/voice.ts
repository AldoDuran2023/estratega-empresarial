/* Dictado por voz con la API de reconocimiento de voz del navegador (Chrome, Edge, Safari). */
interface Alt { transcript: string }
interface Res { isFinal: boolean; 0: Alt }
interface Rec {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Res> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void;
}
type RecCtor = new () => Rec;

const Ctor = (typeof window !== 'undefined'
  ? ((window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: RecCtor }).webkitSpeechRecognition)
  : undefined);

export const voiceSupported = !!Ctor;

const ERRORS: Record<string, string> = {
  'not-allowed': 'Permite el uso del micrófono en el navegador para dictar.',
  'service-not-allowed': 'Permite el uso del micrófono en el navegador para dictar.',
  'audio-capture': 'No se detectó ningún micrófono.',
  network: 'El dictado necesita conexión a internet.',
};

export interface Dictation { stop: () => void }

/** Inicia el dictado. `onText` recibe el texto reconocido hasta el momento (final + provisional). */
export function startDictation(onText: (t: string) => void, onEnd: () => void, onError: (code: string, m: string) => void): Dictation | null {
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = 'es-PE';
  rec.continuous = true;
  rec.interimResults = true;
  let done = '';
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) done += r[0].transcript; else interim += r[0].transcript;
    }
    onText((done + interim).replace(/\s+/g, ' ').trim());
  };
  rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') onError(e.error, ERRORS[e.error] ?? 'No se pudo usar el dictado.'); };
  rec.onend = onEnd;
  rec.start();
  return { stop: () => rec.stop() };
}
