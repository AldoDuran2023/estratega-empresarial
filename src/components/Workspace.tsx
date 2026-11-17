import { createPortal } from 'react-dom';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { stepStore } from '../lib/stepStore';
import { regenerate, stopRequest } from '../lib/flow';
import { exportPdf } from '../lib/pdf';
import { moveReferencesToEnd } from '../lib/references';
import { cleanFailed, foreignRuc, missingParts, splitNotice, toolsLabel } from '../lib/report';
import { activeChat, setState, toast, useStore } from '../lib/store';
import type { AgentMsg, Empresa, Work } from '../lib/types';
import { download, slug } from '../lib/utils';
import { buildItems, empresaInfo, fichaRows, lastReport, workspaceTabs } from '../lib/workspace';
import { Icon } from './Icon';
import { ExportMenu } from './ExportMenu';
import { ReportBody } from './ReportBody';
import { PlanView } from './PlanView';
import { PestelView } from './PestelView';
import { EmpresaView } from './EmpresaView';
import { ResumenView } from './ResumenView';
import { CompetitiveView } from './CompetitiveView';
import { PorterView } from './PorterView';
import { BcgView } from './BcgView';
import { KpiView } from './KpiView';
import { TecnologiaView } from './TecnologiaView';
import { BrechasView } from './BrechasView';
import { EmptySection } from './EmptySection';
import { AnnexCard, ANNEX } from './AnnexCard';
import { InterpretView } from './InterpretView';
import { ReferencesView } from './ReferencesView';
import { isStepped, outline } from '../lib/quadrants';
import { Ico } from './PestelView';
const GROUPS = ['Empresa', 'Documentos', 'Anexos', 'Referencias'];
/** Icono de cada sección en el navegador del informe. */
const TAB_ICON: Record<string, string> = {
  overview: 'M4 5h16v14H4zM4 10h16M9 10v9', empresa: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h2M8 12h2M8 16h2', plan: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3', gestion: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  mvv: 'M12 3l2.5 5.5 6 .8-4.4 4.1 1.1 6L12 16.6 6.8 19.4l1.1-6L3.5 9.3l6-.8L12 3Z', pest: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  porter: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3ZM12 12l8-4.5M12 12v9M12 12 4 7.5', foda: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', competitivo: 'M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 20v-2a3 3 0 0 0-2-2.8',
  bcg: 'M4 4h7v7H4zM13 13h7v7h-7zM13 4h7v7M4 13h7v7', kpi: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 12h.01', tec: 'M4 5h16v11H4zM8 20h8M12 16v4',
  brechas: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 12l4-4M12 7v5', interp: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3Z',
  fuentes: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10', x: 'M5 5h14v14H5z',
};

