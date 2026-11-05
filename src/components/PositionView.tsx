import { useMemo, useState } from 'react';
import { download } from '../lib/utils';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';

type K = 'FO' | 'FA' | 'DO' | 'DA';
const Q: Record<K, { mm: string; kind: string; posture: string; color: string; tint: string; x: 1 | -1; y: 1 | -1 }> = {
  FO: { mm: 'MAXI-MAXI', kind: 'Ofensiva', posture: 'Crecer aprovechando fortalezas y oportunidades', color: '#059669', tint: 'rgba(16,185,129,.12)', x: 1, y: 1 },
  FA: { mm: 'MAXI-MINI', kind: 'Defensiva', posture: 'Usar fortalezas para neutralizar amenazas', color: '#0096C7', tint: 'rgba(0,180,216,.12)', x: 1, y: -1 },
  DO: { mm: 'MINI-MAXI', kind: 'Reorientación', posture: 'Corregir debilidades para aprovechar oportunidades', color: '#D97706', tint: 'rgba(245,158,11,.14)', x: -1, y: 1 },
  DA: { mm: 'MINI-MINI', kind: 'Supervivencia', posture: 'Reducir debilidades y evitar amenazas', color: '#DC2626', tint: 'rgba(239,68,68,.1)', x: -1, y: -1 },
};
const I = {
  dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14', target: 'M12 12h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', gavel: 'M14 4l6 6M9 9l6 6M3 21l7-7M11 5l4-3 7 7-3 4-8-8Z',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15.5 8.5l-2 5-5 2 2-5 5-2Z', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', arrow: 'M5 12h14m0 0-6-6m6 6-6 6',
};
const fmtId = (id: string) => `${id.slice(0, 2)}-${id.slice(2)}`;
const sgn = (n: number) => (n > 0 ? `+${n}` : String(n));
const lines = (raw = '') => raw.split(/<br\s*\/?>/i).map((l) => l.replace(/[*_`]/g, '').trim()).filter(Boolean);
/** Suma de pesos (1–5) de los ítems de una celda del FODA; null si ningún ítem trae peso. */
const weight = (raw?: string) => { const ws = lines(raw).map((l) => l.match(/peso\s*(?:de importancia)?\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i)?.[1]).filter(Boolean).map((x) => parseFloat(String(x).replace(',', '.'))); return ws.length ? ws.reduce((a, b) => a + b, 0) : null; };
/** Valor final del cálculo de un eje («Eje Interno = 14 − 12 = +2»): lo que sigue al último «=» de la línea. */
const axisValue = (text: string, axis: 'interno' | 'externo'): number | null => {
  const re = new RegExp(`eje\\s+${axis}([^\\n]*?)(?=eje\\s+(?:interno|externo)|$)`, 'gi');
  for (const line of text.split('\n')) {
    for (const m of line.matchAll(re)) {
      const eq = m[1].lastIndexOf('=');
      const v = eq >= 0 ? m[1].slice(eq + 1).match(/([+\-−–]?\s*\d+(?:[.,]\d+)?)/) : null;
      if (v) return parseFloat(v[1].replace(/[−–]/g, '-').replace(/\s/g, '').replace(',', '.'));
    }
  }
  return null;
};

export function PositionView({ cells, active, swot, text, calc = '', catalog, ranking }: {
  cells: Record<string, string>; active?: string; swot?: Record<string, string>; text: string; calc?: string;
  catalog: { id: string; tipo: string; estrategia: string }[]; ranking: { id: string; rank: number; score: number }[];
}) {
  const [pulse, setPulse] = useState(true);
  const w = useMemo(() => ({ F: weight(swot?.F), D: weight(swot?.D), O: weight(swot?.O), A: weight(swot?.A) }), [swot]);
  const plain = `${calc}\n${text}`.replace(/[*_`]/g, '');
  const ix = axisValue(plain, 'interno') ?? (w.F != null && w.D != null ? w.F - w.D : null);
  const ex = axisValue(plain, 'externo') ?? (w.O != null && w.A != null ? w.O - w.A : null);
  const byAxes: K | null = ix != null && ex != null && ix !== 0 && ex !== 0 ? (ix > 0 ? (ex > 0 ? 'FO' : 'FA') : ex > 0 ? 'DO' : 'DA') : null;
  const k = ((active && active in Q ? active : byAxes) ?? 'FO') as K;
  const q = Q[k];
  const hasAxes = ix != null && ex != null;

  /* Posición del punto: coordenadas (X = eje interno, Y = eje externo) sobre un rango proporcional a su magnitud. */
  const R = Math.max(3, Math.max(Math.abs(ix ?? 0), Math.abs(ex ?? 0)) * 1.5);
  const clamp = (v: number) => Math.min(92, Math.max(8, v));
  const left = hasAxes && (ix !== 0 || ex !== 0) ? clamp(50 + ((ix as number) / R) * 42) : 50 + q.x * 25;
  const top = hasAxes && (ix !== 0 || ex !== 0) ? clamp(50 - ((ex as number) / R) * 42) : 50 - q.y * 25;

  const rankOf = (id: string) => ranking.find((r) => r.id === id);
  const inQuad = (kk: K) => catalog.filter((c) => c.id.startsWith(kk)).sort((a, b) => (rankOf(a.id)?.rank ?? 99) - (rankOf(b.id)?.rank ?? 99));
  const key = inQuad(k);
  const bar = (a: number | null, b: number | null) => { const t = (a ?? 0) + (b ?? 0); return t ? Math.round(((a ?? 0) / t) * 1000) / 10 : 50; };
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const lbl = 'block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500';

  const exportMd = () => download('cuadrante-estrategico.md', `## Cuadrante estratégico\n\nPosición: ${q.mm} (${k}) · ${q.kind}\n\n${hasAxes ? `- Eje interno (F − D): ${sgn(ix as number)}\n- Eje externo (O − A): ${sgn(ex as number)}\n\n` : ''}${text}\n`);

  const Axis = ({ title, a, b, la, lb, res, ca, cb }: { title: string; a: number | null; b: number | null; la: string; lb: string; res: number | null; ca: string; cb: string }) => (
    <div className="rounded-xl bg-[var(--panel-2)] p-4">
      <div className="mb-2 flex items-baseline justify-between gap-2"><b className="font-[family-name:var(--display)] text-sm">{title}</b>{res != null && <span className="font-[family-name:var(--display)] text-lg font-bold" style={{ color: res >= 0 ? '#059669' : '#DC2626' }}>{sgn(res)} pts</span>}</div>
      {a != null && b != null ? (<>
        <div className="mb-1.5 flex justify-between text-xs font-semibold"><span style={{ color: ca }}>{la}: {a} pts</span><span style={{ color: cb }}>{lb}: {b} pts</span></div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label={`${la} ${a} frente a ${lb} ${b}`}><span style={{ width: `${bar(a, b)}%`, background: ca }} /><span style={{ width: `${100 - bar(a, b)}%`, background: cb }} /></div>
        <div className="mt-1 flex justify-between text-[11px] font-semibold text-stone-500"><span>{bar(a, b)}%</span><span>{(100 - bar(a, b)).toFixed(1).replace(/\.0$/, '')}%</span></div>
      </>) : <p className="m-0 text-xs text-stone-500">Los pesos no vienen desglosados en el informe.</p>}
    </div>
  );

  return (
    <section id="sec-cuadrante" className="tw-iso @container my-6 scroll-mt-4 space-y-5 text-[var(--text)]" aria-label="Cuadrante estratégico">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs font-semibold text-stone-500"><span>Frameworks estratégicos</span><span>/</span><b className="text-[var(--text)]">Cuadrante estratégico</b></div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 flex-[1_1_26rem]">
            <div className="mb-2 flex flex-wrap gap-2">
              <span className="rounded-full border border-[#0096C7]/30 bg-[#00B4D8]/10 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#0096C7]">Metodología cartesiana de vectores</span>
              <span className="rounded-full px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em]" style={{ background: q.tint, color: q.color }}>Posición: {q.mm} ({q.kind})</span>
            </div>
            <h2 className="font-[family-name:var(--display)] text-2xl font-bold tracking-tight sm:text-3xl">Cuadrante estratégico</h2>
            <p className="mt-1 max-w-3xl text-sm text-stone-600">Diagnóstico cartesiano: el eje interno (fortalezas − debilidades) y el externo (oportunidades − amenazas) ubican a la empresa en un único cuadrante.</p>
          </div>
          <button onClick={exportMd} className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 px-4 py-2.5 font-[family-name:var(--display)] text-[13px] font-semibold hover:bg-[var(--panel-2)]"><Ico d={I.dl} size={16} />Exportar cuadrante</button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-4">
        {[
          { l: 'Eje interno (F − D)', v: ix != null ? sgn(ix) : '—', b: ix == null ? '' : ix > 0 ? 'Favorable' : ix < 0 ? 'Desfavorable' : 'Neutro', c: ix != null && ix < 0 ? '#DC2626' : '#059669' },
          { l: 'Eje externo (O − A)', v: ex != null ? sgn(ex) : '—', b: ex == null ? '' : ex > 0 ? 'Propicio' : ex < 0 ? 'Adverso' : 'Neutro', c: ex != null && ex < 0 ? '#DC2626' : '#059669' },
        ].map((x) => (
          <div key={x.l} className={`${card} p-4`}><span className={lbl}>{x.l}</span><div className="mt-1 flex items-center gap-2"><b className="font-[family-name:var(--display)] text-3xl">{x.v}</b>{x.b && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: `${x.c}1f`, color: x.c }}>{x.b}</span>}</div></div>
        ))}
        <div className="relative overflow-hidden rounded-2xl p-4 text-white shadow-md" style={{ background: `linear-gradient(135deg, #0F172A, ${q.color})` }}>
          <span className="block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-white/70">Cuadrante resultante</span>
          <b className="font-[family-name:var(--display)] text-xl text-white">{q.mm} / {k}</b>
          {hasAxes && <p className="m-0 mt-0.5 font-mono text-xs text-white/80">X = {sgn(ix as number)} · Y = {sgn(ex as number)}</p>}
        </div>
        <div className={`${card} flex items-start gap-3 p-4`}>
          <span className="grid size-10 flex-none place-items-center rounded-full" style={{ background: q.tint, color: q.color }}><Ico d={I.compass} size={20} /></span>
          <div><span className={lbl}>Postura estratégica</span><b className="mt-0.5 block font-[family-name:var(--display)] text-base leading-tight">{q.kind}</b><p className="m-0 mt-0.5 text-xs leading-snug text-stone-600">{q.posture}</p></div>
        </div>
      </div>

      <div className="grid gap-4 @3xl:grid-cols-12">
        <div className={`${card} p-4 sm:p-5 @3xl:col-span-7`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><Ico d={I.grid} size={18} /><h3 className="font-[family-name:var(--display)] text-base font-bold">Plano cartesiano</h3></div>
            <button onClick={() => setPulse((p) => !p)} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold hover:bg-[var(--panel-2)]"><Ico d={I.target} size={14} />{pulse ? 'Detener pulso' : 'Resaltar punto'}</button>
          </div>
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[var(--panel-2)]" style={{ backgroundImage: 'linear-gradient(to right, var(--line) 1px, transparent 1px), linear-gradient(to bottom, var(--line) 1px, transparent 1px)', backgroundSize: '16.666% 16.666%' }}>
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-2 p-6 sm:p-8">
              {(['DO', 'FO', 'DA', 'FA'] as K[]).map((kk) => { const c = Q[kk], on = kk === k; return (
                <div key={kk} className={`relative flex min-w-0 flex-col justify-start overflow-hidden rounded-xl p-2.5 transition-all sm:p-3 ${on ? 'bg-[var(--panel)] shadow-xl' : 'opacity-55'}`} style={{ border: on ? undefined : `1px dashed ${c.color}55` }}>
                  {on && <span className="absolute inset-x-0 top-0 h-1" style={{ background: c.color }} />}
                  <div className="flex flex-wrap items-center gap-1.5"><span className="grid size-6 flex-none place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: c.color }}>{kk}</span><b className="font-[family-name:var(--display)] text-[11px] leading-tight sm:text-xs" style={{ color: c.color }}>{c.mm}</b></div>
                  <span className="mt-1 text-[11px] font-semibold text-stone-600 sm:text-xs">{c.kind}</span>
                  {on && lines(cells[kk])[1] && <span className="mt-0.5 hidden text-[11px] leading-snug text-stone-500 @5xl:block">{lines(cells[kk])[1]}</span>}
                  {on && <span className="mt-1 w-fit rounded-full bg-[var(--solid-bg)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--solid-ink)]">Posición actual</span>}
                </div>); })}
            </div>
            <div className="pointer-events-none absolute inset-y-4 left-1/2 w-0.5 -translate-x-1/2 bg-stone-400/70" /><div className="pointer-events-none absolute inset-x-4 top-1/2 h-0.5 -translate-y-1/2 bg-stone-400/70" />
            <span className="absolute left-1/2 top-1 -translate-x-1/2 rounded bg-[var(--panel)] px-1.5 text-[11px] font-bold text-stone-600">+ Y · Oportunidades</span>
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded bg-[var(--panel)] px-1.5 text-[11px] font-bold text-stone-600">− Y · Amenazas</span>
            <span className="absolute left-1 top-1/2 -translate-y-1/2 rounded bg-[var(--panel)] px-1 text-[11px] font-bold text-stone-600 [writing-mode:vertical-rl] rotate-180">− X · Debilidades</span>
            <span className="absolute right-1 top-1/2 -translate-y-1/2 rounded bg-[var(--panel)] px-1 text-[11px] font-bold text-stone-600 [writing-mode:vertical-rl]">+ X · Fortalezas</span>
            <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${left}%`, top: `${top}%` }} role="img" aria-label={`Posición ${hasAxes ? `X ${sgn(ix as number)}, Y ${sgn(ex as number)}` : q.mm}`}>
              {pulse && <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ background: q.color }} />}
              <span className="relative grid size-8 place-items-center rounded-full border-2 border-white bg-[#0F172A] text-white shadow-lg"><Ico d={I.target} size={16} c="#fff" /></span>
              <span className="absolute left-1/2 top-9 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0F172A] px-2 py-0.5 font-mono text-[11px] font-bold text-white">{hasAxes ? `(${sgn(ix as number)}, ${sgn(ex as number)})` : q.mm}</span>
            </div>
          </div>
          <p className="m-0 mt-2.5 text-xs text-stone-500">X = fortalezas − debilidades · Y = oportunidades − amenazas. Origen (0, 0) en el centro; el punto se ubica en proporción a los valores de ambos ejes.</p>
        </div>

        <div className={`${card} space-y-3 p-4 sm:p-5 @3xl:col-span-5`}>
          <div className="flex items-center justify-between gap-2"><h3 className="font-[family-name:var(--display)] text-base font-bold">Auditoría de ejes</h3><span className="rounded-full bg-[var(--panel-3)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-stone-600">Suma de pesos</span></div>
          <Axis title="Eje X · Interno (F − D)" a={w.F} b={w.D} la="Fortalezas" lb="Debilidades" res={ix} ca="#4d7c0f" cb="#ea580c" />
          <Axis title="Eje Y · Externo (O − A)" a={w.O} b={w.A} la="Oportunidades" lb="Amenazas" res={ex} ca="#0369a1" cb="#dc2626" />
          {calc.trim() && (
            <details className="rounded-xl bg-[var(--panel-2)] p-4 [&_summary]:cursor-pointer [&_summary]:font-[family-name:var(--display)] [&_summary]:text-sm [&_summary]:font-bold">
              <summary>Cálculo detallado de los ejes</summary>
              <div className="md mt-2 text-sm"><Markdown text={calc} /></div>
            </details>
          )}
          <div className="rounded-xl border-l-4 bg-[var(--panel-2)] p-4" style={{ borderLeftColor: q.color }}>
            <span className={lbl}>Conclusión cuantitativa</span>
            <p className="m-0 mt-1 text-sm leading-snug">{hasAxes ? <>Con un eje interno de <b>{sgn(ix as number)}</b> y uno externo de <b>{sgn(ex as number)}</b>, la empresa se ubica en <b style={{ color: q.color }}>{q.mm} ({k})</b>: {q.kind.toLowerCase()}.</> : <>La empresa se ubica en <b style={{ color: q.color }}>{q.mm} ({k})</b>: {q.kind.toLowerCase()}.</>}</p>
          </div>
        </div>
      </div>

      <div className={`${card} p-4 sm:p-5`}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="grid size-10 flex-none place-items-center rounded-full bg-[#0F172A] text-white"><Ico d={I.gavel} size={20} c="#fff" /></span>
          <h3 className="m-0 min-w-0 flex-1 font-[family-name:var(--display)] text-lg font-bold">Dictamen estratégico</h3>
          <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold" style={{ background: q.tint, color: q.color }}><i className="size-2 animate-pulse rounded-full" style={{ background: q.color }} />Cuadrante: {q.mm} — {q.kind}</span>
        </div>
        <div className="grid gap-5 @3xl:grid-cols-12">
          <div className="min-w-0 @3xl:col-span-8"><div className="md text-[15px] leading-relaxed [&_p]:mb-3 [&_p]:max-w-none">{text.trim() ? <Markdown text={text} /> : <p className="text-sm text-stone-500">El informe no incluye texto adicional del dictamen.</p>}</div></div>
          <aside className="space-y-2.5 @3xl:col-span-4">
            <span className={lbl}>Estrategias del cuadrante {k}</span>
            {key.length ? key.map((c, i) => { const r = rankOf(c.id); return (
              <div key={c.id} className="rounded-xl bg-[var(--panel-2)] p-3" style={i === 0 ? { borderLeft: `4px solid ${q.color}` } : undefined}>
                <div className="flex flex-wrap items-center gap-2"><b className="rounded px-1.5 py-0.5 font-mono text-[11px] text-white" style={{ background: q.color }}>{fmtId(c.id)}</b>{r && <span className="text-[11px] font-bold text-stone-500">Prioridad #{r.rank} · {r.score} pts</span>}</div>
                <p className="m-0 mt-1.5 text-[13px] leading-snug">{c.estrategia}</p>
              </div>); }) : <p className="m-0 text-sm text-stone-500">Sin estrategias identificadas para este cuadrante.</p>}
            <p className="m-0 flex items-center gap-1.5 text-xs text-stone-500"><Ico d={I.arrow} size={13} />El detalle de cada estrategia está en el listado maestro y el cronograma.</p>
          </aside>
        </div>
      </div>
    </section>
  );
}
