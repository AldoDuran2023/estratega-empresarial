import { useMemo, useState } from 'react';
import type { Empresa } from '../lib/types';
import { fichaRows } from '../lib/workspace';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';

const IC = {
  pin: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
  brief: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z',
};

const good = (v: string) => /^(activo|habido)$/i.test(v);
const bad = (v: string) => /^(no habido|no hallado|baja|suspendido|inactivo)/i.test(v);

type Kind = 'vision' | 'mision' | 'valores';
interface Entry { qual: string; md: string }
interface Part { key: Kind; title: string; color: string; icon: string; entries: Entry[] }
const META: Record<Kind, Omit<Part, 'key' | 'entries'>> = {
  mision: { title: 'Misión', color: 'var(--c-green)', icon: IC.flag },
  vision: { title: 'Visión', color: 'var(--c-blue)', icon: IC.eye },
  valores: { title: 'Valores', color: 'var(--c-amber)', icon: IC.heart },
};
const AI = /^\s*\**\s*propuesta generada por ia[^:\n]*:\s*\**\s*/i;
const AI_LINE = /^\s*\**\s*propuesta generada por ia[^\n]*$/i;
const HEAD_ONLY = /^\s*#{1,5}\s*\**\s*(misi[oó]n|visi[oó]n|valores)\b[^\n:]{0,60}$/i;
const HEAD = /^\s*(?:#{1,5}\s*)?(?:[-*]\s+)?\**\s*(misi[oó]n|visi[oó]n|valores)\b\s*(?:[—–-]\s*([^:*\n]{1,90}?))?\s*(?:\*\*\s*:?|:\s*\**)\s*(.*)$/i;
const LABEL = /^\s*\**[^.:\n]{3,80}\s[—–]\s[^.:*\n]{3,60}\**\s*$/;
const tagOf = (q: string) => (/propuesta|\bia\b/i.test(q) ? 'Propuesta IA' : /oficial/i.test(q) ? 'Oficial' : q.trim());

/** Divide «Misión, visión y valores» en sus tres bloques (con varias versiones si hay declaración oficial y propuesta); si no se reconoce devuelve null. */
function parseMvv(md: string): Part[] | null {
  const blocks: { key: Kind; qual: string; body: string[] }[] = [];
  let pending = '';
  const trim = (b?: { body: string[] }) => { if (!b) return; while (b.body.length && (!b.body[b.body.length - 1].trim() || /^\s*-{3,}\s*$/.test(b.body[b.body.length - 1]) || AI_LINE.test(b.body[b.body.length - 1]) || LABEL.test(b.body[b.body.length - 1]))) b.body.pop(); };
  for (const l of md.split('\n')) {
    const m = HEAD.exec(l) ?? (HEAD_ONLY.test(l) ? ([l, HEAD_ONLY.exec(l)![1], '', ''] as unknown as RegExpExecArray) : null);
    if (m) {
      const w = m[1].toLowerCase();
      const key: Kind = w.startsWith('vis') ? 'vision' : w.startsWith('mis') ? 'mision' : 'valores';
      trim(blocks[blocks.length - 1]);
      blocks.push({ key, qual: tagOf(m[2] ?? '') || pending, body: m[3] ? [m[3]] : [] });
    } else if (AI_LINE.test(l)) {
      pending = 'Propuesta IA';
      if (blocks.length) blocks[blocks.length - 1].body.push(l);
    } else if (blocks.length) blocks[blocks.length - 1].body.push(l);
  }
  trim(blocks[blocks.length - 1]);
  const out: Part[] = [];
  for (const k of ['mision', 'vision', 'valores'] as Kind[]) {
    const entries = blocks.filter((b) => b.key === k).map((b) => {
      let text = b.body.join('\n').trim(), qual = b.qual;
      if (AI.test(text)) { text = text.replace(AI, '').trim(); qual = 'Propuesta IA'; }
      return { qual, md: text };
    }).filter((e) => e.md);
    if (entries.length) out.push({ key: k, ...META[k], entries });
  }
  return out.length ? out : null;
}

/** Separa una declaración en texto, valores enumerados («1. **Nombre:** descripción») y sustento. */
function parseEntry(md: string) {
  const text: string[] = [], items: { name: string; desc: string }[] = [], sus: string[] = [];
  let inSus = false, ai = false;
  for (const l of md.split('\n')) {
    if (/propuesta generada por ia/i.test(l)) { ai = true; continue; }
    const su = /^\s*\**\s*sustento\s*:?\s*\**\s*:?\s*(.*)$/i.exec(l);
    if (su) { inSus = true; if (su[1].trim()) sus.push(su[1].trim()); continue; }
    if (inSus) { if (l.trim()) sus.push(l.trim()); continue; }
    const it = /^\s*(?:\d+[.)]|[-*])\s+\**([^:*\n]{2,50}?)\s*:\s*\**\s*(.+)$/.exec(l);
    if (it) items.push({ name: it[1].trim(), desc: it[2].replace(/\*\*/g, '').trim() }); else text.push(l);
  }
  return { text: text.join('\n').trim(), items, sus: sus.join(' '), ai };
}

