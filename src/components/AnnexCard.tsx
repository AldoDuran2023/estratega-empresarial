import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { stepStore } from '../lib/stepStore';
import { Ico } from './PestelView';

/** Icono de cada sección en el navegador del informe. */
export const TAB_ICON: Record<string, string> = {
  overview: 'M4 5h16v14H4zM4 10h16M9 10v9', empresa: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2', plan: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3', gestion: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  mvv: 'M12 3l2.5 5.5 6 .8-4.4 4.1 1.1 6L12 16.6 6.8 19.4l1.1-6L3.5 9.3l6-.8L12 3Z', pest: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  porter: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3ZM12 12l8-4.5M12 12v9M12 12 4 7.5', foda: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', competitivo: 'M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 20v-2a3 3 0 0 0-2-2.8',
  bcg: 'M4 4h7v7H4zM13 13h7v7h-7zM13 4h7v7M4 13h7v7', kpi: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 12h.01', tec: 'M4 5h16v11H4zM8 20h8M12 16v4',
  brechas: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 12l4-4M12 7v5', interp: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3Z',
  sitd: 'M4 5h16v11H4zM8 20h8M12 16v4M8 9l2 2 4-4', arq: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9', impl: 'M4 19V5M4 19h16M8 15l3-3 3 2 4-6',
  pesi: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6', fuentes: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10', x: 'M5 5h14v14H5z',
};

/** Pestañas que se presentan como anexo: una sola tarjeta con cabecera, progreso de lectura y navegación entre anexos. */
export const ANNEX: Record<string, { name: string; kind: string; desc: string; icon: string }> = {
  bcg: { name: 'Matriz BCG', kind: 'Anexo', desc: 'Clasificación de las unidades estratégicas por crecimiento del mercado y cuota relativa, con su estrategia sugerida y dictamen.', icon: TAB_ICON.bcg },
  competitivo: { name: 'Perfil competitivo', kind: 'Anexo', desc: 'Matriz de perfil competitivo: calificación ponderada de la empresa frente a sus rivales, ventajas, brechas y escenario objetivo.', icon: TAB_ICON.competitivo },
  porter: { name: 'Cinco fuerzas de Porter', kind: 'Anexo', desc: 'Presión competitiva de rivales, nuevos entrantes, proveedores, clientes y sustitutos, y qué tan atractiva es la industria.', icon: TAB_ICON.porter },
  pest: { name: 'Análisis PESTEL', kind: 'Anexo', desc: 'Factores del macroentorno político, económico, social, tecnológico, ecológico y legal, y cuánto pesa cada uno sobre la empresa.', icon: TAB_ICON.pest },
  foda: { name: 'Análisis FODA', kind: 'Anexo', desc: 'Fortalezas, debilidades, oportunidades y amenazas, su matriz cruzada, el portafolio de estrategias y las vitales por Pareto.', icon: TAB_ICON.foda },
  kpi: { name: 'Tablero KPI', kind: 'Anexo', desc: 'Indicadores de las estrategias vitales: fórmula, meta, frecuencia y calendario de medición.', icon: TAB_ICON.kpi },
  brechas: { name: 'Brechas de política digital', kind: 'Anexo', desc: 'Alineamiento con la Política Nacional de Transformación Digital 2030 y plan de cierre de brechas.', icon: TAB_ICON.brechas },
  interp: { name: 'Interpretación estratégica', kind: 'Anexo', desc: 'Lectura de la posición de la empresa, recomendaciones de alta dirección y rigor cuantitativo.', icon: TAB_ICON.interp },
  tec: { name: 'Tecnología digital', kind: 'Anexo', desc: 'Tecnologías por estrategia vital, clasificadas en cuatro categorías, con su justificación, etapa e inversión estimada.', icon: TAB_ICON.tec },
  sitd: { name: 'Diagnóstico de S/TD', kind: 'Anexo', desc: 'Sistemas y tecnologías digitales actuales, problemas y necesidades, objetivos y estrategias de S/TD y su alineamiento con la PNTD 2030 (guía PESI, capítulo II).', icon: TAB_ICON.sitd },
  arq: { name: 'Arquitectura de S/TD', kind: 'Anexo', desc: 'Modelo general, procesos, casos de uso, aplicaciones, entidades y comunicaciones, con sus diagramas (guía PESI, capítulo III).', icon: TAB_ICON.arq },
  impl: { name: 'Implementación de S/TD', kind: 'Anexo', desc: 'Proyectos, migración, cronograma y presupuesto, beneficios e indicadores, conclusiones y recomendaciones (guía PESI, capítulo IV).', icon: TAB_ICON.impl },
  fuentes: { name: 'Fuentes y referencias', kind: 'Referencias', desc: 'Fuentes consultadas por el agente, agrupadas por tipo y en formato APA 7.', icon: TAB_ICON.fuentes },
};
const arrow = 'M5 12h14m0 0-6-6m6 6-6 6';

interface Props { id: string; md?: string; tabs: { id: string; label: string }[]; onOpen: (id: string) => void; children: ReactNode }

