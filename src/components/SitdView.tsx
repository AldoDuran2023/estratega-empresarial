import { useMemo, useState, type ReactNode } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { Markdown } from './Markdown';
import { ReportBody } from './ReportBody';

/** Pestaña «Diagnóstico de S/TD» (guía PESI, cap. II): situación actual, problemas, objetivos, estrategias y alineamiento con la PNTD. */

const ICO = 'M4 5h16v11H4zM8 20h8M12 16v4M8 9l2 2 4-4';
const clean = (s = '') => s.replace(/<br\s*\/?>/gi, ' ').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim();
const noData = (s = '') => /^dato no disponible|^sin dato|^no disponible$/i.test(clean(s));
const VITAL = /\b(?:F[OA]|D[OA])\s?\d{1,2}\b/;
const vitalOf = (s = '') => (VITAL.exec(s)?.[0] ?? '').replace(/\s/g, '').toUpperCase();
const vstyle = (v?: string) => (v ? { ['--q' as string]: catVar(codeCat(v)) } : undefined);

type Table = { head: string[]; rows: string[][] };
function parseTable(block: string): Table | null {
  const lines = block.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('|'));
  if (lines.length < 3) return null;
  const cells = (l: string) => l.replace(/^\||\|$/g, '').split('|').map(clean);
  const head = cells(lines[0]);
  const rows = lines.slice(2).map(cells).filter((r) => r.some(Boolean));
  return rows.length ? { head, rows } : null;
}

const STAGES = [
  { id: 'sit', label: 'Situación', re: /^(?:2\.)?1\b|diagn[oó]stico de los/i },
  { id: 'prob', label: 'Problemas', re: /^(?:2\.)?2\b|problemas/i },
  { id: 'obj', label: 'Objetivos', re: /^(?:2\.)?3\b|objetivos estrat/i },
  { id: 'est', label: 'Estrategias', re: /^(?:2\.)?4\b|formulaci/i },
  { id: 'ali', label: 'Alineamiento', re: /^(?:2\.)?5\b|alineamiento/i },
] as const;
type StageId = (typeof STAGES)[number]['id'];

