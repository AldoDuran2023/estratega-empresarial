/* Transcripción en el propio equipo (Whisper en WebAssembly). Se usa cuando el dictado del navegador no está disponible.
   El modelo (~80 MB) se descarga una sola vez y queda en la caché del navegador. */
type Transcriber = (audio: Float32Array, opts: Record<string, unknown>) => Promise<{ text: string } | { text: string }[]>;

let loading: Promise<Transcriber> | null = null;

export function loadWhisper(onProgress?: (pct: number) => void): Promise<Transcriber> {
  loading ??= import('@huggingface/transformers').then(async ({ pipeline }) => {
    const p = await pipeline('automatic-speech-recognition', 'Xenova/whisper-base', {
      progress_callback: (e: { status?: string; progress?: number }) => { if (e.status === 'progress' && typeof e.progress === 'number') onProgress?.(Math.round(e.progress)); },
    });
    return p as unknown as Transcriber;
  }).catch((e) => { loading = null; throw e; });
  return loading;
}

export interface Recorder { stop: () => Promise<Float32Array> }

/** Graba del micrófono y devuelve el audio a 16 kHz mono, como lo espera Whisper. */
export async function startRecording(): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.start();
  return {
    stop: () => new Promise<Float32Array>((res, rej) => {
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        try {
          const ctx = new AudioContext({ sampleRate: 16000 });
          const buf = await ctx.decodeAudioData(await new Blob(chunks, { type: rec.mimeType }).arrayBuffer());
          void ctx.close();
          res(buf.getChannelData(0));
        } catch (e) { rej(e); }
      };
      rec.stop();
    }),
  };
}

export async function transcribe(audio: Float32Array, onProgress?: (pct: number) => void): Promise<string> {
  const run = await loadWhisper(onProgress);
  const out = await run(audio, { language: 'spanish', task: 'transcribe', chunk_length_s: 30 });
  return (Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text).replace(/\s+/g, ' ').trim();
}
