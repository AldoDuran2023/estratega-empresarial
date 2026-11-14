import { useMemo, useState } from 'react';
import { download } from '../lib/utils';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';

type K = 'FO' | 'FA' | 'DO' | 'DA';
const Q: Record<K, { mm: string; kind: string; posture: string; color: string; tint: string; x: 1 | -1; y: 1 | -1 }> = {
  FO: { mm: 'MAXI-MAXI', kind: 'Ofensiva', posture: 'Crecer aprovechando fortalezas y oportunidades', color: 'var(--c-green)', tint: 'color-mix(in srgb, var(--c-green) 12%, transparent)', x: 1, y: 1 },
  FA: { mm: 'MAXI-MINI', kind: 'Defensiva', posture: 'Usar fortalezas para neutralizar amenazas', color: 'var(--c-blue)', tint: 'color-mix(in srgb, var(--c-blue) 12%, transparent)', x: 1, y: -1 },
  DO: { mm: 'MINI-MAXI', kind: 'Reorientación', posture: 'Corregir debilidades para aprovechar oportunidades', color: 'var(--c-amber)', tint: 'color-mix(in srgb, var(--c-amber) 14%, transparent)', x: -1, y: 1 },
  DA: { mm: 'MINI-MINI', kind: 'Supervivencia', posture: 'Reducir debilidades y evitar amenazas', color: 'var(--c-red)', tint: 'color-mix(in srgb, var(--c-red) 10%, transparent)', x: -1, y: -1 },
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
  const [full, setFull] = useState(false);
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
    <div className="rounded-xl bg-[var(--panel-2)] p-3">
      <div className="mb-1.5 flex items-baseline justify-between gap-2"><b className="font-[family-name:var(--display)] text-sm">{title}</b>{res != null && <span className="font-[family-name:var(--display)] text-lg font-bold" style={{ color: res >= 0 ? 'var(--ok)' : 'var(--danger)' }}>{sgn(res)} pts</span>}</div>
      {a != null && b != null ? (<>
        <div className="mb-1.5 flex justify-between text-xs font-semibold"><span style={{ color: ca }}>{la}: {a} pts</span><span style={{ color: cb }}>{lb}: {b} pts</span></div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label={`${la} ${a} frente a ${lb} ${b}`}><span style={{ width: `${bar(a, b)}%`, background: ca }} /><span style={{ width: `${100 - bar(a, b)}%`, background: cb }} /></div>
        <div className="mt-1 flex justify-between text-[11px] font-semibold text-stone-500"><span>{bar(a, b)}%</span><span>{(100 - bar(a, b)).toFixed(1).replace(/\.0$/, '')}%</span></div>
      </>) : <p className="m-0 text-xs text-stone-500">Los pesos no vienen desglosados en el informe.</p>}
    </div>
  );

  return (
    <section id="sec-cuadrante" className="tw-iso @container my-2 scroll-mt-4 space-y-3 text-[var(--text)]" aria-label="Cuadrante estratégico">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Cuadrante estratégico</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className="rounded-full px-3 py-1 text-[13px] font-bold" style={{ background: q.tint, color: q.color }}>{q.mm} ({k}) · {q.kind}</span>
          {ix != null && <span className="rounded-full px-2.5 py-1" style={{ background: `color-mix(in srgb, ${ix < 0 ? 'var(--danger)' : 'var(--ok)'} 12%, transparent)`, color: ix < 0 ? 'var(--danger)' : 'var(--ok)' }}>Interno {sgn(ix)} · {ix > 0 ? 'favorable' : ix < 0 ? 'desfavorable' : 'neutro'}</span>}
          {ex != null && <span className="rounded-full px-2.5 py-1" style={{ background: `color-mix(in srgb, ${ex < 0 ? 'var(--danger)' : 'var(--ok)'} 12%, transparent)`, color: ex < 0 ? 'var(--danger)' : 'var(--ok)' }}>Externo {sgn(ex)} · {ex > 0 ? 'propicio' : ex < 0 ? 'adverso' : 'neutro'}</span>}
          <button onClick={exportMd} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]"><Ico d={I.dl} size={14} />Exportar</button>
        </div>
      </header>
      <p className="m-0 flex items-start gap-2 rounded-xl bg-[var(--panel-2)] px-3.5 py-2 text-[13px] leading-snug text-stone-700"><span className="mt-px flex-none" style={{ color: q.color }}><Ico d={I.compass} size={16} /></span><span><b>Postura {q.kind.toLowerCase()}:</b> {q.posture}</span></p>

      <div className="grid gap-4 @3xl:grid-cols-12">
        <div className={`${card} p-3 @3xl:col-span-7`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><Ico d={I.grid} size={18} /><h3 className="font-[family-name:var(--display)] text-base font-bold">Plano cartesiano</h3></div>
            <button onClick={() => setPulse((p) => !p)} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold hover:bg-[var(--panel-2)]"><Ico d={I.target} size={14} />{pulse ? 'Detener pulso' : 'Resaltar punto'}</button>
          </div>
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[var(--panel-2)]" style={{ backgroundImage: 'linear-gradient(to right, var(--line) 1px, transparent 1px), linear-gradient(to bottom, var(--line) 1px, transparent 1px)', backgroundSize: '16.666% 16.666%' }}>
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1.5 p-6">
              {(['DO', 'FO', 'DA', 'FA'] as K[]).map((kk) => { const c = Q[kk], on = kk === k; return (
                <div key={kk} className={`relative flex min-w-0 flex-col justify-start overflow-hidden rounded-xl p-2.5 transition-all sm:p-3 ${on ? 'bg-[var(--panel)] shadow-xl' : 'opacity-55'}`} style={{ border: on ? undefined : `1px dashed color-mix(in srgb, ${c.color} 33%, transparent)` }}>
                  {on && <span className="absolute inset-x-0 top-0 h-1" style={{ background: c.color }} />}
                  <div className="flex flex-wrap items-center gap-1.5"><span className="grid size-6 flex-none place-items-center rounded-full text-[11px] font-bold text-[var(--accent-ink)]" style={{ background: c.color }}>{kk}</span><b className="font-[family-name:var(--display)] text-[11px] leading-tight sm:text-xs" style={{ color: c.color }}>{c.mm}</b></div>
                  <span className="mt-1 text-[11px] font-semibold text-stone-600 sm:text-xs">{c.kind}</span>
                  {on && lines(cells[kk])[1] && <span className="mt-0.5 hidden text-[11px] leading-snug text-stone-500 @5xl:block">{lines(cells[kk])[1]}</span>}
                  {on && <span className="mt-1 w-fit rounded-full bg-[var(--solid-bg)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--solid-ink)]">Posición actual</span>}
                </div>); })}
            </div>
            <div className="pointer-events-none absolute inset-y-4 left-1/2 w-0.5 -translate-x-1/2 bg-stone-400/70" /><div className="pointer-events-none absolute inset-x-4 top-1/2 h-0.5 -translate-y-1/2 bg-stone-400/70" />
            <span className="absolute left-1/2 top-1 -translate-x-1/2 rounded bg-[var(--panel)] px-1.5 text-[11px] font-bold text-stone-600">+ Y · Oportunidades</span>
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded bg-[var(--panel)] px-1.5 text-[11px] font-bold text-stone-600">− Y · Amenazas</span>
            <span className="absolute left-1 top-1/2 -translate-y-1/2 rounded bg-[var(--panel)] px-1 text-[11px] font-bold text-stone-600 [writing-mode:vertical-rl] rotate-180">− X · Debilidades</span>
            <span className="absolute right-1 top-1/2 -translate-y-1/2 rounded bg-[var(--panel)] px-1 text-[11px] font-bold text-stone-600 [writing-mode:vertical-rl]">+ X · Fortalezas</span>
            <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${left}%`, top: `${top}%` }} role="img" aria-label={`Posición ${hasAxes ? `X ${sgn(ix as number)}, Y ${sgn(ex as number)}` : q.mm}`}>
              {pulse && <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ background: q.color }} />}
              <span className="relative grid size-8 place-items-center rounded-full border-2 border-white bg-[var(--text)] text-[var(--bg)] shadow-lg"><Ico d={I.target} size={16} c="var(--bg)" /></span>
              <span className="absolute left-1/2 top-9 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--text)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--bg)]">{hasAxes ? `(${sgn(ix as number)}, ${sgn(ex as number)})` : q.mm}</span>
            </div>
          </div>
          <p className="m-0 mt-1.5 text-[11px] text-stone-500">X = fortalezas − debilidades · Y = oportunidades − amenazas. Origen (0, 0) en el centro; el punto se ubica en proporción a los valores de ambos ejes.</p>
        </div>

        <div className={`${card} space-y-2 p-3 @3xl:col-span-5`}>
          <div className="flex items-center justify-between gap-2"><h3 className="font-[family-name:var(--display)] text-base font-bold">Auditoría de ejes</h3><span className="rounded-full bg-[var(--panel-3)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-stone-600">Suma de pesos</span></div>
          <Axis title="Eje X · Interno (F − D)" a={w.F} b={w.D} la="Fortalezas" lb="Debilidades" res={ix} ca="var(--ok)" cb="var(--warn)" />
          <Axis title="Eje Y · Externo (O − A)" a={w.O} b={w.A} la="Oportunidades" lb="Amenazas" res={ex} ca="var(--accent)" cb="var(--danger)" />
          {calc.trim() && (
            <details className="rounded-xl bg-[var(--panel-2)] p-3 [&_summary]:cursor-pointer [&_summary]:font-[family-name:var(--display)] [&_summary]:text-sm [&_summary]:font-bold">
              <summary>Cálculo detallado de los ejes</summary>
              <div className="md mt-2 text-sm"><Markdown text={calc} /></div>
            </details>
          )}
          <div className="rounded-xl bg-[var(--panel-2)] px-3 py-2">
            <span className={lbl}>Conclusión cuantitativa</span>
            <p className="m-0 mt-1 text-sm leading-snug">{hasAxes ? <>Con un eje interno de <b>{sgn(ix as number)}</b> y uno externo de <b>{sgn(ex as number)}</b>, la empresa se ubica en <b style={{ color: q.color }}>{q.mm} ({k})</b>: {q.kind.toLowerCase()}.</> : <>La empresa se ubica en <b style={{ color: q.color }}>{q.mm} ({k})</b>: {q.kind.toLowerCase()}.</>}</p>
          </div>
        </div>
      </div>

      <div className={`${card} p-3`}>
        <div className="mb-2 flex flex-wrap items-center gap-2.5">
          <span className="grid size-8 flex-none place-items-center rounded-full bg-[var(--text)] text-[var(--bg)]"><Ico d={I.gavel} size={16} c="var(--bg)" /></span>
          <h3 className="m-0 min-w-0 flex-1 font-[family-name:var(--display)] text-base font-bold">Dictamen estratégico</h3>
          <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold" style={{ background: q.tint, color: q.color }}><i className="size-2 animate-pulse rounded-full" style={{ background: q.color }} />Cuadrante: {q.mm} — {q.kind}</span>
        </div>
        {text.trim() && (
          <div className="rounded-xl bg-[var(--panel-2)] px-3.5 py-2.5">
            <div className={`md relative text-[13.5px] leading-relaxed [&_p]:mb-2 [&_p]:max-w-none [&_p:last-child]:mb-0 ${full ? '' : 'max-h-24 overflow-hidden'}`}>
              <Markdown text={text} />
              {!full && text.length > 330 && <span className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[var(--panel-2)] to-transparent" />}
            </div>
            {text.length > 330 && <button className="mt-1 cursor-pointer text-xs font-bold text-[var(--accent)] hover:underline" aria-expanded={full} onClick={() => setFull((f) => !f)}>{full ? 'Ver menos' : 'Leer dictamen completo'}</button>}
          </div>
        )}
        <div className={text.trim() ? 'mt-3' : ''}>
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
            <span className={lbl}>Estrategias del cuadrante {k} · {key.length}</span>
            <span className="text-[11px] text-stone-500">Detalle en el catálogo y el cronograma</span>
          </div>
          {key.length ? (
            <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(15rem, 1fr))' }}>
              {key.map((c, i) => { const r = rankOf(c.id); return (
                <div key={c.id} className="rounded-lg bg-[var(--panel-2)] px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2"><b className="rounded px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent-ink)]" style={{ background: q.color }}>{fmtId(c.id)}</b>{i === 0 && <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: q.color }}>Prioritaria</span>}{r && <span className="ml-auto text-[11px] font-bold text-stone-500">#{r.rank} · {r.score} pts</span>}</div>
                  <p className="m-0 mt-1 line-clamp-3 text-[13px] leading-snug">{c.estrategia}</p>
                </div>); })}
            </div>
          ) : <p className="m-0 text-sm text-stone-500">Sin estrategias identificadas para este cuadrante.</p>}
        </div>
      </div>
    </section>
  );
}
