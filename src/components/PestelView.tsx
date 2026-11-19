import { useMemo, useState } from 'react';
import { DialogBox } from './Portal';
import { Markdown } from './Markdown';

type Factor = { id: string; dim: string; factor: string; dato: string; oa: string; mag: string; plazo: string };
type Dim = { key: string; label: string; short: string; color: string; icon: string };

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
const magLabel = (f: Factor) => ['', 'Impacto bajo', 'Impacto medio', 'Impacto alto'][magN(f)];
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
const OPP = 'var(--c-green)', THR = 'var(--c-red)', MIX = 'var(--c-amber)';
const dimOfKey = (k: string) => DIMS.find((d) => d.key === k)!;

/** Tres segmentos que indican la magnitud del impacto. */
const Dots = ({ n, color }: { n: number; color: string }) => (
  <span className="inline-flex gap-0.5" aria-hidden="true">{[1, 2, 3].map((k) => <i key={k} className="size-1.5 rounded-full" style={{ background: k <= n ? color : 'var(--line-strong)' }} />)}</span>
);
const OaPill = ({ opp, text }: { opp: boolean; text?: string }) => (
  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint(opp ? OPP : THR, 16), color: opp ? OPP : THR }}>{opp ? '↗' : '↘'} {text ?? (opp ? 'Oportunidad' : 'Amenaza')}</span>
);

