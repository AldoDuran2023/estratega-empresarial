import { useMemo, useState } from 'react';
import { DialogBox } from './Portal';
import { Markdown } from './Markdown';

type Factor = { id: string; dim: string; factor: string; dato: string; oa: string; mag: string; plazo: string };
type Dim = { key: string; label: string; short: string; color: string; icon: string };

const TAB_PEST = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18';
const DIMS: Dim[] = [
  { key: 'pol', label: 'Político', short: 'POLÍTICO', color: 'var(--c-blue)', icon: 'M4 21h16M5 21V10l7-5 7 5v11M9 21v-6h6v6' },
  { key: 'eco', label: 'Económico', short: 'ECONÓMICO', color: 'var(--c-green)', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
  { key: 'soc', label: 'Social', short: 'SOCIAL', color: 'var(--c-amber)', icon: 'M16 20v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M10 10a3 3 0 100-6 3 3 0 000 6M20 20v-2a3 3 0 00-2-2.8M16 4.2a3 3 0 010 5.6' },
  { key: 'tec', label: 'Tecnológico', short: 'TECNOLÓGICO', color: 'var(--c-violet)', icon: 'M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M7 5h10v14H7zM10 9h4v6h-4z' },
  { key: 'eclg', label: 'Ecológico', short: 'ECOLÓGICO', color: 'var(--c-teal)', icon: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7' },
  { key: 'leg', label: 'Legal', short: 'LEGAL', color: 'var(--c-red)', icon: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0zM8 21h8' },
];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dimOf = (s: string) => { const n = norm(s); return n.startsWith('pol') ? 'pol' : n.startsWith('econ') ? 'eco' : n.startsWith('soc') ? 'soc' : n.startsWith('tec') ? 'tec' : n.startsWith('ecol') ? 'eclg' : n.startsWith('leg') ? 'leg' : ''; };
const clean = (s: string) => s.replace(/<br\s*\/?>/gi, '\n').replace(/\*\*/g, '').trim();
const MAG: Record<string, number> = { alta: 3, media: 2, baja: 1 };
const isOpp = (s: string) => norm(s).startsWith('oport');

/** Extrae la tabla de factores del Markdown del analista; lo que no es tabla queda como lectura global. */
export function parsePestel(md: string): { factors: Factor[]; rest: string } | null {
  const factors: Factor[] = [];
  const rest: string[] = [];
  for (const line of md.split('\n')) {
    const t = line.trim();
    if (!t.startsWith('|')) { rest.push(line); continue; }
    const c = t.replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
    if (c.length < 6 || /^[-:\s]+$/.test(c[0]) || !dimOf(c[1])) continue;
    factors.push({ id: clean(c[0]), dim: dimOf(c[1]), factor: clean(c[2]), dato: clean(c[3]), oa: clean(c[4]), mag: clean(c[5]), plazo: clean(c[6] ?? '') });
  }
  return factors.length ? { factors, rest: rest.join('\n').split('\n').filter((l) => !/^\s*#{1,3}\s/.test(l) && !/^\s*[*_][^*_\n]+[*_]\s*$/.test(l) && !/^\s*-{3,}\s*$/.test(l)).join('\n').trim() } : null;
}

export const Ico = ({ d, size = 24, c = 'currentColor' }: { d: string; size?: number; c?: string }) => (
  <svg viewBox="0 0 24 24" style={{ width: size, height: size, color: c }} aria-hidden="true"><path d={d} /></svg>
);

function sentiment(fs: Factor[]) {
  const o = fs.filter((f) => isOpp(f.oa)).length, a = fs.length - o;
  return o && a ? { t: 'Mixto', arrow: '↔', cls: 'mix', o, a } : o ? { t: 'Oportunidad', arrow: '↗', cls: 'opp', o, a } : { t: 'Amenaza', arrow: '↘', cls: 'thr', o, a };
}

const plain = (s: string) => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>]/g, '').replace(/^\s*[-+]\s+/gm, '').replace(/\s+/g, ' ').trim();
const magN = (f: Factor) => MAG[norm(f.mag)] ?? 2;
const magLabel = (f: Factor) => ['', 'Bajo', 'Medio', 'Alto'][magN(f)];
const OPP = 'var(--c-green)', THR = 'var(--c-red)', MIX = 'var(--c-amber)';
const dimOfKey = (k: string) => DIMS.find((d) => d.key === k)!;

/** Tres segmentos que indican la magnitud del impacto. */
const Dots = ({ n, color }: { n: number; color: string }) => (
  <span className="pt-dots" aria-hidden="true">{[1, 2, 3].map((k) => <i key={k} style={{ background: k <= n ? color : 'color-mix(in srgb, var(--muted) 28%, transparent)' }} />)}</span>
);
const OaPill = ({ opp }: { opp: boolean }) => <span className={`pt-oa ${opp ? 'opp' : 'thr'}`}>{opp ? '↗ Oportunidad' : '↘ Amenaza'}</span>;

/** Radar: un eje por dimensión; el radio es el peso del entorno (suma de magnitudes de sus factores). */
function Radar({ weights, counts, active, onPick }: { weights: number[]; counts: number[]; active: string; onPick: (k: string) => void }) {
  const size = 300, c = size / 2, R = 96, n = DIMS.length;
  const max = Math.max(1, ...weights);
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, f: number) => [c + Math.cos(ang(i)) * R * f, c + Math.sin(ang(i)) * R * f] as const;
  const poly = (f: (i: number) => number) => DIMS.map((_, i) => pt(i, f(i)).join(',')).join(' ');
  const grid = 'color-mix(in srgb, var(--text) 24%, transparent)';
  return (
    <svg viewBox={`-34 6 ${size + 68} ${size - 12}`} role="img" aria-label="Peso de cada dimensión del macroentorno" className="pt-radar">
      <defs>
        <radialGradient id="pt-fill" cx="50%" cy="50%" r="60%"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".42" /><stop offset="100%" stopColor="var(--accent)" stopOpacity=".12" /></radialGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={poly(() => f)} fill={f === 1 ? 'color-mix(in srgb, var(--text) 4%, transparent)' : 'none'} stroke={grid} strokeWidth={1} strokeDasharray={f === 1 ? undefined : '2 4'} />)}
      {DIMS.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke={grid} />; })}
      <polygon points={poly((i) => Math.max(0.06, weights[i] / max))} fill="url(#pt-fill)" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
      {DIMS.map((d, i) => {
        const [x, y] = pt(i, Math.max(0.06, weights[i] / max));
        const [lx, ly] = pt(i, 1.2);
        const anchor = Math.abs(lx - c) < 6 ? 'middle' : lx > c ? 'start' : 'end';
        const on = active === d.key;
        return (
          <g key={d.key} className="pt-vertex" onClick={() => onPick(d.key)} tabIndex={0} role="button" aria-pressed={on} aria-label={`${d.label}: ${counts[i]} factores`} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(d.key)}>
            {on && <circle cx={x} cy={y} r={11} fill={d.color} opacity={0.2} />}
            <circle cx={x} cy={y} r={on ? 6 : 4.5} fill={counts[i] ? d.color : 'var(--panel)'} stroke="var(--panel)" strokeWidth={2} />
            <text x={lx} y={ly - 1} textAnchor={anchor} fontSize={11.5} fontWeight={on ? 750 : 600} fill={on ? d.color : 'var(--text)'}>{d.label}</text>
            <text x={lx} y={ly + 12} textAnchor={anchor} fontSize={10} fill="var(--muted)">{counts[i]} {counts[i] === 1 ? 'factor' : 'factores'}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Anexo PESTEL: radar del peso por dimensión, factores de la dimensión elegida (con «ver detalle») y lectura global; matriz y diagnóstico completos en ventanas. */
export function PestelView({ md }: { md: string }) {
  const data = useMemo(() => parsePestel(md), [md]);
  const top = useMemo(() => (data ? [...data.factors].sort((a, b) => magN(b) - magN(a) || Number(isOpp(a.oa)) - Number(isOpp(b.oa)))[0] : null), [data]);
  const [sel, setSel] = useState(() => top?.dim ?? 'pol');
  const [openId, setOpenId] = useState('');
  const [matrix, setMatrix] = useState(false);
  const [diag, setDiag] = useState(false);
  if (!data) return <div className="rs-glass rs"><Markdown text={md} /></div>;
  const { factors, rest } = data;
  const dim = dimOfKey(sel);
  const fs = factors.filter((f) => f.dim === dim.key).sort((a, b) => magN(b) - magN(a));
  const sen = sentiment(fs);
  const senInk = sen.cls === 'opp' ? OPP : sen.cls === 'thr' ? THR : MIX;
  const totO = factors.filter((f) => isOpp(f.oa)).length, totA = factors.length - totO;
  const totHigh = factors.filter((f) => magN(f) === 3).length;
  const counts = DIMS.map((d) => factors.filter((f) => f.dim === d.key).length);
  const weights = DIMS.map((d) => factors.filter((f) => f.dim === d.key).reduce((t, f) => t + magN(f), 0));
  const choose = (k: string) => { setSel(k); setOpenId(''); };

  return (
    <section className="tw-iso rs-glass rs pt" aria-label="Análisis PESTEL">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={TAB_PEST} size={20} c="currentColor" /></span>
        <div className="pt-title">
          <h2>Análisis PESTEL</h2>
          <p>{factors.length} factores del macroentorno{totHigh > 0 ? ` · ${totHigh} de impacto alto` : ''}</p>
        </div>
        <div className="pt-actions">
          {rest && <button type="button" className="rs-btn" onClick={() => setDiag(true)}>Diagnóstico</button>}
          <button type="button" className="rs-btn" onClick={() => setMatrix(true)}>Matriz completa</button>
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side" aria-label="Resumen del entorno">
          <span className="rs-lbl">Peso por dimensión</span>
          <Radar weights={weights} counts={counts} active={sel} onPick={choose} />
          <div className="pt-balance">
            <div className="pt-bar" role="img" aria-label={`${totO} oportunidades, ${totA} amenazas`}>
              {totO > 0 && <i style={{ flexGrow: totO, background: OPP }} />}
              {totA > 0 && <i style={{ flexGrow: totA, background: THR }} />}
            </div>
            <div className="pt-legend"><span><i style={{ background: OPP }} /><b>{totO}</b> oportunidades</span><span><i style={{ background: THR }} /><b>{totA}</b> amenazas</span></div>
          </div>
        </aside>

        <div className="pt-detail">
          <div className="pt-tabs" role="tablist" aria-label="Dimensiones PESTEL">
            {DIMS.map((d, i) => (
              <button key={d.key} type="button" role="tab" aria-selected={d.key === sel} className={d.key === sel ? 'on' : ''} onClick={() => choose(d.key)}>
                <i style={{ background: d.color }} />{d.label}<em>{counts[i]}</em>
              </button>
            ))}
          </div>

          <article key={dim.key} className="rs-card pt-dim" aria-label={`Dimensión ${dim.label}`}>
            <div className="pt-dim-h">
              <h3>{dim.label}</h3>
              <span className="pt-sen" style={{ color: senInk, background: `color-mix(in srgb, ${senInk} 15%, transparent)` }}>{sen.arrow} {sen.t}</span>
            </div>
            <ul className="pt-rows">
              {fs.length ? fs.map((f) => {
                const open = openId === f.id;
                return (
                  <li key={f.id} className={open ? 'open' : ''}>
                    <button type="button" className="pt-row" aria-expanded={open} onClick={() => setOpenId(open ? '' : f.id)}>
                      <code style={{ background: `color-mix(in srgb, ${dim.color} 18%, transparent)`, color: dim.color }}>{f.id}</code>
                      <span className="pt-f">{f.factor}</span>
                      <OaPill opp={isOpp(f.oa)} />
                      <span className="pt-mag" title={`Impacto ${magLabel(f).toLowerCase()}`}><Dots n={magN(f)} color={dim.color} /></span>
                      <svg className="pt-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                    </button>
                    {open && (
                      <div className="pt-more">
                        <div className="pt-more-t"><Markdown text={f.dato} /></div>
                        <div className="pt-more-m"><span>Impacto <b>{magLabel(f).toLowerCase()}</b></span>{f.plazo && <span>Plazo <b>{f.plazo}</b></span>}</div>
                      </div>
                    )}
                  </li>
                );
              }) : <li className="pt-empty">Sin factores en esta dimensión.</li>}
            </ul>
          </article>
        </div>
      </div>

      {rest && (
        <div className="rs-card pt-global">
          <span className="rs-lbl">Lectura global</span>
          <p>{plain(rest)}</p>
          <button type="button" className="em-more" onClick={() => setDiag(true)}>Ver detalle</button>
        </div>
      )}

      {diag && (
        <DialogBox label="Diagnóstico ejecutivo" width="44rem" onClose={() => setDiag(false)}>
          <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="pt-dialog-h"><b>Diagnóstico ejecutivo · visión global del macroentorno</b><button type="button" onClick={() => setDiag(false)} aria-label="Cerrar">✕</button></div>
            <div className="pt-dialog-b md"><Markdown text={rest} /></div>
          </div>
        </DialogBox>
      )}
      {matrix && (
        <DialogBox label="Matriz PESTEL completa" width="68rem" onClose={() => setMatrix(false)}>
          <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="pt-dialog-h"><b>Matriz PESTEL · {factors.length} factores</b><button type="button" onClick={() => setMatrix(false)} aria-label="Cerrar">✕</button></div>
            <div className="pt-dialog-b">
              <table className="pt-table"><thead><tr>{['ID', 'Dimensión', 'Factor', 'Dato y cita', 'O/A', 'Magnitud', 'Plazo'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{factors.map((f) => <tr key={f.id}><td><code>{f.id}</code></td><td>{dimOfKey(f.dim).label}</td><td>{f.factor}</td><td>{f.dato}</td><td>{f.oa}</td><td>{f.mag}</td><td>{f.plazo}</td></tr>)}</tbody></table>
            </div>
          </div>
        </DialogBox>
      )}
    </section>
  );
}