/** Cifras de valor de cada anexo (conteos reales del Markdown); el color indica de qué se trata. */
function facts(id: string, md: string): { l: string; n: number; c: string }[] {
  const uniq = (re: RegExp) => new Set(md.match(re) ?? []).size;
  if (id === 'foda') return [{ l: 'Fortalezas', n: uniq(/\bF\d{1,2}\b/g), c: 'f' }, { l: 'Oportunidades', n: uniq(/\bO\d{1,2}\b/g), c: 'o' }, { l: 'Debilidades', n: uniq(/\bD\d{1,2}\b/g), c: 'd' }, { l: 'Amenazas', n: uniq(/\bA\d{1,2}\b/g), c: 'a' }].filter((x) => x.n);
  if (id === 'kpi') return [{ l: 'Indicadores', n: uniq(/\bKPI[- ]?\d+/gi), c: 'o' }].filter((x) => x.n);
  if (id === 'fuentes') return [{ l: 'Enlaces', n: uniq(/https?:\/\/[^\s)>\]]+/g), c: 'f' }].filter((x) => x.n);
  return [];
}

/** Cifra que sube de 0 al valor: da vida a la cabecera sin mover el diseño. */
function Count({ to }: { to: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return; }
    const t0 = performance.now(); let raf = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 700); setV(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{v}</>;
}

export function AnnexCard({ id, md = '', tabs, onOpen, children }: Props) {
  const meta = ANNEX[id];
  const root = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  const [far, setFar] = useState(false);
  const [compact, setCompact] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const stats = useMemo(() => facts(id, md), [id, md]);
  const steps = useSyncExternalStore(stepStore.subscribe, stepStore.get);
  const list = tabs.filter((t) => ANNEX[t.id]);
  const at = list.findIndex((t) => t.id === id);
  const prev = at > 0 ? list[at - 1] : undefined, next = at >= 0 ? list[at + 1] : undefined;

  /* Progreso de lectura y botón «Subir» según el desplazamiento del panel. */
  useEffect(() => {
    const sc = body.current;
    if (!sc) return;
    const on = () => { const max = sc.scrollHeight - sc.clientHeight; setP(max > 0 ? Math.min(1, sc.scrollTop / max) : 0); setFar(sc.scrollTop > 420); setCompact(sc.scrollTop > 48); };
    on(); sc.addEventListener('scroll', on, { passive: true });
    return () => sc.removeEventListener('scroll', on);
  }, [id]);

  /* Atajos «[» y «]» para pasar al anexo anterior o siguiente (no actúan al escribir ni con modificadores). */
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(input|textarea|select)$/i.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.key === '[' && prev) onOpen(prev.id);
      else if (e.key === ']' && next) onOpen(next.id);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [prev, next, onOpen]);

  const top = () => body.current?.scrollTo({ top: 0, behavior: 'smooth' });
  return (
    <article ref={root} className="ax" data-annex={id} data-compact={compact} aria-label={meta.name}>
      <div className="ax-progress" role="progressbar" aria-label="Avance de lectura" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}><i style={{ ['--p' as string]: p }} /></div>
      <header className="ax-head">
        <span className="ax-ico" aria-hidden="true"><Ico d={meta.icon} size={24} /></span>
        <div className="ax-title">
          <span className="ax-eyebrow">{meta.kind}</span>
          <h2>{meta.name}</h2>
          <p>{meta.desc}</p>
        </div>
        {stats.length > 0 && <ul className="ax-facts" aria-label="Cifras clave">{stats.map((x) => <li key={x.l} data-c={x.c}><b><Count to={x.n} /></b><span>{x.l}</span></li>)}</ul>}
        {(prev || next) && (
          <nav className="ax-pager" aria-label="Navegar entre anexos" title="Atajos: [ anterior · ] siguiente">
            <button type="button" disabled={!prev} onClick={() => prev && onOpen(prev.id)} aria-label={prev ? `Anterior: ${prev.label}` : 'Sin anexo anterior'} title={prev?.label}><Ico d="M19 12H5m0 0 6-6m-6 6 6 6" size={14} c="currentColor" /></button>
            <button type="button" disabled={!next} onClick={() => next && onOpen(next.id)} aria-label={next ? `Siguiente: ${next.label}` : 'Sin anexo siguiente'} title={next?.label}><Ico d={arrow} size={14} c="currentColor" /></button>
          </nav>
        )}
      </header>
      {steps.metas.length > 1 && (
        <div className="ax-steps" role="tablist" aria-label="Secciones del anexo">
          {steps.metas.map((m, i) => (
            <button key={m.key} role="tab" type="button" aria-selected={i === steps.shown} className={steps.seen.includes(i) && i !== steps.shown ? 'seen' : ''} onClick={() => stepStore.go(i)}><i>{i + 1}</i>{m.title}</button>
          ))}
        </div>
      )}
      <div className="ax-body" ref={body}>{children}</div>
      <div className="ax-top" data-show={far}><button type="button" onClick={top} tabIndex={far ? 0 : -1} aria-label="Volver arriba"><span className="-rotate-90"><Ico d={arrow} size={14} c="currentColor" /></span>Subir</button></div>
    </article>
  );
}
