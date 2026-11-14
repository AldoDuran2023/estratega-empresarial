import { useMemo, useState } from 'react';
import { DialogBox } from './Portal';
import { Markdown } from './Markdown';

type Factor = { id: string; dim: string; factor: string; dato: string; oa: string; mag: string; plazo: string };
type Dim = { key: string; label: string; short: string; color: string; light: string; dark: string; icon: string };

const DIMS: Dim[] = [
  { key: 'pol', label: 'Político', short: 'POLÍTICO', color: 'var(--accent)', light: 'color-mix(in srgb, var(--accent) 10%, transparent)', dark: 'var(--accent)', icon: 'M4 21h16M5 21V10l7-5 7 5v11M9 21v-6h6v6' },
  { key: 'eco', label: 'Económico', short: 'ECONÓMICO', color: 'var(--accent)', light: 'color-mix(in srgb, var(--accent) 10%, transparent)', dark: 'var(--accent)', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
  { key: 'soc', label: 'Social', short: 'SOCIAL', color: 'var(--accent)', light: 'color-mix(in srgb, var(--accent) 10%, transparent)', dark: 'var(--accent)', icon: 'M16 20v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M10 10a3 3 0 100-6 3 3 0 000 6M20 20v-2a3 3 0 00-2-2.8M16 4.2a3 3 0 010 5.6' },
  { key: 'tec', label: 'Tecnológico', short: 'TECNOLÓGICO', color: 'var(--accent)', light: 'color-mix(in srgb, var(--accent) 10%, transparent)', dark: 'var(--accent)', icon: 'M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M7 5h10v14H7zM10 9h4v6h-4z' },
  { key: 'eclg', label: 'Ecológico', short: 'ECOLÓGICO', color: 'var(--accent)', light: 'color-mix(in srgb, var(--accent) 10%, transparent)', dark: 'var(--accent)', icon: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7' },
  { key: 'leg', label: 'Legal', short: 'LEGAL', color: 'var(--accent)', light: 'color-mix(in srgb, var(--accent) 10%, transparent)', dark: 'var(--accent)', icon: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0zM8 21h8' },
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

const P = (r: number, a: number) => [300 + r * Math.cos(a), 300 + r * Math.sin(a)];
function arc(a0: number, a1: number) {
  const [x0, y0] = P(280, a0), [x1, y1] = P(280, a1), [x2, y2] = P(150, a1), [x3, y3] = P(150, a0);
  return `M${x0} ${y0}A280 280 0 0 1 ${x1} ${y1}L${x2} ${y2}A150 150 0 0 0 ${x3} ${y3}Z`;
}

function sentiment(fs: Factor[]) {
  const o = fs.filter((f) => isOpp(f.oa)).length, a = fs.length - o;
  return o && a ? { t: 'Mixto', arrow: '↔', cls: 'mix', o, a } : o ? { t: 'Oportunidad', arrow: '↗', cls: 'opp', o, a } : { t: 'Amenaza', arrow: '↘', cls: 'thr', o, a };
}

/** Texto plano de un fragmento Markdown (para resúmenes recortados). */
const plain = (s: string) => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>]/g, '').replace(/^\s*[-+]\s+/gm, '').replace(/\s+/g, ' ').trim();
const magN = (f: Factor) => MAG[norm(f.mag)] ?? 2;
const magLabel = (f: Factor) => ['', 'Impacto bajo', 'Impacto medio', 'Impacto alto'][magN(f)];

/** Tres puntos que indican la magnitud del impacto. */
const Dots = ({ n, color }: { n: number; color: string }) => (
  <span className="inline-flex gap-0.5" aria-hidden="true">{[1, 2, 3].map((k) => <i key={k} className="size-1.5 rounded-full" style={{ background: k <= n ? color : 'var(--line-strong)' }} />)}</span>
);

export function PestelView({ md }: { md: string }) {
  const data = useMemo(() => parsePestel(md), [md]);
  /* Lo más importante primero: mayor magnitud y, a igualdad, las amenazas. */
  const top = useMemo(() => (data ? [...data.factors].sort((a, b) => magN(b) - magN(a) || Number(isOpp(a.oa)) - Number(isOpp(b.oa))).slice(0, 3) : []), [data]);
  const [sel, setSel] = useState(() => top[0]?.dim ?? 'pol');
  const [hover, setHover] = useState('');
  const [open, setOpen] = useState(false);
  const [diag, setDiag] = useState(false);
  const [more, setMore] = useState('');
  if (!data) return <Markdown text={md} />;
  const { factors, rest } = data;
  const idx = Math.max(0, DIMS.findIndex((d) => d.key === sel));
  const dim = DIMS[idx];
  const fs = factors.filter((f) => f.dim === dim.key).sort((a, b) => magN(b) - magN(a));
  const sen = sentiment(fs);
  const plazos = [...new Set(fs.map((f) => f.plazo).filter(Boolean))];
  const totO = factors.filter((f) => isOpp(f.oa)).length;
  const totHigh = factors.filter((f) => magN(f) === 3).length;

  const card = 'rounded-xl border border-stone-200/90 bg-[var(--panel)]';
  const chip = (o: boolean) => `rounded-full px-2 py-0.5 text-[11px] font-bold ${o ? 'bg-[var(--ok)]/15 text-[var(--ok)]' : 'bg-[var(--danger)]/15 text-[var(--danger)]'}`;
  const senCls = { opp: 'bg-[var(--ok)]/15 text-[var(--ok)]', thr: 'bg-[var(--danger)]/15 text-[var(--danger)]', mix: 'bg-[var(--warn)]/15 text-[var(--warn)]' }[sen.cls];
  const pick = (f: Factor) => { setSel(f.dim); setMore(f.id); };

  return (
    <div className="tw-iso text-[var(--text)]" style={{ ['--pc' as string]: dim.color, ['--pl' as string]: dim.light, ['--pd' as string]: dim.dark }}>
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight text-stone-900">Análisis PESTEL</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1">{factors.length} factores</span>
          <span className="rounded-full bg-[var(--ok)]/15 px-2.5 py-1 text-[var(--ok)]">↗ {totO} oportunidades</span>
          <span className="rounded-full bg-[var(--danger)]/15 px-2.5 py-1 text-[var(--danger)]">↘ {factors.length - totO} amenazas</span>
          {totHigh > 0 && <span className="rounded-full bg-[var(--warn)]/15 px-2.5 py-1 text-[var(--warn)]">{totHigh} de impacto alto</span>}
          <button className="cursor-pointer rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]" onClick={() => setOpen(true)}>Ver matriz completa</button>
        </div>
      </header>

      {(rest || top.length > 0) && (
        <section aria-label="Lo más importante" className={`${card} mt-3 grid gap-x-5 gap-y-2 px-4 py-3 shadow-sm ${rest ? 'md:grid-cols-2' : ''}`}>
          {rest && (
            <div className="min-w-0">
              <h3 className="m-0 text-[11px] font-bold uppercase tracking-wider text-stone-500">Diagnóstico ejecutivo</h3>
              <p className="m-0 mt-1 line-clamp-3 text-[13px] leading-snug text-stone-700">{plain(rest)}</p>
              <button className="mt-1 cursor-pointer text-xs font-bold text-[var(--pd)] hover:underline" onClick={() => setDiag(true)}>Leer completo</button>
            </div>
          )}
          <div className="min-w-0">
            <h3 className="m-0 text-[11px] font-bold uppercase tracking-wider text-stone-500">Mayor impacto · toca para ver</h3>
            <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
              {top.map((f) => { const d = DIMS.find((x) => x.key === f.dim)!; return (
                <li key={f.id}>
                  <button onClick={() => pick(f)} className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left text-[13px] hover:bg-[var(--panel-2)]">
                    <i className="size-2.5 flex-none rounded-full" style={{ background: d.color }} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{f.factor}</span>
                    <span className={chip(isOpp(f.oa))}>{isOpp(f.oa) ? '↗ Oportunidad' : '↘ Amenaza'}</span>
                    <Dots n={magN(f)} color={d.color} />
                  </button>
                </li>); })}
            </ul>
          </div>
        </section>
      )}

      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] lg:hidden" role="tablist">
        {DIMS.map((d) => (
          <button key={d.key} role="tab" aria-selected={d.key === sel} onClick={() => setSel(d.key)}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-semibold ${d.key === sel ? 'border-[var(--pc)] bg-[var(--pl)] text-[var(--pd)]' : 'border-stone-200 bg-[var(--panel)] text-stone-700'}`}>
            <i className="size-2.5 rounded-full" style={{ background: d.color }} />{d.label}<span className="ml-0.5 rounded-full bg-stone-100 px-1.5 text-[11px] text-stone-500">{factors.filter((f) => f.dim === d.key).length}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div className={`${card} relative hidden overflow-hidden p-2 shadow-sm lg:block`}>
          <svg viewBox="0 0 600 600" role="img" aria-label="Rueda PESTEL" className="relative block h-auto w-full stroke-none">
            {DIMS.map((d, i) => {
              const a0 = -Math.PI / 2 + (i * Math.PI) / 3, a1 = a0 + Math.PI / 3, am = (a0 + a1) / 2;
              const [cx, cy] = P(185, am), [tx, ty] = P(240, am);
              const on = d.key === sel;
              const deg = (am * 180) / Math.PI + 90;
              const flip = deg > 90 && deg < 270;
              return (
                <g key={d.key} className={`cursor-pointer outline-none transition duration-300 ${on ? 'scale-[1.035] drop-shadow-lg' : 'opacity-[.5] saturate-[.65]'} ${hover === d.key && !on ? '!opacity-100 !saturate-100' : ''}`}
                  style={{ transformOrigin: '300px 300px' }}
                  onClick={() => setSel(d.key)} onMouseEnter={() => setHover(d.key)} onMouseLeave={() => setHover('')} tabIndex={0} role="button" aria-label={`${d.label}: ${factors.filter((f) => f.dim === d.key).length} factores`}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel(d.key)}>
                  <path d={arc(a0, a1)} fill={d.color} style={{ stroke: on ? 'var(--accent-ink)' : 'var(--panel)' }} strokeWidth={on ? 4 : 3} />
                  <g transform={`translate(${cx - 14} ${cy - 14}) scale(1.1667)`} fill="none" stroke="var(--accent-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d.icon} /></g>
                  <text x={tx} y={ty + 5} transform={`rotate(${flip ? deg + 180 : deg} ${tx} ${ty})`} textAnchor="middle" fill="var(--accent-ink)" fontWeight="800" fontSize="18" letterSpacing="1.5">{d.short}</text>
                </g>
              );
            })}
            <circle cx="300" cy="300" r="128" style={{ fill: 'var(--panel)' }} />
            <text x="300" y="312" textAnchor="middle" fontSize="38" fontWeight="700" style={{ fill: 'var(--text)', fontFamily: 'var(--display)' }}>PESTEL</text>
          </svg>
        </div>

        <section key={dim.key} aria-label={`Dimensión ${dim.label}`} className={`${card} min-w-0 p-4 shadow-sm animate-[fadeInSlide_.3s_ease_both]`}>
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid size-10 flex-none place-items-center rounded-xl bg-[var(--pc)]"><Ico d={dim.icon} size={22} c="var(--accent-ink)" /></span>
            <h3 className="m-0 min-w-0 flex-1 font-[family-name:var(--display)] text-lg font-bold text-stone-900">{dim.label} <span className="text-sm font-semibold text-stone-500">· {fs.length} {fs.length === 1 ? 'factor' : 'factores'}</span></h3>
            <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${senCls}`}>{sen.arrow} {sen.t}</span>
            {plazos.length > 0 && <span className="rounded-lg bg-[var(--panel-3)] px-2.5 py-1 text-xs font-semibold text-stone-700">Plazo: {plazos.join(' · ')}</span>}
          </div>

          <div className="mt-3 grid gap-2.5">
            {fs.length ? fs.map((f, k) => {
              const expanded = more === f.id;
              return (
                <article key={f.id} className={`rounded-xl border p-3 ${k === 0 && magN(f) === 3 ? 'border-[var(--pc)] bg-[var(--pl)]' : 'border-stone-200/90 bg-stone-50/50'}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="grid h-5 min-w-5 place-items-center rounded-md bg-stone-200 px-1 font-mono text-[11px] font-bold">{f.id}</code>
                    <b className="min-w-32 flex-1 text-[14.5px] leading-snug text-stone-900">{f.factor}</b>
                    <span className={chip(isOpp(f.oa))}>{isOpp(f.oa) ? '↗' : '↘'} {f.oa}</span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600"><Dots n={magN(f)} color={dim.color} />{magLabel(f)}</span>
                  </div>
                  {expanded
                    ? <div className="mt-2 text-[13px] leading-relaxed text-stone-700"><Markdown text={f.dato} /></div>
                    : <p className="m-0 mt-1.5 line-clamp-2 text-[13px] leading-snug text-stone-700">{plain(f.dato)}</p>}
                  <button className="mt-1 cursor-pointer text-xs font-bold text-[var(--pd)] hover:underline" aria-expanded={expanded} onClick={() => setMore(expanded ? '' : f.id)}>{expanded ? 'Ver menos' : 'Ver dato y fuente'}</button>
                </article>
              );
            }) : <p className="text-[13px] text-stone-500">Sin factores en esta dimensión.</p>}
          </div>
        </section>
      </div>

      {diag && (
        <DialogBox label="Diagnóstico ejecutivo" width="44rem" onClose={() => setDiag(false)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[var(--panel)] p-5 text-[var(--text)]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between"><b>Diagnóstico ejecutivo · visión global del macroentorno</b><button className="cursor-pointer text-stone-600" onClick={() => setDiag(false)} aria-label="Cerrar">✕</button></div>
            <div className="text-sm leading-relaxed text-stone-700"><Markdown text={rest} /></div>
          </div>
        </DialogBox>
      )}
      {open && (
        <DialogBox label="Matriz PESTEL completa" width="64rem" onClose={() => setOpen(false)}>
          <div className="flex max-h-[85vh] w-full max-w-5xl flex-col rounded-2xl bg-[var(--panel)] text-[var(--text)]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4"><b>Matriz PESTEL · {factors.length} factores</b><button className="cursor-pointer text-stone-600" onClick={() => setOpen(false)} aria-label="Cerrar">✕</button></div>
            <div className="custom-scrollbar overflow-auto px-5 pb-5">
              <table className="w-full border-collapse text-xs"><thead><tr>{['ID', 'Dimensión', 'Factor', 'Dato y cita', 'O/A', 'Magnitud', 'Plazo'].map((h) => <th key={h} className="sticky top-0 bg-[var(--panel)] p-2 text-left text-[11px] uppercase text-stone-400">{h}</th>)}</tr></thead>
                <tbody>{factors.map((f) => <tr key={f.id} className="align-top">{[<code key="i" className="font-mono">{f.id}</code>, DIMS.find((d) => d.key === f.dim)?.label, f.factor, f.dato, f.oa, f.mag, f.plazo].map((c, k) => <td key={k} className="border-b border-stone-100 p-2">{c}</td>)}</tr>)}</tbody></table>
            </div>
          </div>
        </DialogBox>
      )}
    </div>
  );
}
