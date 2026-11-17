import { useEffect, useMemo, useRef, useState } from 'react';
import { headingId } from '../lib/quadrants';
import { Icon } from './Icon';
import { Markdown } from './Markdown';

interface Sec { n: string; title: string; heading: string; body: string }

/** Parte el documento en sus secciones numeradas (`### 1. Título`); lo anterior al primer `###` es la portada. */
function split(md: string): { lead: string; secs: Sec[] } {
  const parts: string[] = [];
  let cur: string[] = [];
  let fence = false;
  for (const l of md.split('\n')) {
    if (/^\s*```/.test(l)) fence = !fence;
    if (!fence && /^###\s+(?!#)/.test(l) && cur.length) { parts.push(cur.join('\n')); cur = []; }
    cur.push(l);
  }
  parts.push(cur.join('\n'));
  const hasLead = !/^###\s/.test(parts[0]);
  const secs = (hasLead ? parts.slice(1) : parts).map((p): Sec => {
    const [first, ...rest] = p.split('\n');
    const heading = first.replace(/^###\s+/, '').replace(/\*\*/g, '').trim();
    const m = heading.match(/^(\d+)[.)]\s*(.*)$/);
    return { n: m?.[1] ?? '', title: m?.[2] || heading, heading, body: rest.join('\n').trim() };
  });
  return { lead: hasLead ? parts[0] : '', secs };
}

const isExec = (t: string) => /resumen ejecutivo|resumen para/i.test(t);
const isRefs = (t: string) => /referencias|fuentes|bibliograf/i.test(t);

interface Props { md: string; label: string; empresa?: string; ruc?: string; ts?: number }

const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
/** Un color por capítulo: ayuda a ubicarse al recorrer el documento. */
const CYCLE = ['var(--c-blue)', 'var(--c-green)', 'var(--c-violet)', 'var(--c-amber)', 'var(--c-teal)', 'var(--c-red)'];
const ARROW = 'M5 12h14m0 0-6-6m6 6-6 6';
const Ar = ({ rot = 0, size = 14 }: { rot?: number; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" style={{ width: size, height: size, transform: `rotate(${rot}deg)` }}><path d={ARROW} /></svg>;

/**
 * Plan estratégico e Informe de gestión como documento directivo. Navegación: índice de capítulos en la portada, barra fija con progreso,
 * capítulo en lectura y «Anterior / Siguiente», capítulos plegables y referencias al final.
 */
export function PlanView({ md, label, empresa, ruc, ts }: Props) {
  const { lead, secs } = useMemo(() => split(md), [md]);
  const [shut, setShut] = useState<Set<number>>(() => new Set());
  const [at, setAt] = useState(0);
  const [prog, setProg] = useState(0);
  const root = useRef<HTMLElement>(null);
  const words = useMemo(() => md.split(/\s+/).filter(Boolean).length, [md]);
  const minutes = Math.max(1, Math.round(words / 200));
  const fecha = ts ? new Date(ts).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const toggle = (i: number) => setShut((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const body = secs.map((_, i) => i).filter((i) => !isExec(secs[i].title));
  const allShut = body.length > 0 && body.every((i) => shut.has(i));
  const color = (i: number) => (isExec(secs[i].title) ? 'var(--c-amber)' : isRefs(secs[i].title) ? 'var(--muted)' : CYCLE[i % CYCLE.length]);
  const scroller = () => root.current?.closest<HTMLElement>('.ws-panel') ?? null;

  /* Capítulo en lectura y progreso, según el desplazamiento del panel. */
  useEffect(() => {
    const sc = scroller();
    if (!sc) return;
    const on = () => {
      const top = sc.getBoundingClientRect().top + 110;
      let cur = 0;
      secs.forEach((_, i) => { const el = root.current?.querySelector(`[data-ch="${i}"]`); if (el && el.getBoundingClientRect().top <= top) cur = i; });
      const max = sc.scrollHeight - sc.clientHeight;
      if (max > 0 && sc.scrollTop >= max - 8) cur = secs.length - 1;
      setAt(cur); setProg(max > 0 ? Math.min(1, sc.scrollTop / max) : 0);
    };
    on(); sc.addEventListener('scroll', on, { passive: true });
    return () => sc.removeEventListener('scroll', on);
  }, [secs]);

  const jump = (i: number) => {
    const sc = scroller(), el = root.current?.querySelector<HTMLElement>(`[data-ch="${i}"]`);
    if (shut.has(i)) toggle(i);
    if (sc && el) sc.scrollTo({ top: sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 64, behavior: 'smooth' });
  };
  const cur = secs[at];
  const card = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)]';

  return (
    <article ref={root} className="tw-iso @container space-y-4 text-[var(--text)]" aria-label={label}>
      {/* Portada */}
      <header className="overflow-hidden rounded-2xl border" style={{ borderColor: tint('var(--accent)', 35), background: tint('var(--accent)', 7) }}>
        <div className="p-4 sm:p-6">
          <span className={lbl}>{label}</span>
          <h2 className="m-0 mt-1 font-[family-name:var(--display)] text-3xl font-extrabold leading-tight tracking-tight">{empresa || label}</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {ruc && <span className="rounded-full bg-[var(--panel)] px-2.5 py-0.5 font-mono text-xs font-bold ring-1 ring-[var(--line-strong)]">RUC {ruc}</span>}
            {fecha && <span className="rounded-full bg-[var(--panel)] px-2.5 py-0.5 text-xs font-semibold ring-1 ring-[var(--line-strong)]">Emitido {fecha}</span>}
            <span className="rounded-full bg-[var(--panel)] px-2.5 py-0.5 text-xs font-semibold ring-1 ring-[var(--line-strong)]">{secs.length} {secs.length === 1 ? 'capítulo' : 'capítulos'}</span>
            <span className="rounded-full bg-[var(--panel)] px-2.5 py-0.5 text-xs font-semibold ring-1 ring-[var(--line-strong)]">≈ {minutes} min de lectura</span>
            <span className="rounded-full bg-[var(--panel)] px-2.5 py-0.5 text-xs font-semibold ring-1 ring-[var(--line-strong)]">Citas APA 7</span>
          </div>
        </div>
        {secs.length > 1 && (
          <nav aria-label="Índice de capítulos" className="border-t border-[var(--line)] bg-[var(--panel)] p-3 sm:px-6">
            <span className={`${lbl} mb-2`}>Contenido</span>
            <ol className="m-0 grid list-none gap-1.5 p-0 @2xl:grid-cols-2 @5xl:grid-cols-3">
              {secs.map((s, i) => (
                <li key={i}><button type="button" onClick={() => jump(i)} className="group flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-[var(--panel-2)]">
                  <span className="grid size-7 flex-none place-items-center rounded-lg font-[family-name:var(--display)] text-[12px] font-extrabold tabular-nums" style={{ background: tint(color(i), 20), color: color(i) }}>{s.n ? s.n.padStart(2, '0') : '·'}</span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{s.title}</span>
                  <span className="text-[var(--faint)] opacity-0 transition-opacity group-hover:opacity-100"><Ar /></span>
                </button></li>
              ))}
            </ol>
          </nav>
        )}
      </header>

      {/* Barra fija: dónde estoy y cómo moverme */}
      {secs.length > 1 && cur && (
        <div className="sticky top-0 z-20 -mx-1 rounded-2xl border border-[var(--line)] bg-[var(--panel)]/95 px-3 py-2 shadow-sm backdrop-blur" role="navigation" aria-label="Navegación del documento">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => jump(Math.max(0, at - 1))} disabled={at === 0} aria-label="Capítulo anterior" className="grid size-8 flex-none cursor-pointer place-items-center rounded-lg border border-[var(--line-strong)] enabled:hover:bg-[var(--panel-2)] disabled:cursor-default disabled:opacity-40"><Ar rot={180} /></button>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="grid size-7 flex-none place-items-center rounded-lg font-[family-name:var(--display)] text-[12px] font-extrabold tabular-nums" style={{ background: color(at), color: 'var(--accent-ink)' }}>{cur.n ? cur.n.padStart(2, '0') : '·'}</span>
              <span className="min-w-0 truncate text-sm font-bold">{cur.title}</span>
              <span className="flex-none text-xs text-[var(--muted)]">{at + 1} / {secs.length}</span>
            </div>
            <button type="button" onClick={() => jump(Math.min(secs.length - 1, at + 1))} disabled={at === secs.length - 1} aria-label="Capítulo siguiente" className="grid size-8 flex-none cursor-pointer place-items-center rounded-lg border border-[var(--line-strong)] enabled:hover:bg-[var(--panel-2)] disabled:cursor-default disabled:opacity-40"><Ar /></button>
            {body.length > 1 && <button type="button" onClick={() => setShut(allShut ? new Set() : new Set(body))} className="btn ghost sm hidden flex-none @2xl:inline-flex">{allShut ? 'Expandir todo' : 'Solo resumen'}</button>}
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--panel-3)]" role="progressbar" aria-label="Avance de lectura" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(prog * 100)}><i className="block h-full rounded-full bg-[var(--accent)] transition-[width] duration-150" style={{ width: `${prog * 100}%` }} /></div>
        </div>
      )}

      {lead.trim() && <div className={`${card} md doc-lead p-4 text-[15px] text-[var(--muted)]`}><Markdown text={lead.replace(/^\s*#{1,2}\s[^\n]*\n?/, '')} /></div>}

      {secs.map((s, i) => {
        const closed = shut.has(i), exec = isExec(s.title), refs = isRefs(s.title), c = color(i);
        const id = `doc-sec-${i}`;
        return (
          <section key={i} data-ch={i} className="overflow-hidden rounded-2xl border bg-[var(--panel)]" style={{ borderColor: exec ? tint(c, 50) : 'var(--line)', background: exec ? tint(c, 6) : undefined }}>
            <h3 id={headingId(s.heading)} className="m-0 flex items-center gap-3 px-4 py-3 sm:px-5" style={{ borderBottom: closed ? 0 : `1px solid ${tint(c, 25)}` }}>
              <span className="grid size-9 flex-none place-items-center rounded-xl font-[family-name:var(--display)] text-sm font-extrabold tabular-nums" style={{ background: tint(c, 20), color: c }} aria-hidden="true">{s.n ? s.n.padStart(2, '0') : '·'}</span>
              <span className="min-w-0 flex-1 font-[family-name:var(--display)] text-lg font-bold leading-snug">{s.title}</span>
              {exec && <span className="flex-none rounded-full px-2.5 py-0.5 text-[11px] font-bold" style={{ background: tint(c, 20), color: c }}>Para la alta dirección</span>}
              {!exec && (
                <button type="button" className="grid size-8 flex-none cursor-pointer place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]" aria-expanded={!closed} aria-controls={id} onClick={() => toggle(i)} title={closed ? 'Expandir capítulo' : 'Contraer capítulo'}>
                  <Icon name={closed ? 'plus' : 'panel-close'} /><span className="sr-only">{closed ? 'Expandir' : 'Contraer'} {s.title}</span>
                </button>
              )}
            </h3>
            {!closed && <div id={id} className={`md doc-body px-4 pb-5 pt-3 sm:px-5 ${refs ? 'text-sm' : ''}`}><Markdown text={s.body} /></div>}
          </section>
        );
      })}

      <footer className="px-1 pt-1 text-xs leading-relaxed text-[var(--faint)]">Documento generado por Estratega Empresarial a partir de las fuentes citadas (APA 7). Las cifras y supuestos marcados deben ser validados por la dirección antes de su aprobación.</footer>
    </article>
  );
}