const hostOf = (u: string) => { try { return new URL(/^https?:/i.test(u) ? u : `https://${u}`).hostname.replace(/^www\./, ''); } catch { return ''; } };
const hrefOf = (u?: string) => (u && hostOf(u) ? (/^https?:/i.test(u) ? u : `https://${u}`) : '');

/** Sección «Empresa»: identidad, datos de la ficha y misión, visión y valores, en una sola hoja sin vista previa del sitio. */
export function EmpresaView({ emp, md }: { emp: Empresa; md: string; extra?: string; refs?: string }) {
  const rows = Object.fromEntries(fichaRows(emp));
  const name = rows['Razón social'] || rows['Nombre comercial'] || 'Empresa';
  const body = md.replace(/^##[^\n]*\n+/, '');
  const parts = useMemo(() => parseMvv(body), [body]);
  const [sus, setSus] = useState<Set<string>>(new Set());
  const href = hrefOf(rows['Sitio web']);
  const estado = rows['Estado'], cond = rows['Condición'];
  const facts = ([['Giro', rows['Giro'], IC.brief], ['Dirección', rows['Dirección'], IC.pin], ['Datos SUNAT al', rows['Dato SUNAT del'], IC.cal]] as const).filter((x) => x[1]);
  const status = (v: string) => <span className={`em-st ${good(v) ? 'ok' : bad(v) ? 'bad' : ''}`}><i />{v}</span>;

  return (
    <div className="tw-iso rs-glass rs em">
      <header className="em-head">
        <span className="em-avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
        <div className="em-id">
          <span className="rs-lbl">Empresa analizada</span>
          <h2>{name}</h2>
          {rows['Nombre comercial'] && rows['Nombre comercial'] !== name && <p>Nombre comercial: <b>{rows['Nombre comercial']}</b></p>}
          <div className="em-tags">
            {rows['RUC'] && <span className="em-ruc">RUC {rows['RUC']}</span>}
            {estado && status(estado)}
            {cond && status(cond)}
          </div>
        </div>
        {href && <a className="rs-btn solid em-link" href={href} target="_blank" rel="noreferrer noopener"><Ico d={IC.link} size={14} c="currentColor" />{hostOf(href)}<Ico d="M14 4h6v6M20 4 10 14" size={12} c="currentColor" /></a>}
      </header>

      {facts.length > 0 && (
        <dl className="em-facts">
          {facts.map(([l, v, ic]) => (
            <div key={l} className="rs-card em-fact">
              <span className="rs-ico sm"><Ico d={ic} size={16} c="currentColor" /></span>
              <div><dt className="rs-lbl">{l}</dt><dd>{v}</dd></div>
            </div>
          ))}
        </dl>
      )}

      {body.trim() && (parts ? (
        <section className="em-mvv" aria-label="Misión, visión y valores">
          {parts.map((p) => {
            const es = p.entries.map((e) => { const x = parseEntry(e.md); return { ...e, ...x, qual: x.ai ? 'Propuesta IA' : e.qual }; });
            const wide = p.key === 'valores';
            const shown = sus.has(p.key);
            const hasSus = es.some((e) => e.sus);
            return (
              <article key={p.key} className={`rs-card em-card${wide ? ' wide' : ''}`} style={{ ['--q' as string]: p.color }}>
                <div className="rs-card-h">
                  <span className="rs-ico sm" style={{ background: `color-mix(in srgb, ${p.color} 18%, transparent)`, color: p.color }}><Ico d={p.icon} size={16} c="currentColor" /></span>
                  <h3>{p.title}</h3>
                  {es[0]?.qual && <span className={`em-qual${es[0].qual === 'Propuesta IA' ? ' ai' : ''}`}>{es[0].qual}</span>}
                </div>
                {es.map((e, i) => (
                  <div key={i} className="em-entry">
                    {i > 0 && e.qual && <span className={`em-qual${e.qual === 'Propuesta IA' ? ' ai' : ''}`}>{e.qual}</span>}
                    {e.text && <div className="em-text em-state"><Markdown text={e.text} /></div>}
                    {e.items.length > 0 && (
                      <ol className="em-vals">
                        {e.items.map((v, k) => (
                          <li key={k}><span className="em-vn">{k + 1}</span><div><b>{v.name}</b><p>{v.desc}</p></div></li>
                        ))}
                      </ol>
                    )}
                    {shown && e.sus && <p className="em-sus"><b>Sustento · </b>{e.sus}</p>}
                  </div>
                ))}
                {hasSus && <button type="button" className="rs-btn em-more-btn" onClick={() => setSus((x) => { const n = new Set(x); if (n.has(p.key)) n.delete(p.key); else n.add(p.key); return n; })} aria-expanded={shown}>{shown ? 'Ocultar sustento' : 'Ver sustento'}</button>}
              </article>
            );
          })}
        </section>
      ) : (
        <div className="rs-card em-card em-text"><Markdown text={body} /></div>
      ))}
    </div>
  );
}
