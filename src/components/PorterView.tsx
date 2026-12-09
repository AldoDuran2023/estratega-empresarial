import { TAB_ICON } from './AnnexCard';
import { useMemo, useState } from 'react';
import { parsePorter, type PorterForce, type PorterKey } from '../lib/porter';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

const FC: Record<string, { a: string; b: string; short: string }> = {
  rivalidad: { a: 'var(--c-blue)', b: 'var(--c-blue)', short: 'Rivalidad' }, entrantes: { a: 'var(--c-green)', b: 'var(--c-green)', short: 'Nuevos entrantes' },
  proveedores: { a: 'var(--c-amber)', b: 'var(--c-amber)', short: 'Proveedores' }, clientes: { a: 'var(--c-violet)', b: 'var(--c-violet)', short: 'Clientes' }, sustitutos: { a: 'var(--c-red)', b: 'var(--c-red)', short: 'Sustitutos' },
};
const FALLBACK = [FC.rivalidad, FC.entrantes, FC.proveedores, FC.clientes, FC.sustitutos];
const LV: Record<string, string> = { alto: 'var(--danger)', 'medio-alto': 'var(--warn)', medio: 'var(--warn)', 'medio-bajo': 'var(--ok)', bajo: 'var(--ok)' };
const lvKey = (l: string) => { const n = l.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ''); return /medio.?alto/.test(n) ? 'medio-alto' : /medio.?bajo/.test(n) ? 'medio-bajo' : /alto/.test(n) ? 'alto' : /bajo/.test(n) ? 'bajo' : 'medio'; };
const colorOf = (f: PorterForce) => FC[f.key] ?? FALLBACK[(f.n - 1) % 5];
/** Texto con los «[Supuesto: verificar]» del analista resaltados como etiqueta, para que no pasen por dato verificado. */
function Pt({ t }: { t: string }) {
  const parts = t.split(/(\[Supuesto[^\]]*\])/i);
  return <>{parts.map((x, i) => (/^\[Supuesto/i.test(x) ? <span key={i} className="po-sup" title={x.slice(1, -1)}>Supuesto</span> : <span key={i}>{x}</span>))}</>;
}
const ATR: Record<string, string> = { Alto: 'var(--c-green)', 'Medio-alto': 'var(--c-green)', Medio: 'var(--c-amber)', 'Medio-bajo': 'var(--c-red)', Bajo: 'var(--c-red)' };
const atractivo = (avg: number) => (avg <= 25 ? 'Alto' : avg <= 40 ? 'Medio-alto' : avg <= 50 ? 'Medio' : avg <= 65 ? 'Medio-bajo' : 'Bajo');

export function PorterView({ md }: { md: string }) {
  const p = useMemo(() => parsePorter(md), [md]);
  if (!p) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;
  return <Inner p={p} />;
}

/** Radar: un eje por fuerza; el radio es la presión competitiva. */
function Radar({ forces, sel, onPick }: { forces: PorterForce[]; sel: number; onPick: (i: number) => void }) {
  const size = 300, c0 = size / 2, R = 92, n = forces.length;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, k: number) => [c0 + Math.cos(ang(i)) * R * k, c0 + Math.sin(ang(i)) * R * k] as const;
  const poly = (k: (i: number) => number) => forces.map((_, i) => pt(i, k(i)).join(',')).join(' ');
  const grid = 'color-mix(in srgb, var(--text) 24%, transparent)';
  return (
    <svg viewBox={`-44 4 ${size + 88} ${size - 8}`} role="img" aria-label="Presión de cada una de las cinco fuerzas" className="pt-radar">
      <defs><radialGradient id="po-fill" cx="50%" cy="50%" r="60%"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".42" /><stop offset="100%" stopColor="var(--accent)" stopOpacity=".12" /></radialGradient></defs>
      {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={poly(() => k)} fill={k === 1 ? 'color-mix(in srgb, var(--text) 4%, transparent)' : 'none'} stroke={grid} strokeWidth={1} strokeDasharray={k === 1 ? undefined : '2 4'} />)}
      {forces.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c0} y1={c0} x2={x} y2={y} stroke={grid} />; })}
      <polygon points={poly((i) => Math.max(0.06, forces[i].pressure / 100))} fill="url(#po-fill)" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
      {forces.map((x, i) => {
        const [px, py] = pt(i, Math.max(0.06, x.pressure / 100)), [lx, ly] = pt(i, 1.2);
        const anchor = Math.abs(lx - c0) < 6 ? 'middle' : lx > c0 ? 'start' : 'end';
        const on = i === sel, cc = colorOf(x).a;
        return (
          <g key={i} className="pt-vertex" role="button" tabIndex={0} aria-pressed={on} aria-label={`Fuerza ${x.n}: ${x.name}, ${x.level}`} onClick={() => onPick(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(i)}>
            {on && <circle cx={px} cy={py} r={11} fill={cc} opacity={0.2} />}
            <circle cx={px} cy={py} r={on ? 6 : 4.5} fill={cc} stroke="var(--panel)" strokeWidth={2} />
            <text x={lx} y={ly - 1} textAnchor={anchor} fontSize={11.5} fontWeight={on ? 750 : 600} fill={on ? cc : 'var(--text)'}>{colorOf(x).short.replace('Nuevos ', '')}</text>
            <text x={lx} y={ly + 12} textAnchor={anchor} fontSize={10} fill="var(--muted)">{x.pressure}%</text>
          </g>);
      })}
    </svg>
  );
}

