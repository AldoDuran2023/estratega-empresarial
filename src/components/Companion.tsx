import { useEffect, useRef, useState } from 'react';
import { activeChat, useStore } from '../lib/store';
import { isAnalysis } from '../lib/workspace';
import { Dot, type Pose } from './Dot';

/** Poses que alterna mientras investiga y mientras analiza (guía de poses). */
const RESEARCH: Pose[] = ['web', 'investigate', 'read', 'books', 'music'];
const ANALYSIS: Pose[] = ['laptop', 'brain', 'summary', 'idea', 'music'];
const CYCLE_MS = 5200;
const REST_MS = 30000;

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
  const want = !isAnalysis(chat) || !!work;

  const [phase, setPhase] = useState<Phase>('hidden');
  const [step, setStep] = useState(0);
  const [sleepy, setSleepy] = useState(false);
  const [slot, setSlot] = useState<{ left: number; top: number; w: number } | null>(null);
  const prevChat = useRef<string | null>(null);

  /* Entrada y salida. Un chat con informe ya hecho no lo muestra ni lo anima. */
  useEffect(() => {
    if (want) {
      setPhase((p) => (p === 'on' || p === 'in' ? p : 'in'));
      const t = setTimeout(() => setPhase((p) => (p === 'in' ? 'on' : p)), 1500);
      return () => clearTimeout(t);
    }
    setPhase((p) => (p === 'hidden' ? p : 'out'));
    const t = setTimeout(() => setPhase('hidden'), 1100);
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

  /* Sin actividad en el chat se echa a descansar. */
  useEffect(() => {
    setSleepy(false);
    if (work || phase !== 'on') return;
    const t = setTimeout(() => setSleepy(true), REST_MS);
    return () => clearTimeout(t);
  }, [typing, sending, count, work, phase]);

  /* Durante la búsqueda se acomoda junto a la lupa del panel, para no tapar la lista de fuentes. */
  useEffect(() => {
    if (!work || phase !== 'on') { setSlot(null); return; }
    const measure = () => {
      const r = document.querySelector('.dot-slot')?.getBoundingClientRect();
      const next = r && r.width > 0 ? { left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width) } : null;
      setSlot((p) => (p && next && p.left === next.left && p.top === next.top && p.w === next.w ? p : next));
    };
    measure();
    const t = setInterval(measure, 250);
    return () => clearInterval(t);
  }, [work, phase]);

  if (phase === 'hidden') return null;

  let pose: Pose = 'idle';
  if (phase === 'in' || phase === 'out') pose = 'jump';
  else if (work) { const list = work.kind === 'research' ? RESEARCH : ANALYSIS; pose = list[step % list.length]; }
  else if (typing) pose = 'checklist';
  else if (sending) pose = 'investigate';
  else if (sleepy) pose = 'rest';

  return (
    <div className={`companion ${phase}${slot ? ' docked' : ''}`} aria-hidden={phase === 'out'} style={slot ? { left: slot.left, top: slot.top, width: slot.w, right: 'auto', bottom: 'auto' } : undefined}>
      <div className="companion-hop" key={pose}><Dot pose={pose} /></div>
    </div>
  );
}
