import { useMemo, useState } from 'react';
import { DialogBox } from './Portal';
import { Markdown } from './Markdown';

type Factor = { id: string; dim: string; factor: string; dato: string; oa: string; mag: string; plazo: string };
type Dim = { key: string; label: string; short: string; color: string; light: string; dark: string; icon: string };

const DIMS: Dim[] = [
  { key: 'pol', label: 'Político', short: 'POLÍTICO', color: '#4F46E5', light: 'rgba(79,70,229,.1)', dark: '#4338CA', icon: 'M4 21h16M5 21V10l7-5 7 5v11M9 21v-6h6v6' },
  { key: 'eco', label: 'Económico', short: 'ECONÓMICO', color: '#00B4D8', light: 'rgba(0,180,216,.1)', dark: '#0096C7', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
  { key: 'soc', label: 'Social', short: 'SOCIAL', color: '#F59E0B', light: 'rgba(245,158,11,.1)', dark: '#D97706', icon: 'M16 20v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M10 10a3 3 0 100-6 3 3 0 000 6M20 20v-2a3 3 0 00-2-2.8M16 4.2a3 3 0 010 5.6' },
  { key: 'tec', label: 'Tecnológico', short: 'TECNOLÓGICO', color: '#F97316', light: 'rgba(249,115,22,.1)', dark: '#EA580C', icon: 'M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M7 5h10v14H7zM10 9h4v6h-4z' },
  { key: 'eclg', label: 'Ecológico', short: 'ECOLÓGICO', color: '#10B981', light: 'rgba(16,185,129,.1)', dark: '#059669', icon: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7' },
  { key: 'leg', label: 'Legal', short: 'LEGAL', color: '#EF4444', light: 'rgba(239,68,68,.1)', dark: '#DC2626', icon: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0zM8 21h8' },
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

export function PestelView({ md }: { md: string }) {
  const data = useMemo(() => parsePestel(md), [md]);
  const [sel, setSel] = useState('pol');
  const [hover, setHover] = useState('');
  const [open, setOpen] = useState(false);
  if (!data) return <Markdown text={md} />;
  const { factors, rest } = data;
  const idx = Math.max(0, DIMS.findIndex((d) => d.key === sel));
  const dim = DIMS[idx];
  const fs = factors.filter((f) => f.dim === dim.key);
  const sen = sentiment(fs);
  const avg = fs.length ? fs.reduce((s, f) => s + (MAG[norm(f.mag)] ?? 2), 0) / fs.length : 0;
  const oppPct = fs.length ? Math.round((sen.o / fs.length) * 100) : 0;
  const plazos = [...new Set(fs.map((f) => f.plazo).filter(Boolean))];

  const card = 'rounded-2xl border border-stone-200/90 bg-[var(--panel)]';
  const lbl = 'mt-6 mb-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-stone-400';
  const chip = (o: boolean) => `rounded-full px-2.5 py-0.5 text-[11px] font-bold ${o ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`;
  const senCls = { opp: 'bg-emerald-100 text-emerald-700', thr: 'bg-rose-100 text-rose-700', mix: 'bg-amber-100 text-amber-700' }[sen.cls];

  return (
    <div className="tw-iso p-1 text-[var(--text)]" style={{ ['--pc' as string]: dim.color, ['--pl' as string]: dim.light, ['--pd' as string]: dim.dark }}>
      <header>
        <span className="inline-block rounded-full border border-[var(--pc)]/30 bg-[var(--pl)] px-3 py-1 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[var(--pd)]">Entorno externo · Macroentorno</span>
        <h2 className="mt-2 font-[family-name:var(--display)] text-3xl sm:text-4xl font-bold tracking-tight text-stone-900">Análisis PESTEL</h2>
        <p className="text-sm text-stone-600">Factores políticos, económicos, sociales, tecnológicos, ecológicos y legales que más pesan sobre la empresa.</p>
      </header>

      {rest && (
        <section aria-label="Diagnóstico ejecutivo" className={`${card} mt-5 border-l-[3px] border-l-stone-400 p-5 shadow-sm sm:p-6`}>
          <h3 className="m-0 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-wider text-stone-400 sm:text-xs">Diagnóstico ejecutivo · visión global del macroentorno</h3>
          <div className="mt-2 text-sm leading-relaxed text-stone-700"><Markdown text={rest} /></div>
        </section>
      )}

      <div role="presentation">
        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist">
          {DIMS.map((d) => (
            <button key={d.key} role="tab" aria-selected={d.key === sel} onClick={() => setSel(d.key)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-semibold cursor-pointer ${d.key === sel ? 'border-[var(--pc)] bg-[var(--pl)] text-[var(--pd)]' : 'border-stone-200 bg-[var(--panel)] text-stone-700'}`}>
              <i className="size-2.5 rounded-full" style={{ background: d.color }} />{d.label}<span className="ml-0.5 rounded-full bg-stone-100 px-1.5 text-[11px] text-stone-500">{factors.filter((f) => f.dim === d.key).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-8 lg:grid-cols-12">
        <div className={`${card} relative self-start overflow-hidden p-4 shadow-sm lg:sticky lg:top-4 lg:col-span-5`}>
          <div className="pointer-events-none absolute inset-[15%] rounded-full opacity-40 blur-3xl transition-colors duration-500" style={{ background: dim.color }} />
          <svg viewBox="0 0 600 600" role="img" aria-label="Rueda PESTEL" className="relative block h-auto w-full stroke-none">
            {DIMS.map((d, i) => {
              const a0 = -Math.PI / 2 + (i * Math.PI) / 3, a1 = a0 + Math.PI / 3, am = (a0 + a1) / 2;
              const [cx, cy] = P(185, am), [tx, ty] = P(240, am);
              const on = d.key === sel, dimmed = !on;
              const deg = (am * 180) / Math.PI + 90;
              const flip = deg > 90 && deg < 270;
              return (
                <g key={d.key} className={`cursor-pointer outline-none transition duration-300 ${on ? 'scale-[1.035] drop-shadow-lg' : dimmed ? 'opacity-[.45] saturate-[.65]' : ''} ${hover === d.key && !on ? '!opacity-100 !saturate-100 scale-[1.025] drop-shadow-md' : ''}`}
                  style={{ transformOrigin: '300px 300px' }}
                  onClick={() => setSel(d.key)} onMouseEnter={() => setHover(d.key)} onMouseLeave={() => setHover('')} tabIndex={0} role="button" aria-label={d.label}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel(d.key)}>
                  <path d={arc(a0, a1)} fill={d.color} style={{ stroke: on ? '#ffffff' : 'var(--panel)' }} strokeWidth={on ? 4 : 3} />
                  <g transform={`translate(${cx - 14} ${cy - 14}) scale(1.1667)`} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d.icon} /></g>
                  <text x={tx} y={ty + 5} transform={`rotate(${flip ? deg + 180 : deg} ${tx} ${ty})`} textAnchor="middle" fill="#ffffff" fontWeight="800" fontSize="16" letterSpacing="1.5">{d.short}</text>
                </g>
              );
            })}
            <circle cx="300" cy="300" r="128" style={{ fill: 'var(--panel)', filter: 'drop-shadow(0 6px 14px rgba(30,41,59,.18))' }} />
            <text x="300" y="302" textAnchor="middle" fontSize="34" fontWeight="700" style={{ fill: 'var(--text)', fontFamily: 'var(--display)' }}>PESTEL</text>
            <text x="300" y="330" textAnchor="middle" fontSize="13" style={{ fill: 'var(--muted)' }}>Macroentorno</text>
            <text x="300" y="352" textAnchor="middle" fontSize="11" style={{ fill: 'var(--faint)' }}>Toca un sector</text>
          </svg>
        </div>

        <section key={dim.key} className={`${card} min-w-0 border-t-[3px] border-t-[var(--pc)] p-6 sm:p-8 lg:col-span-7 shadow-[0_10px_25px_-5px_rgba(15,23,42,.08)] animate-[fadeInSlide_.4s_ease_both]`}>
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="grid size-14 place-items-center rounded-2xl bg-[var(--pc)] shadow-md"><Ico d={dim.icon} size={28} c="#fff" /></span>
            <div className="min-w-40 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--pl)] px-2 py-0.5 text-[11px] font-bold text-[var(--pd)]"><i className="size-1.5 rounded-full bg-[var(--pc)]" />{dim.label} <code className="font-mono">Dim-{String(idx + 1).padStart(2, '0')}</code></span>
              <h3 className="mt-1 font-[family-name:var(--display)] text-2xl font-bold text-stone-900">Dimensión {dim.label.toLowerCase()}</h3>
            </div>
            <div className={`rounded-xl px-3 py-1.5 text-right text-[13px] ${senCls}`}><small className="block text-[11px] uppercase tracking-wider opacity-70">Tendencia</small><b>{sen.arrow} {sen.t}</b></div>
          </div>

          <h4 className={lbl}>Factores · {fs.length}</h4>
          <div className="grid gap-3">
            {fs.length ? fs.map((f) => (
              <article key={f.id} className="rounded-2xl border border-stone-200/90 bg-stone-50/50 p-4 shadow-2xs transition-all hover:bg-[var(--panel)]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <code className="grid h-6 min-w-6 place-items-center rounded-lg bg-stone-200 px-1.5 font-mono text-[11px] font-bold">{f.id}</code>
                  <b className="min-w-36 flex-1 text-stone-900">{f.factor}</b>
                  <span className={chip(isOpp(f.oa))}>{f.oa}</span>
                </div>
                <div className="mt-2.5 rounded-xl border border-stone-100 bg-[var(--panel)] p-2.5 text-[13px] leading-relaxed text-stone-700"><Markdown text={f.dato} /></div>
                <p className="mt-2.5 text-xs text-stone-500"><span aria-hidden="true">ⓘ</span> Magnitud {f.mag || '—'}{f.plazo ? ` · Plazo ${f.plazo}` : ''}</p>
              </article>
            )) : <p className="text-[13px] text-stone-500">Sin factores en esta dimensión.</p>}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-stone-200/90 bg-stone-50/50 p-3"><small className="block text-[11px] font-bold uppercase tracking-wider text-stone-400">Magnitud de impacto</small><b className="my-1 mb-2 block text-[15px] text-stone-900">{avg ? ['', 'Baja', 'Media', 'Alta'][Math.round(avg)] : '—'}</b><div className="h-2 overflow-hidden rounded-full bg-stone-200"><span className="block h-full transition-all duration-500" style={{ width: `${(avg / 3) * 100}%`, background: dim.color }} /></div></div>
            <div className="rounded-2xl border border-stone-200/90 bg-stone-50/50 p-3"><small className="block text-[11px] font-bold uppercase tracking-wider text-stone-400">Riesgo / Oportunidad</small><b className="my-1 mb-2 block text-[15px] text-stone-900">{100 - oppPct}% · {oppPct}%</b><div className="flex h-2 overflow-hidden rounded-full bg-stone-200"><span className="h-full bg-rose-400 transition-all duration-500" style={{ width: `${100 - oppPct}%` }} /><span className="h-full bg-emerald-400 transition-all duration-500" style={{ width: `${oppPct}%` }} /></div></div>
            <div className="rounded-2xl border border-stone-200/90 bg-stone-50/50 p-3"><small className="block text-[11px] font-bold uppercase tracking-wider text-stone-400">Plazo de impacto</small><b className="mt-1 line-clamp-2 text-[13px] leading-snug text-stone-900">{plazos.length ? plazos.join(' · ') : '—'}</b></div>
          </div>
        </section>
      </div>

      <button className="mt-5 w-full cursor-pointer rounded-2xl border border-stone-200 bg-[var(--panel)] py-3 text-[13px] font-bold text-stone-700 hover:bg-[var(--pl)]" onClick={() => setOpen(true)}>Ver matriz completa de factores</button>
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
