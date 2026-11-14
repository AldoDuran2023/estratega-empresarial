import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { stepStore } from '../lib/stepStore';
import { regenerate, stopRequest } from '../lib/flow';
import { exportPdf } from '../lib/pdf';
import { moveReferencesToEnd } from '../lib/references';
import { foreignRuc, missingParts, splitNotice, toolsLabel } from '../lib/report';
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
import { CompetitiveView } from './CompetitiveView';
import { PorterView } from './PorterView';
import { BcgView } from './BcgView';
import { KpiView } from './KpiView';
import { TecnologiaView } from './TecnologiaView';
import { BrechasView } from './BrechasView';
import { EmptySection } from './EmptySection';
import { InterpretView } from './InterpretView';
import { ReferencesView } from './ReferencesView';
import { isStepped, outline } from '../lib/quadrants';
import type { IconName } from './Icon';

/** Icono y color de cada pestaña (los colores de los análisis siguen la paleta del PESTEL). */
const TAB_UI: Record<string, [IconName, string]> = {
  empresa: ['building', '#334155'], plan: ['target', '#0096C7'], gestion: ['file-text', '#10B981'],
  pest: ['globe', '#F59E0B'], porter: ['users', '#EF4444'], foda: ['grid', '#10B981'],
  competitivo: ['flag', '#F97316'], bcg: ['layers', '#4F46E5'], kpi: ['chart', '#00B4D8'], tec: ['layers', '#0096C7'], fuentes: ['book', '#64748B'],
};
const GROUPS = ['Empresa', 'Documentos', 'Análisis', 'Referencias'];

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
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0096C7] via-[#5dcafd] to-[#10B981]" />
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative hidden size-24 flex-none place-items-center sm:grid" aria-hidden="true">
            {[0, 0.87, 1.74].map((d) => <i key={d} className="absolute inset-0 rounded-full border-2 border-[#0096C7] opacity-0 animate-[ping_2.6s_ease-out_infinite]" style={{ animationDelay: `${d}s` }} />)}
            <span className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-[#0096C7] to-[#10B981] text-white shadow-lg [&_svg]:size-7 [&_svg]:animate-[sweep_3s_ease-in-out_infinite] [&_svg]:stroke-white"><Icon name={research ? 'search' : 'chart'} /></span>
          </div>
          <div className="dot-slot" aria-hidden="true" />
          <div className="min-w-0 flex-[1_1_18rem]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00B4D8]/10 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#0369a1]"><i className="size-1.5 animate-pulse rounded-full bg-[#0096C7]" />{research ? 'Investigación en curso' : 'Análisis estratégico en curso'}</span>
            <h3 className="m-0 mt-1.5 break-words font-[family-name:var(--display)] text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{research ? 'Investigando' : 'Analizando'} {name}</h3>
            <p className="m-0 mt-1 text-sm text-stone-600">{work.label || `${work.stages[idx].l}…`}</p>
          </div>
          <div className="flex flex-none flex-col items-end max-sm:w-full max-sm:flex-row max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3">
            <b className="font-[family-name:var(--display)] text-4xl font-bold leading-none tracking-tight text-[#0096C7]">{pct}<span className="text-xl text-stone-400">%</span></b>
            <span className="mt-1 text-xs font-semibold text-stone-500">{Math.floor(s / 60)}:{String(Math.floor(s % 60)).padStart(2, '0')} · {research ? 'suele tardar ~1,5 min' : 'suele tardar ~4 min'}</span>
            <button type="button" className="btn ghost xs mt-2 max-sm:ml-auto max-sm:mt-0" onClick={() => stopRequest()}><Icon name="close" />Cancelar</button>
          </div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--panel-3)]" role="progressbar" aria-label="Avance estimado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i className="block h-full rounded-full bg-gradient-to-r from-[#0096C7] via-[#5dcafd] to-[#10B981] transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} /></div>
      </section>

      <div className="grid gap-4 @3xl:grid-cols-[minmax(15rem,20rem)_minmax(0,1fr)] @3xl:items-start">
        <section className="rounded-2xl border border-stone-200 bg-[var(--panel)] p-4 shadow-sm sm:p-5">
          <h4 className="m-0 mb-3 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Etapas</h4>
          <ol className="m-0 grid list-none gap-3.5 p-0">
            {work.stages.map((st, i) => { const st0 = i < idx ? 'done' : i === idx ? 'now' : 'wait'; return (
              <li key={i} className="grid grid-cols-[1.75rem_1fr] items-start gap-x-3 gap-y-1.5">
                <span className={`grid size-7 place-items-center rounded-full text-xs font-bold transition-colors ${st0 === 'done' ? 'bg-[#10B981] text-white' : st0 === 'now' ? 'animate-pulse bg-[#0096C7] text-white shadow-md' : 'border border-dashed border-stone-400 text-stone-500'}`}>{st0 === 'done' ? <span className="[&_svg]:size-3.5 [&_svg]:stroke-white [&_svg]:stroke-[3]"><Icon name="check" /></span> : i + 1}</span>
                <div className="min-w-0"><span className={`block text-sm leading-snug ${st0 === 'now' ? 'font-bold' : st0 === 'done' ? 'font-semibold text-stone-600' : 'text-stone-500'}`}>{st.l}</span>
                  <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${i < idx ? 100 : i === idx ? Math.min(95, frac * 100) : 0}%`, background: i < idx ? '#10B981' : '#0096C7' }} /></span></div>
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
                <li key={j} className={`grid animate-[slidein_.35s_ease-out] grid-cols-[2.25rem_1fr_auto] items-center gap-3 rounded-xl border bg-[var(--panel-2)] px-3 py-2.5 ${fin ? 'border-stone-200' : 'border-[#0096C7]/40'}`}>
                  <span className={`grid size-9 place-items-center rounded-full [&_svg]:size-[18px] ${fin ? 'bg-emerald-500/15 text-[#059669]' : 'bg-[#00B4D8]/15 text-[#0096C7]'}`}><Icon name={it.d ? 'globe' : 'chart'} /></span>
                  <span className="min-w-0"><b className="block truncate text-sm font-semibold">{it.d || it.t}</b>{it.d && <small className="block truncate text-xs text-stone-600">{it.t}</small>}</span>
                  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${fin ? 'bg-emerald-500/10 text-[#047857]' : 'bg-[#00B4D8]/10 text-[#0369a1]'}`}><i className={`size-1.5 rounded-full ${fin ? 'bg-[#10B981]' : 'animate-pulse bg-[#0096C7]'}`} />{fin ? (it.d ? 'Analizada' : 'Listo') : (it.d ? 'Leyendo…' : 'En curso…')}</span>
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
  const { notice, body: text } = useMemo(() => splitNotice(moveReferencesToEnd(msg.text)), [msg.text]);
  const tabs = useMemo(() => workspaceTabs(text, emp, msg.meta?.estructura), [text, emp, msg.meta?.estructura]);
  const [active, setActive] = useState('');
  const [ready, setReady] = useState(animate ? 1 : tabs.length);
  const count = useRef(1);
  const bar = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  const panel = useRef<HTMLDivElement>(null);
  const run = msg.meta?.run;
  const other = foreignRuc(text, run);
  const missing = missingParts(text, run);
  const title = emp.razon_social || emp.nombre || run?.nombre || '';

  /* Cada pestaña con contenido se exporta por separado: el Plan y el Informe de gestión como documentos y las demás como anexos. */
  const docOf = (t: { id: string; label: string; md: string }) => (t.md?.trim() ? { id: t.id, md: t.md, label: t.id === 'plan' || t.id === 'gestion' ? t.label : `Anexo: ${t.label}` } : undefined);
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
  /* La pestaña elegida se centra en la barra (sin cortarse en los bordes) y se atenúan los extremos donde aún hay más pestañas. */
  const measureEdge = () => { const b = bar.current; if (b) setEdge((p) => { const l = b.scrollLeft > 2, r = b.scrollLeft + b.clientWidth < b.scrollWidth - 2; return p.l === l && p.r === r ? p : { l, r }; }); };
  useEffect(() => {
    const b = bar.current, el = b?.querySelector<HTMLElement>(`[data-tab="${cur.id}"]`);
    if (b && el) b.scrollTo({ left: Math.max(0, el.offsetLeft - (b.clientWidth - el.offsetWidth) / 2), behavior: 'smooth' });
  }, [cur.id, ready]);
  useEffect(() => { measureEdge(); window.addEventListener('resize', measureEdge); return () => window.removeEventListener('resize', measureEdge); }, [ready, tabs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const fade = `linear-gradient(to right, ${edge.l ? 'transparent, #000 32px' : '#000, #000'}, ${edge.r ? '#000 calc(100% - 32px), transparent' : '#000, #000'})`;
  /* Plan estratégico e Informe de gestión son entregables: un solo documento largo, con su índice por desplazamiento y sin los cuadros de las demás pestañas. */
  const isDoc = cur.id === 'plan' || cur.id === 'gestion';
  /* El título de la pestaña del navegador sigue a la sección abierta (ubicación, historial y lectores de pantalla). */
  useEffect(() => { const base = document.title; document.title = `${cur.label}${title ? ` · ${title}` : ''} — Estratega`; return () => { document.title = base; }; }, [cur.label, title]);
  const stepped = useMemo(() => !isDoc && cur.id !== 'pest' && cur.id !== 'empresa' && isStepped(cur.md), [isDoc, cur.id, cur.md]);
  const items = useMemo(() => (cur.id === 'pest' || cur.id === 'empresa' || cur.id === 'competitivo' || cur.id === 'porter' || cur.id === 'bcg' || cur.id === 'kpi' || cur.id === 'tec' || cur.id === 'interp' || cur.id === 'fuentes' || stepped ? [] : outline(cur.md, isDoc)), [cur.id, cur.md, stepped, isDoc]);
  const steps = useSyncExternalStore(stepStore.subscribe, stepStore.get);
  const [spy, setSpy] = useState('');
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
  const pos = Math.max(0, items.findIndex((it) => it.id === at));
  const go = (i: number) => {
    const t = tabs[(i + tabs.length) % tabs.length];
    setActive(t.id);
    requestAnimationFrame(() => bar.current?.querySelector<HTMLElement>(`[data-tab="${t.id}"]`)?.focus());
  };

  return (
    <div className="rep">
      {notice && <div className="report-warn" role="status"><Icon name="alert" />{notice}</div>}
      {other && <div className="report-warn" role="alert"><Icon name="alert" />Este informe menciona otro RUC ({other}), distinto al de {emp.razon_social || run?.nombre}. Revísalo o regenéralo antes de usarlo.</div>}
      {missing.length > 0 && (
        <div className="report-warn partial" role="alert">
          <Icon name="alert" /><span>Informe incompleto: faltan {missing.join(', ')}. La respuesta del agente se cortó antes de terminar.</span>
          {run && <button className="btn solid sm" onClick={() => regenerate(chatId, msg.id)}><Icon name="refresh" />Regenerar</button>}
        </div>
      )}
      <div className="flex-none border-b border-stone-200/90 bg-[var(--bg)] px-[clamp(12px,2vw,28px)] pt-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-stone-500">
          <span>Sección {idx + 1} de {tabs.length} · <b className="text-stone-800">{cur.label}</b></span>
          <span className="flex items-center gap-2">
            <ExportMenu groups={[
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
            ]} />
          <span className="hidden gap-1 sm:flex">
            <button className="grid size-6 place-items-center rounded-lg border border-stone-200 bg-[var(--panel)] hover:bg-stone-100" onClick={() => go(idx - 1)} aria-label="Sección anterior" title="Anterior"><span className="[&_svg]:size-3.5 -rotate-90"><Icon name="arrow-up" /></span></button>
            <button className="grid size-6 place-items-center rounded-lg border border-stone-200 bg-[var(--panel)] hover:bg-stone-100" onClick={() => go(idx + 1)} aria-label="Sección siguiente" title="Siguiente"><span className="[&_svg]:size-3.5 rotate-90"><Icon name="arrow-up" /></span></button>
          </span>
          </span>
        </div>
        <div className="relative flex gap-1.5 overflow-x-auto px-1 pb-3 pt-1.5 [scrollbar-width:none]" style={{ maskImage: fade, WebkitMaskImage: fade }} onScroll={measureEdge} onWheel={(e) => { const b = bar.current; if (b && b.scrollWidth > b.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) b.scrollLeft += e.deltaY; }} role="tablist" aria-label="Secciones del informe" ref={bar}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
            else if (e.key === 'Home') { e.preventDefault(); go(0); }
            else if (e.key === 'End') { e.preventDefault(); go(tabs.length - 1); }
          }}>
          {tabs.map((t, i) => {
            const [ico, col] = TAB_UI[t.id] ?? ['file', '#78716c'];
            const on = i === idx, wait = i >= ready, newGroup = i > 0 && t.group !== tabs[i - 1].group;
            return (
              <div key={t.id} className="flex items-center gap-1.5">
                {newGroup && <span className="mx-1 h-6 w-px bg-stone-300" aria-hidden="true" title={GROUPS[t.group ?? 2]} />}
                <button role="tab" id={`tab-${t.id}`} aria-controls="panel-ws" data-tab={t.id} aria-selected={on} tabIndex={on ? 0 : -1} title={`${GROUPS[t.group ?? 2]} · ${t.label}`} onClick={() => setActive(t.id)}
                  className={`flex flex-none cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-[13px] font-bold transition-colors duration-200 ${wait ? 'border-dashed border-stone-300 text-stone-400' : on ? 'border-transparent text-white' : 'border-stone-200 bg-[var(--panel)] text-stone-700 hover:bg-[var(--panel-2)]'}${animate && i > 0 && i === ready - 1 ? ' animate-pulse' : ''}`}
                  style={on && !wait ? { background: col } : undefined}>
                  <span className="[&_svg]:size-4" style={{ color: on && !wait ? '#fff' : wait ? undefined : col }}><Icon name={ico} /></span>{t.label}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <div className="ws-panel" id="panel-ws" role="tabpanel" aria-labelledby={`tab-${cur.id}`} ref={panel} onScroll={onScroll}>
        {idx >= ready ? (
          <div className="skel"><p><Icon name="search" />Preparando «{cur.label}»…</p><i /><i /><i /><i className="blk" /><i /><i /></div>
        ) : (
          <div className={`sec-wrap${items.length > 1 || stepped ? ' has-idx' : ''}${isDoc ? ' is-doc' : ''}`} key={cur.id}>
            <div className="sec">
              {cur.id === 'empresa' && <EmpresaView emp={emp} md={cur.md} refs={tabs.find((t) => t.id === 'fuentes')?.md ?? ''} />}
              {cur.id !== 'empresa' && cur.ficha && <Ficha e={emp} />}
              {cur.id !== 'empresa' && cur.md && cur.empty && <EmptySection label={cur.label} />}
              {cur.id !== 'empresa' && cur.md && !cur.empty && (cur.id === 'pest' ? <PestelView md={cur.md} /> : cur.id === 'competitivo' ? <CompetitiveView md={cur.md} /> : cur.id === 'porter' ? <PorterView md={cur.md} /> : cur.id === 'bcg' ? <BcgView md={cur.md} /> : cur.id === 'kpi' ? <KpiView md={cur.md} /> : cur.id === 'tec' ? <TecnologiaView md={cur.md} /> : cur.id === 'brechas' ? <BrechasView md={cur.md} data={msg.meta?.estructura?.brechas_pnt} /> : cur.id === 'fuentes' ? <ReferencesView md={cur.md} /> : cur.id === 'interp' ? <InterpretView md={cur.md} extra={tabs.find((t) => t.id === 'foda')?.md} /> : isDoc ? <PlanView md={cur.md} label={cur.label} empresa={title} ruc={emp.ruc || run?.ruc} ts={msg.ts} /> : <div className="md"><ReportBody md={cur.md} /></div>)}
            </div>
            {stepped && steps.metas.length > 1 && (
              <nav className="idx" aria-label="Secciones del análisis">
                <div className="mb-2 flex items-baseline justify-between gap-2"><b className="!mb-0">En esta sección</b><span className="text-[11px] font-bold text-[var(--faint)]">{steps.shown + 1}/{steps.metas.length}</span></div>
                <div className="mb-3 h-1 overflow-hidden rounded-full bg-[var(--panel-3)]" aria-hidden="true"><i className="block h-full rounded-full transition-all duration-300" style={{ width: `${((steps.shown + 1) / steps.metas.length) * 100}%`, background: steps.metas[steps.shown]?.color }} /></div>
                <ol>{steps.metas.map((m, i) => { const on = i === steps.shown, seen = steps.seen.includes(i); return (
                  <li key={m.key} className={on ? 'on' : ''}>
                    <button onClick={() => stepStore.go(i)} aria-current={on ? 'step' : undefined} className="flex items-center gap-2.5" style={on ? { borderLeft: `3px solid ${m.color}` } : { borderLeft: '3px solid transparent' }}>
                      <span className="grid size-5 flex-none place-items-center rounded-full text-[11px] font-black" style={on ? { background: m.color, color: '#fff' } : seen ? { background: 'var(--panel-3)', color: m.color } : { border: '1px dashed var(--faint)', color: 'var(--faint)' }}>{seen && !on ? '✓' : i + 1}</span>
                      <span className="min-w-0 flex-1">{m.title}</span>
                    </button>
                  </li>); })}</ol>
              </nav>
            )}
            {items.length > 1 && (
              <nav className="idx" aria-label="Contenido de la sección">
                <div className="mb-2 flex items-baseline justify-between gap-2"><b className="!mb-0">En esta sección</b><span className="text-[11px] font-bold text-[var(--faint)]">{pos + 1}/{items.length}</span></div>
                <div className="mb-3 h-1 overflow-hidden rounded-full bg-[var(--panel-3)]" aria-hidden="true"><i className="block h-full rounded-full bg-[var(--muted)] transition-all duration-300" style={{ width: `${((pos + 1) / items.length) * 100}%` }} /></div>
                <ol>{items.map((it) => (
                  <li key={it.id} className={`l${it.level}${at === it.id ? ' on' : ''}`}>
                    <button onClick={() => jump(it.id)} aria-current={at === it.id ? 'location' : undefined} >{it.text}</button>
                  </li>
                ))}</ol>
              </nav>
            )}
          </div>
        )}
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
  const md = report ? moveReferencesToEnd(report.text) : '';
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