/** Radar: un eje por dimensión; el radio es el peso del entorno (suma de magnitudes de sus factores). */
function Radar({ weights, counts, active, onPick }: { weights: number[]; counts: number[]; active: string; onPick: (k: string) => void }) {
  const size = 320, c = size / 2, R = 104, n = DIMS.length;
  const max = Math.max(1, ...weights);
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, f: number) => [c + Math.cos(ang(i)) * R * f, c + Math.sin(ang(i)) * R * f] as const;
  const poly = (f: (i: number) => number) => DIMS.map((_, i) => pt(i, f(i)).join(',')).join(' ');
  return (
    <svg viewBox={`-30 0 ${size + 60} ${size}`} role="img" aria-label="Peso de cada dimensión del macroentorno" className="mx-auto block w-full max-w-[340px]" style={{ height: 'auto', stroke: 'none' }}>
      {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={poly(() => f)} fill="none" stroke="var(--line)" strokeWidth={f === 1 ? 1.5 : 1} strokeDasharray={f === 1 ? undefined : '3 3'} />)}
      {DIMS.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--line)" />; })}
      <polygon points={poly((i) => weights[i] / max)} fill="var(--accent)" fillOpacity={0.22} stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
      {DIMS.map((d, i) => {
        const [x, y] = pt(i, weights[i] / max);
        const [lx, ly] = pt(i, 1.22);
        const anchor = Math.abs(lx - c) < 6 ? 'middle' : lx > c ? 'start' : 'end';
        const on = active === d.key;
        return (
          <g key={d.key} className="cursor-pointer outline-none" onClick={() => onPick(d.key)} tabIndex={0} role="button" aria-label={`${d.label}: ${counts[i]} factores`} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(d.key)}>
            <circle cx={x} cy={y} r={on ? 7 : 5} fill={counts[i] ? d.color : 'var(--panel)'} stroke={d.color} strokeWidth={2} />
            <text x={lx} y={ly - 2} textAnchor={anchor} fontSize={11} fontWeight={on ? 700 : 600} fill={d.color}>{d.label}</text>
            <text x={lx} y={ly + 11} textAnchor={anchor} fontSize={10} fill="var(--muted)">{counts[i]} {counts[i] === 1 ? 'factor' : 'factores'}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function PestelView({ md }: { md: string }) {
  const data = useMemo(() => parsePestel(md), [md]);
  /* Lo más importante primero: mayor magnitud y, a igualdad, las amenazas. */
  const top = useMemo(() => (data ? [...data.factors].sort((a, b) => magN(b) - magN(a) || Number(isOpp(a.oa)) - Number(isOpp(b.oa))).slice(0, 3) : []), [data]);
  const [sel, setSel] = useState(() => top[0]?.dim ?? 'pol');
  const [open, setOpen] = useState(false);
  const [diag, setDiag] = useState(false);
  const [more, setMore] = useState('');
  if (!data) return <Markdown text={md} />;
  const { factors, rest } = data;
  const dim = dimOfKey(sel);
  const fs = factors.filter((f) => f.dim === dim.key).sort((a, b) => magN(b) - magN(a));
  const sen = sentiment(fs);
  const senInk = sen.cls === 'opp' ? OPP : sen.cls === 'thr' ? THR : MIX;
  const plazos = [...new Set(fs.map((f) => f.plazo).filter(Boolean))];
  const totO = factors.filter((f) => isOpp(f.oa)).length, totA = factors.length - totO;
  const totHigh = factors.filter((f) => magN(f) === 3).length;
  const counts = DIMS.map((d) => factors.filter((f) => f.dim === d.key).length);
  const weights = DIMS.map((d) => factors.filter((f) => f.dim === d.key).reduce((s, f) => s + magN(f), 0));
  const pick = (f: Factor) => { setSel(f.dim); setMore(f.id); };
  const seg = (on: boolean) => `flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 @3xl:justify-start text-[13px] font-semibold transition-colors ${on ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--text)]'}`;
  const card = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)]';

  return (
    <section className="tw-iso @container my-0 space-y-3 text-[var(--text)]" aria-label="Análisis PESTEL">
      <div className="flex justify-end">
        <button className="cursor-pointer rounded-full border border-[var(--line-strong)] px-3 py-1 text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]" onClick={() => setOpen(true)}>Ver matriz completa</button>
      </div>

      {/* Veredicto global */}
      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className={`${card} p-3.5`}>
          <span className={lbl}>Balance del entorno</span>
          <div className="mt-1 flex items-end gap-3">
            <b className="font-[family-name:var(--display)] text-5xl font-extrabold tabular-nums leading-none">{factors.length}</b>
            <span className="pb-1 text-sm font-semibold text-[var(--muted)]">factores{totHigh > 0 ? ` · ${totHigh} de impacto alto` : ''}</span>
          </div>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label={`${totO} oportunidades, ${totA} amenazas`}>
            {totO > 0 && <i className="block h-full" style={{ width: `${(totO / factors.length) * 100}%`, background: OPP }} />}
            {totA > 0 && <i className="block h-full" style={{ width: `${(totA / factors.length) * 100}%`, background: THR }} />}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
            <span className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: OPP }} /><b className="text-[var(--text)]">{totO}</b> oportunidades</span>
            <span className="flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: THR }} /><b className="text-[var(--text)]">{totA}</b> amenazas</span>
          </div>
          {rest && (
            <div className="mt-4 border-t border-[var(--line)] pt-3">
              <span className={lbl}>Diagnóstico ejecutivo</span>
              <p className="m-0 mt-1 line-clamp-3 text-[13px] leading-snug text-[var(--muted)]">{plain(rest)}</p>
              <button className="mt-1 cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-[var(--accent)] underline underline-offset-2" onClick={() => setDiag(true)}>Leer completo</button>
            </div>
          )}
        </div>
        <div className={`${card} p-3.5`}>
          <span className={lbl}>Mayor impacto · toca para ver</span>
          <ul className="m-0 mt-2 grid list-none gap-2 p-0">
            {top.map((f) => { const d = dimOfKey(f.dim); return (
              <li key={f.id}>
                <button type="button" onClick={() => pick(f)} className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-2.5 text-left transition-all hover:-translate-y-0.5">
                  <i className="size-2.5 flex-none rounded-full" style={{ background: d.color }} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold">{f.factor}</span><span className="block text-[11px] text-[var(--muted)]">{d.label}</span></span>
                  <span className="hidden sm:contents"><OaPill opp={isOpp(f.oa)} /></span>
                  <Dots n={magN(f)} color={d.color} />
                </button>
              </li>); })}
          </ul>
        </div>
      </div>

      {/* Selector de dimensión */}
      <div className="grid grid-cols-2 gap-0.5 rounded-xl bg-[var(--panel-3)] p-0.5 @md:grid-cols-3 @3xl:inline-flex @3xl:flex-wrap" role="tablist" aria-label="Dimensiones PESTEL">
        {DIMS.map((d, i) => (
          <button key={d.key} role="tab" aria-selected={d.key === sel} onClick={() => setSel(d.key)} className={seg(d.key === sel)}>
            <i className="size-2 rounded-full" style={{ background: d.color }} />{d.label}<span className="text-[11px] font-medium text-[var(--faint)]">{counts[i]}</span>
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
        <figure className={`${card} m-0 hidden p-3 @3xl:block`}>
          <Radar weights={weights} counts={counts} active={sel} onPick={setSel} />
          <figcaption className="mt-2 text-center text-xs text-[var(--muted)]">Peso = suma de magnitudes de impacto. Pulsa un vértice para ver la dimensión.</figcaption>
        </figure>

        <article key={dim.key} aria-label={`Dimensión ${dim.label}`} className={`${card} min-w-0 animate-[fadeInSlide_.3s_ease_both] p-3.5`}>
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid size-10 flex-none place-items-center rounded-xl" style={{ background: tint(dim.color, 16) }}><svg viewBox="0 0 24 24" style={{ width: 22, height: 22, color: dim.color }} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={dim.icon} /></svg></span>
            <h3 className="m-0 min-w-0 flex-1 font-[family-name:var(--display)] text-lg font-bold">{dim.label} <span className="text-sm font-medium text-[var(--muted)]">· {fs.length} {fs.length === 1 ? 'factor' : 'factores'}</span></h3>
            <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: tint(senInk, 16), color: senInk }}>{sen.arrow} {sen.t}</span>
          </div>
          {plazos.length > 0 && <p className="m-0 mt-2 text-xs text-[var(--muted)]">Plazo: <b className="font-semibold text-[var(--text)]">{plazos.join(' · ')}</b></p>}

          <div className="mt-3 grid gap-2.5">
            {fs.length ? fs.map((f) => {
              const expanded = more === f.id;
              return (
                <div key={f.id} className="rounded-xl border bg-[var(--panel)] p-3" style={{ borderColor: magN(f) === 3 ? tint(dim.color, 55) : 'var(--line)' }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold" style={{ background: tint(dim.color, 20), color: dim.color }}>{f.id}</code>
                    <span className="min-w-32 flex-1 text-[14px] font-semibold leading-snug">{f.factor}</span>
                    <OaPill opp={isOpp(f.oa)} text={f.oa} />
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]"><Dots n={magN(f)} color={dim.color} />{magLabel(f)}</span>
                  </div>
                  {expanded
                    ? <div className="mt-2 text-[13px] leading-relaxed text-[var(--muted)]"><Markdown text={f.dato} /></div>
                    : <p className="m-0 mt-1.5 line-clamp-2 text-[13px] leading-snug text-[var(--muted)]">{plain(f.dato)}</p>}
                  <button className="mt-1 cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-[var(--accent)] underline underline-offset-2" aria-expanded={expanded} onClick={() => setMore(expanded ? '' : f.id)}>{expanded ? 'Ver menos' : 'Ver dato y fuente'}</button>
                </div>
              );
            }) : <p className="m-0 text-[13px] text-[var(--muted)]">Sin factores en esta dimensión.</p>}
          </div>
        </article>
      </div>

      {diag && (
        <DialogBox label="Diagnóstico ejecutivo" width="44rem" onClose={() => setDiag(false)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[var(--panel)] p-5 text-[var(--text)]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between"><b>Diagnóstico ejecutivo · visión global del macroentorno</b><button className="cursor-pointer text-[var(--muted)]" onClick={() => setDiag(false)} aria-label="Cerrar">✕</button></div>
            <div className="text-sm leading-relaxed text-[var(--muted)]"><Markdown text={rest} /></div>
          </div>
        </DialogBox>
      )}
      {open && (
        <DialogBox label="Matriz PESTEL completa" width="64rem" onClose={() => setOpen(false)}>
          <div className="flex max-h-[85vh] w-full max-w-5xl flex-col rounded-2xl bg-[var(--panel)] text-[var(--text)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4"><b>Matriz PESTEL · {factors.length} factores</b><button className="cursor-pointer text-[var(--muted)]" onClick={() => setOpen(false)} aria-label="Cerrar">✕</button></div>
            <div className="custom-scrollbar overflow-auto px-5 pb-5">
              <table className="w-full border-collapse text-xs"><thead><tr>{['ID', 'Dimensión', 'Factor', 'Dato y cita', 'O/A', 'Magnitud', 'Plazo'].map((h) => <th key={h} className="sticky top-0 bg-[var(--panel)] p-2 text-left text-[11px] uppercase text-[var(--faint)]">{h}</th>)}</tr></thead>
                <tbody>{factors.map((f) => <tr key={f.id} className="align-top">{[<code key="i" className="font-mono">{f.id}</code>, dimOfKey(f.dim).label, f.factor, f.dato, f.oa, f.mag, f.plazo].map((c, k) => <td key={k} className="border-b border-[var(--line)] p-2">{c}</td>)}</tr>)}</tbody></table>
            </div>
          </div>
        </DialogBox>
      )}
    </section>
  );
}