function Ficha({ e }: { e: Empresa }) {
  const shown = fichaRows(e);
  if (!shown.length) return null;
  return (
    <div className="ficha">
      {shown.map(([k, v]) => {
        const state = k === 'Estado' || k === 'Condición' ? (/^(activo|habido)$/i.test(v) ? 'good' : /^(no habido|no hallado|baja|suspendido|inactivo)/i.test(v) ? 'bad' : '') : '';
        return <div key={k} className={state}><small>{k}</small><b>{v}</b></div>;
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- investigación / análisis en curso */
export function WorkView({ work, emp }: { work: Work; emp: Empresa }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const research = work.kind === 'research';
  const items = useMemo(() => work.real ?? buildItems(work.kind, work.stages), [work]);
  const s = (now - work.t0) / 1000;
  const total = work.stages.reduce((a, x) => a + x.s, 0);
  let acc = 0, idx = work.stages.length - 1, frac = 0.95;
  for (let i = 0; i < work.stages.length; i++) {
    if (s < acc + work.stages[i].s) { idx = i; frac = (s - acc) / work.stages[i].s; break; }
    acc += work.stages[i].s;
  }
  const visible = items.map((it, j) => ({ it, j })).filter(({ it }) => s >= it.at);
  const done = visible.filter(({ it }) => s >= it.until).length;
  const pct = Math.min(96, Math.round((s / total) * 100));
  const name = emp.razon_social || emp.nombre || 'la empresa';
  return (
    <div className="tw-iso @container mx-auto w-full max-w-5xl animate-[rise_.3s_ease-out] space-y-5 px-[clamp(16px,3vw,40px)] py-7 text-[var(--text)]">
      <p className="sr-only" role="status" aria-live="polite">{`${research ? 'Investigando' : 'Analizando'} ${name}: ${work.stages[idx].l}`}</p>
      <section className="relative overflow-hidden rounded-2xl border border-stone-200 bg-[var(--panel)] p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative hidden size-24 flex-none place-items-center sm:grid" aria-hidden="true">
            {[0, 0.87, 1.74].map((d) => <i key={d} className="absolute inset-0 rounded-full border-2 border-[var(--accent)] opacity-0 animate-[ping_2.6s_ease-out_infinite]" style={{ animationDelay: `${d}s` }} />)}
            <span className="grid size-14 place-items-center rounded-full bg-[var(--solid-bg)] text-[var(--solid-ink)] shadow-lg [&_svg]:size-7 [&_svg]:animate-[sweep_3s_ease-in-out_infinite] [&_svg]:stroke-[var(--solid-ink)]"><Icon name={research ? 'search' : 'chart'} /></span>
          </div>
          <div className="dot-slot" aria-hidden="true" />
          <div className="min-w-0 flex-[1_1_18rem]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)]/10 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[var(--accent)]"><i className="size-1.5 animate-pulse rounded-full bg-[var(--accent)]" />{research ? 'Investigación en curso' : 'Análisis estratégico en curso'}</span>
            <h3 className="m-0 mt-1.5 break-words font-[family-name:var(--display)] text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{research ? 'Investigando' : 'Analizando'} {name}</h3>
            <p className="m-0 mt-1 text-sm text-stone-600">{work.label || `${work.stages[idx].l}…`}</p>
          </div>
          <div className="flex flex-none flex-col items-end max-sm:w-full max-sm:flex-row max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3">
            <b className="font-[family-name:var(--display)] text-4xl font-bold leading-none tracking-tight text-[var(--accent)]">{pct}<span className="text-xl text-stone-400">%</span></b>
            <span className="mt-1 text-xs font-semibold text-stone-500">{Math.floor(s / 60)}:{String(Math.floor(s % 60)).padStart(2, '0')} · {research ? 'suele tardar ~1,5 min' : 'suele tardar ~4 min'}</span>
            <button type="button" className="btn ghost xs mt-2 max-sm:ml-auto max-sm:mt-0" onClick={() => stopRequest()}><Icon name="close" />Cancelar</button>
          </div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--panel-3)]" role="progressbar" aria-label="Avance estimado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i className="block h-full rounded-full bg-gradient-to-r from-[var(--accent)] via-[var(--accent)] to-[var(--ok)] transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} /></div>
      </section>

      <div className="grid gap-4 @3xl:grid-cols-[minmax(15rem,20rem)_minmax(0,1fr)] @3xl:items-start">
        <section className="rounded-2xl border border-stone-200 bg-[var(--panel)] p-4 shadow-sm sm:p-5">
          <h4 className="m-0 mb-3 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Etapas</h4>
          <ol className="m-0 grid list-none gap-3.5 p-0">
            {work.stages.map((st, i) => { const st0 = i < idx ? 'done' : i === idx ? 'now' : 'wait'; return (
              <li key={i} className="grid grid-cols-[1.75rem_1fr] items-start gap-x-3 gap-y-1.5">
                <span className={`grid size-7 place-items-center rounded-full text-xs font-bold transition-colors ${st0 === 'done' ? 'bg-[var(--ok)] text-[var(--accent-ink)]' : st0 === 'now' ? 'animate-pulse bg-[var(--accent)] text-[var(--accent-ink)] shadow-md' : 'border border-dashed border-stone-400 text-stone-500'}`}>{st0 === 'done' ? <span className="[&_svg]:size-3.5 [&_svg]:stroke-[var(--solid-ink)] [&_svg]:stroke-[3]"><Icon name="check" /></span> : i + 1}</span>
                <div className="min-w-0"><span className={`block text-sm leading-snug ${st0 === 'now' ? 'font-bold' : st0 === 'done' ? 'font-semibold text-stone-600' : 'text-stone-500'}`}>{st.l}</span>
                  <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${i < idx ? 100 : i === idx ? Math.min(95, frac * 100) : 0}%`, background: i < idx ? 'var(--ok)' : 'var(--accent)' }} /></span></div>
              </li>); })}
          </ol>
        </section>
        <section className="wk-activity min-w-0 rounded-2xl border border-stone-200 bg-[var(--panel)] p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2"><h4 className="m-0 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Actividad del agente</h4>{visible.length > 0 && <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-0.5 text-[11px] font-bold text-stone-600">{done} de {items.length} listas</span>}</div>
          <ul className="m-0 grid max-h-[min(52vh,520px)] list-none gap-2 overflow-y-auto p-0">
            {visible.length === 0 && <li className="text-sm text-stone-500">Preparando la búsqueda…</li>}
            {[...visible].reverse().map(({ it, j }) => {
              const fin = s >= it.until;
              return (
                <li key={j} className={`grid animate-[slidein_.35s_ease-out] grid-cols-[2.25rem_1fr_auto] items-center gap-3 rounded-xl border bg-[var(--panel-2)] px-3 py-2.5 ${fin ? 'border-stone-200' : 'border-[var(--accent)]/40'}`}>
                  <span className={`grid size-9 place-items-center rounded-full [&_svg]:size-[18px] ${fin ? 'bg-[var(--ok)]/15 text-[var(--ok)]' : 'bg-[var(--accent)]/15 text-[var(--accent)]'}`}><Icon name={it.d ? 'globe' : 'chart'} /></span>
                  <span className="min-w-0"><b className="block truncate text-sm font-semibold">{it.d || it.t}</b>{it.d && <small className="block truncate text-xs text-stone-600">{it.t}</small>}</span>
                  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${fin ? 'bg-[var(--ok)]/10 text-[var(--ok)]' : 'bg-[var(--accent)]/10 text-[var(--accent)]'}`}><i className={`size-1.5 rounded-full ${fin ? 'bg-[var(--ok)]' : 'animate-pulse bg-[var(--accent)]'}`} />{fin ? (it.d ? 'Analizada' : 'Listo') : (it.d ? 'Leyendo…' : 'En curso…')}</span>
                </li>
              );
            })}
          </ul>
          <p className="m-0 mt-3 text-xs leading-snug text-stone-500">{research ? 'Vista estimada de las etapas: el flujo no informa qué fuentes consulta. Las fuentes realmente usadas quedan en la pestaña «Fuentes» del informe.' : 'Vista estimada de las etapas: el tiempo real puede variar.'}</p>
        </section>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- informe en pestañas */
function ReportPane({ chatId, msg, emp, animate, all }: { chatId: string; msg: AgentMsg; emp: Empresa; animate: boolean; all: { pdf: () => void; md: () => void; copy: () => void; json?: () => void } }) {
  const { notice, body: text } = useMemo(() => splitNotice(cleanFailed(moveReferencesToEnd(msg.text))), [msg.text]);
  const tabs = useMemo(() => workspaceTabs(text, emp, msg.meta?.estructura), [text, emp, msg.meta?.estructura]);
  const [active, setActive] = useState('');
  /* El botón Exportar vive en la cabecera del panel (junto a Regenerar), no en la fila de pestañas. */
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById('ws-export-slot')); }, []);
  const [ready, setReady] = useState(animate ? 1 : tabs.length);
  const count = useRef(1);
  const bar = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const run = msg.meta?.run;
  const other = foreignRuc(text, run);
  const missing = useMemo(() => [...new Set([...missingParts(text, run), ...tabs.filter((t) => t.failed).map((t) => t.label)])], [text, run, tabs]);
  const title = emp.razon_social || emp.nombre || run?.nombre || '';

  /* Cada pestaña con contenido se exporta por separado: el Plan y el Informe de gestión como documentos y las demás como anexos. */
  const docOf = (t: { id: string; label: string; md: string; failed?: boolean }) => (t.md?.trim() && !t.failed ? { id: t.id, md: t.md, label: t.id === 'plan' || t.id === 'gestion' ? t.label : `Anexo: ${t.label}` } : undefined);
  const exportDoc = (d: { label: string; md: string }, kind: 'pdf' | 'md' | 'copy') => {
    const doc = moveReferencesToEnd(d.md);
    const other = foreignRuc(doc, run);
    if (other) return toast(`Este documento nombra otro RUC (${other}). No se exporta para no mezclar empresas; vuelve a generarlo.`, true, 7000);
    if (kind === 'pdf') exportPdf({ empresa: run?.nombre || title, ruc: run?.ruc, markdown: doc, documento: d.label });
    else if (kind === 'md') download(`${slug(run?.nombre || title)}-${slug(d.label)}.md`, doc);
    else navigator.clipboard.writeText(doc).then(() => toast(`${d.label} copiado.`), () => toast('No se pudo copiar.', true));
  };

  /* Las pestañas se van activando una a una; Empresa se muestra primero. */
  useEffect(() => {
    if (!animate) return;
    if (tabs.length < 2) { setState({ reveal: null }); return; }
    const t = setInterval(() => {
      count.current += 1;
      setReady(count.current);
      if (count.current >= tabs.length) { clearInterval(t); setState({ reveal: null }); }
    }, 1400);
    return () => clearInterval(t);
  }, [animate, tabs.length]);

  const idx = Math.max(0, tabs.findIndex((t) => t.id === active));
  const cur = tabs[idx];
  /* La sección elegida se mantiene visible dentro del navegador. */
  /* Solo se desplaza el menú: scrollIntoView movería también la página y rompería el marco fijo. */
  useEffect(() => {
    const b = bar.current, el = b?.querySelector<HTMLElement>(`[data-tab="${cur.id}"]`);
    if (!b || !el) return;
    const r = el.getBoundingClientRect(), br = b.getBoundingClientRect();
    if (r.top < br.top) b.scrollTop += r.top - br.top - 8; else if (r.bottom > br.bottom) b.scrollTop += r.bottom - br.bottom + 8;
  }, [cur.id, ready]);
  /* Plan estratégico e Informe de gestión son entregables: un solo documento largo, con su índice por desplazamiento y sin los cuadros de las demás pestañas. */
  const isDoc = cur.id === 'plan' || cur.id === 'gestion';
  /* El título de la pestaña del navegador sigue a la sección abierta (ubicación, historial y lectores de pantalla). */
  useEffect(() => { const base = document.title; document.title = `${cur.label}${title ? ` · ${title}` : ''} — Estratega`; return () => { document.title = base; }; }, [cur.label, title]);
  const stepped = useMemo(() => !isDoc && cur.id !== 'pest' && cur.id !== 'empresa' && isStepped(cur.md), [isDoc, cur.id, cur.md]);
  const items = useMemo(() => (cur.id === 'pest' || cur.id === 'empresa' || cur.id === 'competitivo' || cur.id === 'porter' || cur.id === 'bcg' || cur.id === 'kpi' || cur.id === 'tec' || cur.id === 'interp' || cur.id === 'brechas' || cur.id === 'fuentes' || stepped ? [] : outline(cur.md, isDoc)), [cur.id, cur.md, stepped, isDoc]);
  const steps = useSyncExternalStore(stepStore.subscribe, stepStore.get);
  const [spy, setSpy] = useState('');
  /* Secciones cuyas subsecciones el usuario contrajo (se recuerda en el navegador). */
  const [shutSubs, setShutSubs] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('estratega.shutSubs') || '[]'); } catch { return []; } });
  const toggleSubs = (id: string) => setShutSubs((v) => { const n = v.includes(id) ? v.filter((x) => x !== id) : [...v, id]; try { localStorage.setItem('estratega.shutSubs', JSON.stringify(n)); } catch { /* sin almacenamiento */ } return n; });
  useEffect(() => { panel.current?.scrollTo({ top: 0 }); setSpy(''); }, [active]);
  /* Se desplaza solo el panel: scrollIntoView también movería los contenedores superiores y descuadraría el diseño (segundo scroll). */
  const jump = (id: string) => {
    const p = panel.current, el = p?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    setSpy(id);
    if (p && el) p.scrollTo({ top: p.scrollTop + el.getBoundingClientRect().top - p.getBoundingClientRect().top - 12, behavior: 'smooth' });
  };
  /* Resalta en el índice la fase que se está leyendo. */
  const onScroll = () => {
    const p = panel.current; if (!p || !items.length) return;
    const top = p.getBoundingClientRect().top + 90;
    let cur = '';
    for (const it of items) { const el = p.querySelector(`#${CSS.escape(it.id)}`); if (el && el.getBoundingClientRect().top <= top) cur = it.id; }
    if (p.scrollTop + p.clientHeight >= p.scrollHeight - 8) cur = items[items.length - 1].id;
    setSpy(cur);
  };
  const at = spy || items[0]?.id || '';
  const go = (i: number) => {
    const t = tabs[(i + tabs.length) % tabs.length];
    setActive(t.id);
    requestAnimationFrame(() => bar.current?.querySelector<HTMLElement>(`[data-tab="${t.id}"]`)?.focus());
  };

  const view = (
    <>
              {cur.id === 'overview' && <ResumenView name={title} tabs={tabs} onOpen={setActive} />}
              {cur.id === 'empresa' && <EmpresaView emp={emp} md={cur.md} refs={tabs.find((t) => t.id === 'fuentes')?.md ?? ''} />}
              {cur.id !== 'empresa' && cur.ficha && <Ficha e={emp} />}
              {cur.id !== 'empresa' && cur.md && cur.empty && <EmptySection label={cur.label} failed={cur.failed} onRetry={run ? () => regenerate(chatId, msg.id) : undefined} />}
              {cur.id !== 'empresa' && cur.md && !cur.empty && (cur.id === 'pest' ? <PestelView md={cur.md} /> : cur.id === 'competitivo' ? <CompetitiveView md={cur.md} /> : cur.id === 'porter' ? <PorterView md={cur.md} /> : cur.id === 'bcg' ? <BcgView md={cur.md} /> : cur.id === 'kpi' ? <KpiView md={cur.md} /> : cur.id === 'tec' ? <TecnologiaView md={cur.md} /> : cur.id === 'brechas' ? <BrechasView md={cur.md} data={msg.meta?.estructura?.brechas_pnt} /> : cur.id === 'fuentes' ? <ReferencesView md={cur.md} /> : cur.id === 'interp' ? <InterpretView md={cur.md} extra={tabs.find((t) => t.id === 'foda')?.md} /> : isDoc ? <PlanView md={cur.md} label={cur.label} empresa={title} ruc={emp.ruc || run?.ruc} ts={msg.ts} /> : <div className="md"><ReportBody md={cur.md} /></div>)}
    </>
  );
  const exportMenu = <ExportMenu groups={[
                { title: 'Esta sección', subtitle: docOf(cur)?.label, items: docOf(cur) ? [
                  { icon: 'file-text', label: 'PDF', hint: 'Imprimir o guardar como PDF', run: () => exportDoc(docOf(cur)!, 'pdf') },
                  { icon: 'download', label: 'Markdown', hint: 'Archivo .md', run: () => exportDoc(docOf(cur)!, 'md') },
                  { icon: 'copy', label: 'Copiar', hint: 'Al portapapeles', run: () => exportDoc(docOf(cur)!, 'copy') },
                ] : [] },
                { title: 'Informe completo', items: [
                  { icon: 'file-text', label: 'PDF', hint: 'Todas las secciones', run: all.pdf },
                  { icon: 'download', label: 'Markdown', hint: 'Archivo .md', run: all.md },
                  { icon: 'copy', label: 'Copiar', hint: 'Al portapapeles', run: all.copy },
                  ...(all.json ? [{ icon: 'download' as const, label: 'JSON', hint: 'Datos estructurados', run: all.json }] : []),
                ] },
              ]} />;
  return (
    <div className="rep">
      {slot && createPortal(exportMenu, slot)}
      {notice && <div className="report-warn" role="status"><Icon name="alert" />{notice}</div>}
      {other && <div className="report-warn" role="alert"><Icon name="alert" />Este informe menciona otro RUC ({other}), distinto al de {emp.razon_social || run?.nombre}. Revísalo o regenéralo antes de usarlo.</div>}
      {missing.length > 0 && (
        <div className="report-warn partial" role="alert">
          <Icon name="alert" /><span>Informe incompleto: faltan {missing.join(', ')}. La respuesta del agente se cortó antes de terminar.</span>
          {run && <button className="btn solid sm" onClick={() => regenerate(chatId, msg.id)}><Icon name="refresh" />Regenerar</button>}
        </div>
      )}
      <div className="rep-grid">
      <nav className="rep-nav" aria-label="Secciones del informe">
        <select aria-label="Sección del informe" value={cur.id} onChange={(e) => setActive(e.target.value)} className="rep-select">
          {tabs.map((t, i) => <option key={t.id} value={t.id} disabled={i >= ready}>{t.label}</option>)}
        </select>
        <div className="rep-list" role="tablist" aria-label="Secciones del informe" aria-orientation="vertical" ref={bar}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); go(idx + 1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); go(idx - 1); }
            else if (e.key === 'Home') { e.preventDefault(); go(0); }
            else if (e.key === 'End') { e.preventDefault(); go(tabs.length - 1); }
          }}>
          {tabs.map((t, i) => {
            const on = i === idx, wait = i >= ready, newGroup = i === 0 || t.group !== tabs[i - 1].group;
            const open = !shutSubs.includes(t.id);
            const allSubs = on && steps.metas.length > 1 && !isDoc ? steps.metas : [];
            const hasSubs = allSubs.length > 0 || (on && isDoc && items.length > 1);
            const subs = open ? allSubs : [];
            return (
              <div key={t.id} className="rep-item">
                {newGroup && <span className="rep-group">{GROUPS[t.group ?? 2]}</span>}
                <div className="rep-row">
                <button role="tab" id={`tab-${t.id}`} aria-controls="panel-ws" data-tab={t.id} aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => setActive(t.id)} disabled={wait}
                  className={`rep-tab${on ? ' on' : ''}${wait ? ' wait' : ''}${t.failed || t.empty ? ' bad' : ''}${animate && i > 0 && i === ready - 1 ? ' fresh' : ''}`}>
                  <span className="rep-ico" aria-hidden="true"><Ico d={TAB_ICON[t.id] ?? TAB_ICON.x} size={16} /></span>
                  <span className="rep-lbl">{t.label}</span>
                  {(t.failed || t.empty) && <i className="rep-warn" title="Sección incompleta" />}
                </button>
                {hasSubs && <button type="button" className="rep-fold" onClick={() => toggleSubs(t.id)} aria-expanded={open} aria-label={`${open ? 'Contraer' : 'Expandir'} subsecciones de ${t.label}`} title={open ? 'Contraer subsecciones' : 'Expandir subsecciones'}><svg viewBox="0 0 24 24" aria-hidden="true" style={{ transform: open ? undefined : 'rotate(-90deg)' }}><path d="m6 9 6 6 6-6" /></svg></button>}
                </div>
                {subs.length > 0 && (
                  <ol className="rep-subs" aria-label={`Subsecciones de ${t.label}`}>
                    {subs.map((m, k) => { const cur2 = k === steps.shown, seen = steps.seen.includes(k); return (
                      <li key={m.key}><button type="button" className={`${cur2 ? 'on' : ''}${seen && !cur2 ? ' seen' : ''}`} aria-current={cur2 ? 'step' : undefined} onClick={() => stepStore.go(k)}><i>{seen && !cur2 ? '✓' : k + 1}</i><span>{m.title}</span></button></li>); })}
                  </ol>
                )}
                {open && on && isDoc && items.length > 1 && (
                  <ol className="rep-subs" aria-label={`Contenido de ${t.label}`}>
                    {items.map((it) => <li key={it.id} className={`l${it.level}`}><button type="button" className={at === it.id ? 'on' : ''} aria-current={at === it.id ? 'location' : undefined} onClick={() => jump(it.id)}><span>{it.text}</span></button></li>)}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      </nav>
      <div className="rep-main">
      <div className={`ws-panel${idx < ready && ANNEX[cur.id] && cur.md && !cur.empty ? ' ax-mode' : ''}`} id="panel-ws" role="tabpanel" aria-labelledby={`tab-${cur.id}`} ref={panel} onScroll={onScroll}>
        {idx >= ready ? (
          <div className="skel"><p><Icon name="search" />Preparando «{cur.label}»…</p><i /><i /><i /><i className="blk" /><i /><i /></div>
        ) : (
          <div className={`sec-wrap${isDoc ? ' is-doc' : ''}`} key={cur.id}>
            <div className="sec">
              {ANNEX[cur.id] && cur.md && !cur.empty ? <AnnexCard id={cur.id} md={cur.md} tabs={tabs} onOpen={setActive}>{view}</AnnexCard> : view}
            </div>
          </div>
        )}
      </div>
      </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- panel */
export function Workspace() {
  const chat = useStore((s) => activeChat(s));
  const work = useStore((s) => s.work);
  const reveal = useStore((s) => s.reveal);
  const sideHidden = useStore((s) => s.sidebarHidden);
  const unread = useStore((s) => s.chatUnread);
  if (!chat) return null;
  const report = lastReport(chat);
  const emp = empresaInfo(chat);
  const working = work && work.chatId === chat.id ? work : null;
  const run = report?.meta?.run;
  const title = emp.razon_social || emp.nombre || chat.title;
  const sub = [emp.ruc && `RUC ${emp.ruc}`, run && toolsLabel(run)].filter(Boolean).join(' · ');
  const md = report ? cleanFailed(moveReferencesToEnd(report.text)) : '';
  const copy = async () => { try { await navigator.clipboard.writeText(md); toast('Informe copiado.'); } catch { toast('No se pudo copiar.', true); } };
  const json = () => download(`${slug(run?.nombre || title)}.json`, JSON.stringify({ empresa: { razon_social: emp.razon_social || run?.nombre, ruc: emp.ruc || run?.ruc, ...emp }, estructura: report?.meta?.estructura }, null, 2));
  const pdf = () => {
    const other = foreignRuc(md, run);
    if (other) return toast(`Este informe nombra otro RUC (${other}). No se exporta para no mezclar empresas; vuelve a generarlo.`, true, 7000);
    exportPdf({ empresa: run?.nombre || title, ruc: run?.ruc, herramientas: toolsLabel(run), markdown: md });
  };
  return (
    <section className="workspace" aria-label="Panel de análisis">
      <header className="ws-head">
        <button className={`icon-btn${sideHidden ? '' : ' only-mobile'}`} onClick={() => setState({ sidebarOpen: true, sidebarHidden: false })} aria-label="Abrir historial" title="Mostrar historial"><Icon name="menu" /></button>
        <span className="hidden size-10 flex-none place-items-center rounded-full bg-[var(--solid-bg)] font-[family-name:var(--display)] text-base font-bold text-[var(--solid-ink)] shadow-md sm:grid" aria-hidden="true">{(title || '?').trim().charAt(0).toUpperCase()}</span>
        <div className="ws-title"><h2 className="!text-lg !font-bold tracking-tight">{title}</h2><span>{sub}</span></div>
        <div className="ws-actions">
          <span className="dot-home" aria-hidden="true" />
          <span id="ws-export-slot" className="contents" />
          {report && !working && (
            <>
              {run && <button className="btn ghost xs" onClick={() => regenerate(chat.id, report.id)} title="Volver a generar el informe" aria-label="Regenerar informe"><Icon name="refresh" /><span className="lbl">Regenerar</span></button>}
            </>
          )}
          <button className="btn ghost sm ws-chat-btn" onClick={() => setState({ chatPane: true, chatUnread: false })} aria-label="Mostrar el chat" title="Mostrar el chat"><Icon name="message" /><span className="lbl">Chat</span>{unread && <i className="unread" />}</button>
        </div>
      </header>
      <div className="ws-body">
        {working ? <WorkView work={working} emp={emp} />
          : report ? <ReportPane key={report.id} chatId={chat.id} msg={report} emp={emp} animate={reveal === report.id} all={{ pdf, md: () => download(`${slug(run?.nombre || title)}.md`, md), copy, json: report.meta?.estructura ? json : undefined }} />
          : <div className="idle"><Ficha e={emp} /><p>El análisis aún no tiene resultados. Cuando termine la investigación verás aquí el informe en pestañas.</p></div>}
      </div>
    </section>
  );
}
