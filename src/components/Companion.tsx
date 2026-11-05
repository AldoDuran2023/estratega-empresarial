import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { activeChat, useStore } from '../lib/store';
import { isAnalysis } from '../lib/workspace';
import { Dot, type Pose } from './Dot';

/** Poses que alterna mientras investiga y mientras analiza (guía de poses). */
const RESEARCH: Pose[] = ['web', 'investigate', 'read', 'books', 'music'];
const ANALYSIS: Pose[] = ['laptop', 'brain', 'summary', 'idea', 'music'];
const TOUR: Pose[] = ['idle', 'read', 'laptop', 'web', 'brain', 'books', 'summary', 'idea', 'music', 'investigate'];
const CYCLE_MS = 9000;
const TOUR_MS = 11000;
const REST_MS = 60000;

type Phase = 'hidden' | 'in' | 'on' | 'out';

/**
 * Dot acompaña solo en el chat previo al análisis y mientras se investiga/analiza:
 * entra saltando al abrir un chat nuevo y se retira cuando ya se muestran los resultados.
 */
export function Companion() {
  const chat = useStore((s) => activeChat(s));
  const work = useStore((s) => s.work);
  const sending = useStore((s) => s.sending);
  const typing = useStore((s) => !!s.draft.text.trim() || s.draft.files.length > 0 || !!s.draft.urls);
  const chatId = chat?.id ?? '';
  const count = chat?.messages.length ?? 0;
  const want = true;
  const done = isAnalysis(chat) && !work;

  const [phase, setPhase] = useState<Phase>('hidden');
  const [step, setStep] = useState(0);
  const [tint, setTint] = useState<string | null>(null);
  const [tour, setTour] = useState(0);
  const [sleepy, setSleepy] = useState(false);
  const [slot, setSlot] = useState<{ left: number; top: number; w: number; b: number } | null>(null);
  const prevChat = useRef<string | null>(null);

  /* Entrada y salida. Un chat con informe ya hecho no lo muestra ni lo anima. */
  useEffect(() => {
    if (want) {
      setPhase((p) => (p === 'on' || p === 'in' ? p : 'in'));
      const t = setTimeout(() => setPhase((p) => (p === 'in' ? 'on' : p)), 2000);
      return () => clearTimeout(t);
    }
    setPhase((p) => (p === 'hidden' ? p : 'out'));
    const t = setTimeout(() => setPhase('hidden'), 1500);
    return () => clearTimeout(t);
  }, [want, chatId]);

  /* Chat distinto: vuelve a entrar saltando. */
  useEffect(() => {
    if (prevChat.current !== null && prevChat.current !== chatId && want) setPhase('in');
    prevChat.current = chatId;
  }, [chatId, want]);

  /* Durante la búsqueda cambia de actividad cada pocos segundos. */
  useEffect(() => {
    if (!work) return;
    setStep(0);
    const t = setInterval(() => setStep((n) => n + 1), CYCLE_MS);
    return () => clearInterval(t);
  }, [work?.kind, work?.t0]);

  /* En el chat, sin tarea en curso, recorre sus actividades con calma, una tras otra. */
  const calm = phase === 'on' && !work && (done || (!typing && !sending));
  useEffect(() => {
    if (!calm) return;
    setTour(0);
    const t = setInterval(() => setTour((n) => n + 1), TOUR_MS);
    return () => clearInterval(t);
  }, [calm, chatId]);

  /* Tras un rato sin actividad se echa a descansar. */
  useEffect(() => {
    setSleepy(false);
    if (work || phase !== 'on') return;
    const t = setTimeout(() => setSleepy(true), REST_MS);
    return () => clearTimeout(t);
  }, [typing, sending, count, work, phase]);

  /* Vive siempre en un hueco reservado que no tapa contenido: junto a la lupa del panel mientras trabaja y, el resto del tiempo,
     en la esquina de la cabecera (panel de análisis o, si no lo hay, la barra del chat). */
  useEffect(() => {
    if (phase !== 'on') { setSlot(null); setTint(null); return; }
    const pick = (sel: string) => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0 && r.height > 0);
    const measure = () => {
      if (done) {
        const bg = document.querySelector('[role="tab"][aria-selected="true"]');
        const c = bg ? getComputedStyle(bg).backgroundColor : '';
        const next = c && !/rgba\(.*,\s*0\)|transparent/.test(c) ? c : null;
        setTint((p) => (p === next ? p : next));
      } else setTint((p) => (p === null ? p : null));
      const r = (work ? pick('.dot-slot') : undefined) ?? pick('.dot-home');
      const next = r ? { left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), b: Math.round(window.innerHeight - r.bottom) } : null;
      setSlot((p) => (p && next && p.left === next.left && p.top === next.top && p.w === next.w && p.b === next.b ? p : next));
    };
    measure();
    const t = setInterval(measure, 250);
    window.addEventListener('resize', measure);
    return () => { clearInterval(t); window.removeEventListener('resize', measure); };
  }, [work, done, phase]);

  if (phase === 'hidden' || !slot) return null;

  let pose: Pose = 'idle';
  if (phase === 'in' || phase === 'out') pose = 'jump';
  else if (work) { const list = work.kind === 'research' ? RESEARCH : ANALYSIS; pose = list[step % list.length]; }
  else if (done) pose = TOUR[tour % TOUR.length];
  else if (typing) pose = 'checklist';
  else if (sending) pose = 'investigate';
  else if (sleepy) pose = 'rest';
  else pose = TOUR[tour % TOUR.length];

  return (
    <div className={`companion ${phase} docked`} aria-hidden={phase === 'out'} style={{
        left: slot.left, top: slot.top, width: slot.w, right: 'auto', bottom: 'auto',
        ...(tint && done ? { '--dot-1': `color-mix(in srgb, ${tint} 62%, white)`, '--dot-2': tint, '--dot-3': `color-mix(in srgb, ${tint} 55%, black)`, '--dot-glow': `color-mix(in srgb, ${tint} 35%, transparent)` } : null),
      } as CSSProperties}>
      <div className="companion-hop" key={pose}><Dot pose={pose} /></div>
    </div>
  );
}
