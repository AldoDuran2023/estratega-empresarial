import { useEffect, useMemo, useRef, useState } from 'react';
import { regenerate } from '../lib/flow';
import { exportPdf } from '../lib/pdf';
import { moveReferencesToEnd } from '../lib/references';
import { foreignRuc, missingParts, splitNotice, toolsLabel } from '../lib/report';
import { activeChat, setState, toast, useStore } from '../lib/store';
import type { AgentMsg, Empresa, Work } from '../lib/types';
import { download, slug } from '../lib/utils';
import { buildItems, empresaInfo, fichaRows, lastReport, workspaceTabs } from '../lib/workspace';
import { Icon } from './Icon';
import { ReportBody } from './ReportBody';
import { outline } from '../lib/quadrants';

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
function WorkView({ work, emp }: { work: Work; emp: Empresa }) {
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
  return (
    <div className="work">
      <div className="work-hero">
        <div className="radar" aria-hidden="true"><i /><i /><i /><span><Icon name={research ? 'search' : 'chart'} /></span></div>
        <div className="dot-slot" aria-hidden="true" />
        <div>
          <p className="eyebrow">{research ? 'Investigación' : 'Análisis estratégico'}</p>
          <h3>{research ? 'Investigando' : 'Analizando'} {emp.razon_social || emp.nombre || 'la empresa'}</h3>
          <p className="cur">{work.label || `${work.stages[idx].l}…`}</p>
          <small>{Math.floor(s)} s transcurridos</small>
        </div>
      </div>
      <div className="overall" aria-hidden="true"><i style={{ width: `${Math.min(96, (s / total) * 100)}%` }} /></div>
      <div className="work-grid">
        <div className="wk-box">
          <h4>Etapas</h4>
          <ol className="wk-steps">
            {work.stages.map((st, i) => (
              <li key={i} className={i < idx ? 'done' : i === idx ? 'now' : ''}>
                <span className="mk"><Icon name="check" /></span><span>{st.l}</span>
                <span className="bar"><i style={{ width: `${i < idx ? 100 : i === idx ? Math.min(95, frac * 100) : 0}%` }} /></span>
              </li>
            ))}
          </ol>
        </div>
        <div className="wk-box">
          <h4>Actividad del agente<em>{visible.length ? `${done} de ${items.length} etapas listas` : ''}</em></h4>
          <ul className="wk-feed">
            {[...visible].reverse().map(({ it, j }) => {
              const fin = s >= it.until;
              return (
                <li key={j} className={`wk-src ${fin ? 'done' : 'reading'}`}>
                  <span className="ic"><Icon name={it.d ? 'globe' : 'chart'} /></span>
                  <span className="tx"><b>{it.d || it.t}</b>{it.d && <small>{it.t}</small>}</span>
                  <span className="st">{fin ? (it.d ? 'Analizada' : 'Listo') : (it.d ? 'Leyendo…' : 'En curso…')}</span>
                </li>
              );
            })}
          </ul>
          <p className="work-note">{research ? 'Vista estimada de las etapas: el flujo no informa qué fuentes consulta. Las fuentes realmente usadas quedan en la pestaña «Fuentes» del informe.' : 'Vista estimada de las etapas: el tiempo real puede variar.'}</p>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- informe en pestañas */
function ReportPane({ chatId, msg, emp, animate }: { chatId: string; msg: AgentMsg; emp: Empresa; animate: boolean }) {
  const { notice, body: text } = useMemo(() => splitNotice(moveReferencesToEnd(msg.text)), [msg.text]);
  const tabs = useMemo(() => workspaceTabs(text, emp, msg.meta?.estructura), [text, emp, msg.meta?.estructura]);
  const [active, setActive] = useState('');
  const [ready, setReady] = useState(animate ? 1 : tabs.length);
  const count = useRef(1);
  const bar = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const run = msg.meta?.run;
  const other = foreignRuc(text, run);
  const missing = missingParts(text, run);
  const title = emp.razon_social || emp.nombre || run?.nombre || '';

  /* Los entregables (Plan estratégico e Informe de gestión) se exportan por separado desde su propia pestaña. */
  const docOf = (t: { id: string; label: string; md: string }) => (t.id === 'plan' || t.id === 'gestion' ? t : undefined);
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
  const items = useMemo(() => outline(cur.md), [cur.md]);
  const [spy, setSpy] = useState('');
  useEffect(() => { panel.current?.scrollTo({ top: 0 }); setSpy(''); }, [active]);
  const jump = (id: string) => { setSpy(id); panel.current?.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  /* Resalta en el índice la fase que se está leyendo. */
  const onScroll = () => {
    const p = panel.current; if (!p || !items.length) return;
    const top = p.getBoundingClientRect().top + 90;
    let cur = '';
    for (const it of items) { const el = p.querySelector(`#${CSS.escape(it.id)}`); if (el && el.getBoundingClientRect().top <= top) cur = it.id; }
    setSpy(cur);
  };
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
      <div className="ws-tabs" role="tablist" aria-label="Secciones del informe" ref={bar}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
          else if (e.key === 'Home') { e.preventDefault(); go(0); }
          else if (e.key === 'End') { e.preventDefault(); go(tabs.length - 1); }
        }}>
        {tabs.map((t, i) => (
          <button key={t.id} role="tab" data-tab={t.id} aria-selected={i === idx} tabIndex={i === idx ? 0 : -1}
            className={`ws-tab${i === idx ? ' on' : ''}${i > 0 && t.group !== tabs[i - 1].group ? ' sep' : ''}${i >= ready ? ' wait' : ''}${animate && i > 0 && i === ready - 1 ? ' pop' : ''}`}
            title={t.label} onClick={() => setActive(t.id)}><span className="tdot" />{t.label}</button>
        ))}
      </div>
      <div className="ws-panel" role="tabpanel" ref={panel} onScroll={onScroll}>
        {idx >= ready ? (
          <div className="skel"><p><Icon name="search" />Preparando «{cur.label}»…</p><i /><i /><i /><i className="blk" /><i /><i /></div>
        ) : (
          <div className={`sec-wrap${items.length > 1 ? ' has-idx' : ''}`} key={cur.id}>
            <div className="sec">
              {docOf(cur) && (
                <div className="doc-bar" role="group" aria-label={`Exportar ${docOf(cur)!.label}`}>
                  <span>Exportar {docOf(cur)!.label}</span>
                  <button className="btn solid xs" onClick={() => exportDoc(docOf(cur)!, 'pdf')}><Icon name="file-text" />PDF</button>
                  <button className="btn ghost xs" onClick={() => exportDoc(docOf(cur)!, 'md')}><Icon name="download" />Markdown</button>
                  <button className="btn ghost xs" onClick={() => exportDoc(docOf(cur)!, 'copy')}><Icon name="copy" />Copiar</button>
                </div>
              )}
              {cur.ficha && <Ficha e={emp} />}
              {cur.md && <div className="md"><ReportBody md={cur.md} /></div>}
            </div>
            {items.length > 1 && (
              <nav className="idx" aria-label="Índice de fases">
                <b>En esta sección</b>
                <ol>{items.map((it) => (
                  <li key={it.id} className={`l${it.level}${spy === it.id ? ' on' : ''}`}><button onClick={() => jump(it.id)}>{it.text}</button></li>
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
  const pdf = () => {
    const other = foreignRuc(md, run);
    if (other) return toast(`Este informe nombra otro RUC (${other}). No se exporta para no mezclar empresas; vuelve a generarlo.`, true, 7000);
    exportPdf({ empresa: run?.nombre || title, ruc: run?.ruc, herramientas: toolsLabel(run), markdown: md });
  };
  return (
    <section className="workspace" aria-label="Panel de análisis">
      <header className="ws-head">
        <button className={`icon-btn${sideHidden ? '' : ' only-mobile'}`} onClick={() => setState({ sidebarOpen: true, sidebarHidden: false })} aria-label="Abrir historial" title="Mostrar historial"><Icon name="menu" /></button>
        <div className="ws-title"><h2>{title}</h2><span>{sub}</span></div>
        <div className="ws-actions">
          {report && !working && (
            <>
              <button className="btn solid xs" onClick={pdf} title="Descargar PDF" aria-label="Descargar PDF"><Icon name="file-text" /><span className="lbl">PDF</span></button>
              <button className="btn ghost xs" onClick={() => download(`${slug(run?.nombre || title)}.md`, md)} title="Descargar Markdown" aria-label="Descargar Markdown"><Icon name="download" /><span className="lbl">Markdown</span></button>
              <button className="btn ghost xs" onClick={copy} title="Copiar informe" aria-label="Copiar informe"><Icon name="copy" /><span className="lbl">Copiar</span></button>
              {report.meta?.estructura && <button className="btn ghost xs" onClick={() => download(`${slug(run?.nombre || title)}.json`, JSON.stringify({ empresa: { razon_social: emp.razon_social || run?.nombre, ruc: emp.ruc || run?.ruc, ...emp }, estructura: report.meta!.estructura }, null, 2))} title="Descargar JSON" aria-label="Descargar JSON"><Icon name="download" /><span className="lbl">JSON</span></button>}
              {run && <button className="btn ghost xs" onClick={() => regenerate(chat.id, report.id)} title="Regenerar informe" aria-label="Regenerar informe"><Icon name="refresh" /><span className="lbl">Regenerar</span></button>}
            </>
          )}
          <button className="btn ghost sm ws-chat-btn" onClick={() => setState({ chatPane: true, chatUnread: false })} aria-label="Mostrar el chat" title="Mostrar el chat"><Icon name="message" /><span className="lbl">Chat</span>{unread && <i className="unread" />}</button>
        </div>
      </header>
      <div className="ws-body">
        {working ? <WorkView work={working} emp={emp} />
          : report ? <ReportPane key={report.id} chatId={chat.id} msg={report} emp={emp} animate={reveal === report.id} />
          : <div className="idle"><Ficha e={emp} /><p>El análisis aún no tiene resultados. Cuando termine la investigación verás aquí el informe en pestañas.</p></div>}
      </div>
    </section>
  );
}
