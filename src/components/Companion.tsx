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
  const [lift, setLift] = useState<number | null>(null);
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

  /* Se acomoda junto a la lupa del panel mientras trabaja y junto a la pestaña «Fuentes» con el informe listo, para no tapar contenido. */
  useEffect(() => {
    if (phase !== 'on' || (!work && !done)) { setSlot(null); setTint(null); return; }
    const measure = () => {
      if (done) {
        const bg = document.querySelector('[role="tab"][aria-selected="true"]');
        const c = bg ? getComputedStyle(bg).backgroundColor : '';
        const next = c && !/rgba\(.*,\s*0\)|transparent/.test(c) ? c : null;
        setTint((p) => (p === next ? p : next));
      }
      const el = document.querySelector(work ? '.dot-slot' : '.dot-slot-tabs');
      const r = el?.getBoundingClientRect();
      const bar = el?.closest('[role="tablist"]')?.getBoundingClientRect();
      const seen = !bar || (r && r.left >= bar.left - 1 && r.right <= bar.right + 1);
      const next = r && r.width > 0 && seen ? { left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), b: Math.round(window.innerHeight - r.bottom) } : null;
      setSlot((p) => (p && next && p.left === next.left && p.top === next.top && p.w === next.w && p.b === next.b ? p : next));
    };
    measure();
    const t = setInterval(measure, 250);
    return () => clearInterval(t);
  }, [work, done, phase]);

  /* Se apoya siempre sobre el campo de texto, sea cual sea su alto, para no taparlo (sobre todo en pantallas pequeñas). */
  useEffect(() => {
    if (phase === 'hidden') return;
    const measure = () => {
      const el = document.querySelector('.composer-wrap');
      const r = el?.getBoundingClientRect();
      const next = r && r.height > 0 ? Math.max(8, Math.round(window.innerHeight - r.top + 4)) : null;
      setLift((p) => (p === next ? p : next));
    };
    measure();
    const el = document.querySelector('.composer-wrap');
    const ro = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(measure) : null;
    if (ro && el) ro.observe(el);
    window.addEventListener('resize', measure);
    const t = setInterval(measure, 500);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); clearInterval(t); };
  }, [phase, chatId]);

  if (phase === 'hidden' || (done && !slot)) return null;

  let pose: Pose = 'idle';
  if (phase === 'in' || phase === 'out') pose = 'jump';
  else if (work) { const list = work.kind === 'research' ? RESEARCH : ANALYSIS; pose = list[step % list.length]; }
  else if (done) pose = TOUR[tour % TOUR.length];
  else if (typing) pose = 'checklist';
  else if (sending) pose = 'investigate';
  else if (sleepy) pose = 'rest';
  else pose = TOUR[tour % TOUR.length];

  return (
    <div className={`companion ${phase}${slot ? ' docked' : ''}`} aria-hidden={phase === 'out'} style={{
        ...(slot ? (done ? { left: slot.left, bottom: slot.b, width: slot.w, right: 'auto', top: 'auto' } : { left: slot.left, top: slot.top, width: slot.w, right: 'auto', bottom: 'auto' }) : lift !== null ? { bottom: lift } : null),
        ...(tint && done ? { '--dot-1': `color-mix(in srgb, ${tint} 62%, white)`, '--dot-2': tint, '--dot-3': `color-mix(in srgb, ${tint} 55%, black)`, '--dot-glow': `color-mix(in srgb, ${tint} 35%, transparent)` } : null),
      } as CSSProperties}>
      <div className="companion-hop" key={pose}><Dot pose={pose} /></div>
    </div>
  );
}