/** Anexo Porter: radar de presión, fuerza elegida con su implicación y hallazgos, atractivo de la industria; matriz, competidores y supuestos en ventanas. */
function Inner({ p }: { p: NonNullable<ReturnType<typeof parsePorter>> }) {
  const { forces } = p;
  const n = forces.length;
  /* Se abre en la fuerza con más presión: lo más importante primero. */
  const [sel, setSel] = useState(() => forces.reduce((bi, x, i, a) => (x.pressure > a[bi].pressure ? i : bi), 0));
  const [more, setMore] = useState(false);
  const [matrix, setMatrix] = useState(false);
  const [diag, setDiag] = useState(false);
  const [attrOpen, setAttrOpen] = useState(false);
  const f = forces[sel], fc = colorOf(f).a, lvInk = LV[lvKey(f.level)];
  const avg = forces.reduce((t, x) => t + x.pressure, 0) / n;
  const critical = forces.filter((x) => x.pressure >= 70);
  const exposure = critical.length >= 2 ? 'Alta exposición' : critical.length === 1 ? 'Exposición media' : 'Baja exposición';
  const attr = atractivo(avg), attrInk = ATR[attr];
  const max = forces.reduce((a, b) => (b.pressure > a.pressure ? b : a)), min = forces.reduce((a, b) => (b.pressure < a.pressure ? b : a));
  const horizon = (p.attractiveness + ' ' + forces.map((x) => x.points.join(' ')).join(' ')).match(/20\d\d\s*[-–]\s*20\d\d/)?.[0];
  const attrText = p.attractiveness.replace(/^\s*(medio[- ]?alto|medio[- ]?bajo|alto|medio|bajo)\s*(\[Supuesto[^\]]*\])?\s*[.:–-]?\s*/i, '');
  const hasDiag = !!p.competitors || p.assumptions.length > 0;
  const short = (x: PorterForce) => colorOf(x).short;
  const choose = (i: number) => { setSel(i); setMore(false); };
  const go = (d: number) => choose((sel + d + n) % n);

  return (
    <section className="tw-iso rs-glass rs pt" aria-label="Cinco fuerzas de Porter" onKeyDown={(e) => { if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } }}>
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={TAB_ICON.porter} size={20} c="currentColor" /></span>
        <div className="pt-title">
          <h2>Cinco fuerzas de Porter</h2>
          <p>{p.entity ? `${p.entity} · ` : ''}{p.industry ? (p.industry.length > 90 ? p.industry.slice(0, 88).replace(/\s+\S*$/, '') + '…' : p.industry) : `${n} fuerzas analizadas`}</p>
        </div>
        <div className="pt-actions">
          {hasDiag && <button type="button" className="rs-btn" onClick={() => setDiag(true)}>Competidores y supuestos</button>}
          <button type="button" className="rs-btn" onClick={() => setMatrix(true)}>Matriz completa</button>
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side" aria-label="Presión por fuerza">
          <span className="rs-lbl">Presión por fuerza</span>
          <Radar forces={forces} sel={sel} onPick={choose} />
          <div className="po-extremes">
            <span style={{ color: 'var(--c-red)' }}><em>Mayor</em><b>{short(max)} {max.pressure}%</b></span>
            <span style={{ color: 'var(--c-green)' }}><em>Menor</em><b>{short(min)} {min.pressure}%</b></span>
          </div>
        </aside>

        <div className="pt-detail">
          <div className="pt-tabs" role="tablist" aria-label="Fuerzas">
            {forces.map((x, i) => (
              <button key={x.n} type="button" role="tab" aria-selected={i === sel} className={i === sel ? 'on' : ''} onClick={() => choose(i)}>
                <i style={{ background: colorOf(x).a }} />F{x.n} {short(x).replace('Nuevos ', '')}
              </button>
            ))}
          </div>

          <article key={sel} className="rs-card pt-dim" aria-label={`Fuerza ${f.n}: ${f.name}`}>
            <div className="pt-dim-h">
              <h3><span className="po-n" style={{ background: `color-mix(in srgb, ${fc} 18%, transparent)`, color: fc }}>F{f.n}</span>{f.name}</h3>
              <span className="pt-sen" style={{ color: lvInk, background: `color-mix(in srgb, ${lvInk} 15%, transparent)` }}>{f.level.replace(/\[Supuesto[^\]]*\]/i, '').trim()} · {f.pressure}%</span>
            </div>
            <div className="po-impl"><span className="rs-lbl">Implicación estratégica</span><p><Pt t={f.impl} /></p></div>
            <ul className="po-points">
              {(more ? f.points : f.points.slice(0, 2)).map((t, i) => <li key={i} className={more ? '' : 'clamp'}><i style={{ background: fc }} /><span><Pt t={t} /></span></li>)}
            </ul>
            {more && f.evidence.length > 0 && <div className="po-ev">{f.evidence.map((e, i) => <span key={i}>{e}</span>)}</div>}
            {(f.points.length > 2 || f.evidence.length > 0 || f.points.some((t) => t.length > 150)) && <button type="button" className="em-more" aria-expanded={more} onClick={() => setMore((v) => !v)}>{more ? 'Ver menos' : 'Ver detalle y evidencia'}</button>}
          </article>
        </div>
      </div>

      <div className="rs-card po-verdict" style={{ ['--ink' as string]: attrInk }}>
        <div className="po-verdict-k"><span className="rs-lbl">Atractivo de la industria</span><b style={{ color: attrInk }}>{attr}</b></div>
        <p className={attrOpen ? 'open' : ''}><span className="po-exp">{exposure}{horizon ? ` · ${horizon.replace(/\s+/g, '')}` : ''}.</span> <Pt t={attrText} /></p>
        {attrText.length > 150 && <button type="button" className="em-more" onClick={() => setAttrOpen((v) => !v)}>{attrOpen ? 'Ver menos' : 'Ver detalle'}</button>}
      </div>

      {matrix && (
        <DialogBox label="Matriz comparativa de las cinco fuerzas" width="72rem" onClose={() => setMatrix(false)}>
          <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="pt-dialog-h"><b>Matriz comparativa · {n} fuerzas</b><button type="button" onClick={() => setMatrix(false)} aria-label="Cerrar">✕</button></div>
            <div className="pt-dialog-b">
              <table className="pt-table"><thead><tr>{['Fuerza', 'Nivel', 'Puntos clave', 'Evidencia (APA 7)', `Implicación${p.entity ? ` ${p.entity}` : ''}`].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{forces.map((x) => <tr key={x.n}>
                  <td><b>F{x.n} · {x.name}</b></td>
                  <td><span className="pt-oa" style={{ color: LV[lvKey(x.level)], background: `color-mix(in srgb, ${LV[lvKey(x.level)]} 15%, transparent)` }}>{x.level.replace(/\[Supuesto[^\]]*\]/i, '').trim()}</span></td>
                  <td><ul className="po-tl">{x.points.map((t, i) => <li key={i}><Pt t={t} /></li>)}</ul></td>
                  <td>{x.evidence.join(' · ')}</td>
                  <td>{x.impl}</td>
                </tr>)}</tbody></table>
            </div>
          </div>
        </DialogBox>
      )}
      {diag && (
        <DialogBox label="Competidores y supuestos" width="46rem" onClose={() => setDiag(false)}>
          <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="pt-dialog-h"><b>Competidores y supuestos</b><button type="button" onClick={() => setDiag(false)} aria-label="Cerrar">✕</button></div>
            <div className="pt-dialog-b">
              {p.competitors && <><span className="rs-lbl">Competidores directos auditados</span><p className="po-dp">{p.competitors.replace(/\[Supuesto[^\]]*\].*$/i, '').trim()}</p></>}
              {p.assumptions.length > 0 && <><span className="rs-lbl">Supuestos a verificar por la dirección</span><ul className="po-tl">{p.assumptions.map((a, i) => <li key={i}>{a.replace(/^\[Supuesto[^\]]*\]\s*/i, '')}</li>)}</ul></>}
            </div>
          </div>
        </DialogBox>
      )}
    </section>
  );
}
export type { PorterKey };