function parse(md: string) {
  const parts = md.split(/^###\s+/m).slice(1);
  const out: Partial<Record<StageId, Table>> = {};
  let refs = '';
  for (const p of parts) {
    const nl = p.indexOf('\n'), title = clean(p.slice(0, nl < 0 ? p.length : nl)), body = nl < 0 ? '' : p.slice(nl + 1);
    if (/^referencias/i.test(title)) { refs = body.trim(); continue; }
    const st = STAGES.find((s) => s.re.test(title) && !out[s.id]);
    const t = st && parseTable(body);
    if (st && t) out[st.id] = t;
  }
  return { tables: out, refs };
}

function Dlg({ title, width = '48rem', onClose, children }: { title: string; width?: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogBox label={title} width={width} onClose={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialog-h"><b>{title}</b><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>
        <div className="pt-dialog-b">{children}</div>
      </div>
    </DialogBox>
  );
}

const PRIO: Record<string, string> = { alta: 'var(--c-red)', media: 'var(--c-amber)', baja: 'var(--muted)' };
const NIVEL: Record<string, string> = { alto: 'var(--c-green)', medio: 'var(--c-amber)', bajo: 'var(--c-red)' };
const pillInk = (map: Record<string, string>, v: string) => map[clean(v).toLowerCase().split(/\s/)[0]] ?? 'var(--faint)';
const shortHead = (h: string) => h.replace(/\s*\(.*$/, '').trim();

/** Una fila lista para pintar: código, título, subtítulo y una etiqueta (pill) a la derecha. */
type Row = { code?: string; ok?: boolean; title: string; sub: string; pill?: string; ink?: string; vital?: string; r: string[] };

function rowsOf(id: StageId, t: Table): Row[] {
  return t.rows.map((r) => {
    switch (id) {
      case 'sit': { const none = noData(r[1]); return { ok: !none, title: r[0], sub: none ? 'Sin evidencia verificable en el dossier' : r[1], pill: noData(r[2]) ? 'Sin dato' : r[2], ink: noData(r[2]) ? 'var(--faint)' : pillInk(NIVEL, r[2]), r }; }
      case 'prob': return { code: r[0], title: r[1], sub: r[3], pill: r[4], ink: pillInk(PRIO, r[4]), r };
      case 'obj': return { code: r[0], title: r[1], sub: r[3] || r[2], vital: vitalOf(r[2]), r };
      case 'est': return { code: r[0], title: r[1], sub: r[4], vital: vitalOf(r[3]), pill: r[2], ink: 'var(--muted)', r };
      default: return { code: r[0], title: r[1], sub: r[2], pill: r[3], ink: pillInk(NIVEL, r[3]), r };
    }
  });
}

export function SitdView({ md }: { md: string }) {
  const { tables, refs } = useMemo(() => parse(md), [md]);
  const [tab, setTab] = useState<StageId>('sit');
  const [sel, setSel] = useState<{ id: StageId; i: number } | null>(null);
  const [chain, setChain] = useState('');
  const [dlg, setDlg] = useState('');
  const found = STAGES.filter((s) => tables[s.id]);
  const rows = useMemo(() => Object.fromEntries(found.map((s) => [s.id, rowsOf(s.id, tables[s.id]!)])) as Record<StageId, Row[]>, [tables]); // eslint-disable-line react-hooks/exhaustive-deps
  if (found.length < 3) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;

  const sit = rows.sit ?? [], withData = sit.filter((x) => x.ok).length;
  const obj = rows.obj ?? [], est = rows.est ?? [], ali = rows.ali ?? [];
  /* Hilo de cada estrategia vital: vital → objetivo (OE-TI) → estrategia (E-TI) → alineamiento con la PNTD. */
  const chains = obj.map((o) => {
    const e = est.find((x) => x.r[2] === o.code) ?? est.find((x) => o.vital && x.vital === o.vital);
    const a = e && ali.find((x) => x.code === e.code);
    return { vital: o.vital, o, e, a };
  });
  const cur = STAGES.some((s) => s.id === tab && tables[s.id]) ? tab : found[0].id;
  const list = rows[cur];
  const open = sel && tables[sel.id] ? { t: tables[sel.id]!, r: rows[sel.id][sel.i] } : null;
  const ch = chains.find((c) => (c.vital || c.o.code) === chain);
  const nProb = rows.prob?.length ?? 0, hi = (rows.prob ?? []).filter((x) => /^alta/i.test(x.pill ?? '')).length;
  const sub = [sit.length && `${withData} de ${sit.length} dominios con evidencia`, nProb && `${nProb} problemas`, obj.length && `${obj.length} objetivos`, est.length && `${est.length} estrategias`].filter(Boolean).join(' · ');

  return (
    <section className="tw-iso rs-glass rs pt sd" aria-label="Diagnóstico de sistemas y tecnologías digitales">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Diagnóstico de S/TD</h2><p>{sub}</p></div>
        <div className="pt-actions">
          {refs && <button type="button" className="rs-btn" onClick={() => setDlg('refs')}>Referencias</button>}
          <button type="button" className="rs-btn" onClick={() => setDlg('full')}>Informe completo</button>
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side sd-side" aria-label="Resumen del diagnóstico">
          {sit.length > 0 && (
            <div className="sd-cov" style={{ ['--q' as string]: withData === 0 ? 'var(--c-red)' : withData < sit.length / 2 ? 'var(--c-amber)' : 'var(--c-green)' }}>
              <span className="rs-lbl">Situación documentada</span>
              <b>{withData}<small>/{sit.length}</small></b>
              <i className="sd-bar"><s style={{ width: `${(withData / sit.length) * 100}%` }} /></i>
              <small>{withData === 0 ? 'Ningún dominio tiene evidencia verificable' : 'dominios con evidencia verificable'}{hi > 0 ? ` · ${hi} problemas de prioridad alta` : ''}</small>
            </div>
          )}
          {chains.length > 0 && (
            <>
              <span className="rs-lbl sd-hl">Hilo por estrategia vital</span>
              <ul className="sd-chains">
                {chains.map((c) => (
                  <li key={c.o.code}>
                    <button type="button" onClick={() => setChain(c.vital || c.o.code || '')} style={vstyle(c.vital)}>
                      <code>{c.vital || c.o.code}</code>
                      <span>{c.e?.title ?? c.o.title}</span>
                      <em>{[c.o.code, c.e?.code].filter(Boolean).join(' → ')}</em>
                    </button>
                  </li>))}
              </ul>
            </>
          )}
        </aside>

        <div className="pt-detail">
          <div className="pt-tabs" role="tablist" aria-label="Etapas del diagnóstico">
            {found.map((s) => <button key={s.id} type="button" role="tab" aria-selected={cur === s.id} className={cur === s.id ? 'on' : ''} onClick={() => setTab(s.id)}>{s.label} <em>{rows[s.id].length}</em></button>)}
          </div>
          <ul className="rs-card sd-rows" key={cur}>
            {list.map((x, i) => (
              <li key={i}>
                <button type="button" onClick={() => setSel({ id: cur, i })} style={vstyle(x.vital)}>
                  {x.code ? <code>{x.code}</code> : <i className={`sd-dot${x.ok ? ' ok' : ''}`} aria-hidden="true" />}
                  <span className="sd-txt"><b title={x.title}>{x.title}</b><small>{x.sub}</small></span>
                  {x.vital && <code className="sd-v">{x.vital}</code>}
                  {x.pill && <em style={{ ['--q' as string]: x.ink }}>{x.pill}</em>}
                </button>
              </li>))}
          </ul>
        </div>
      </div>

      {open && sel && (
        <Dlg title={open.r.code ? `${open.r.code} · ${{ sit: 'Situación actual', prob: 'Problema', obj: 'Objetivo de S/TD', est: 'Estrategia de S/TD', ali: 'Alineamiento' }[sel.id]}` : open.r.title} onClose={() => setSel(null)}>
          <dl className="sd-fields">
            {open.t.head.map((h, k) => open.r.r[k] && !(k === 0 && open.r.code) ? (
              <div key={k}><dt className="rs-lbl">{shortHead(h)}</dt><dd>{open.r.r[k]}</dd></div>) : null)}
          </dl>
        </Dlg>
      )}
      {ch && (
        <Dlg title={`Hilo de ${ch.vital || ch.o.code}`} width="44rem" onClose={() => setChain('')}>
          <ol className="sd-flow">
            <li style={vstyle(ch.vital)}><span className="rs-lbl">Estrategia vital / objetivo empresarial</span><p>{ch.o.r[2]}</p></li>
            <li><span className="rs-lbl">Objetivo de S/TD · {ch.o.code}</span><p>{ch.o.title}</p>{ch.o.r[3] && <small>Meta: {ch.o.r[3]}</small>}</li>
            {ch.e && <li><span className="rs-lbl">Estrategia de S/TD · {ch.e.code}</span><p>{ch.e.title}</p>{ch.e.sub && <small>Iniciativa: {ch.e.sub}</small>}</li>}
            {ch.a && <li><span className="rs-lbl">Alineamiento con la PNTD 2030</span><p>{ch.a.sub}</p><small>Nivel: <b style={{ color: ch.a.ink }}>{ch.a.pill}</b></small></li>}
          </ol>
        </Dlg>
      )}
      {dlg === 'refs' && <Dlg title="Referencias" onClose={() => setDlg('')}><div className="md"><Markdown text={refs} /></div></Dlg>}
      {dlg === 'full' && <Dlg title="Diagnóstico de S/TD · informe completo" width="72rem" onClose={() => setDlg('')}><div className="md"><ReportBody md={md} /></div></Dlg>}
    </section>
  );
}
