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

export function PositionView({ active, swot, text, calc = '', catalog, ranking }: {
  cells: Record<string, string>; active?: string; swot?: Record<string, string>; text: string; calc?: string;
  catalog: { id: string; tipo: string; estrategia: string }[]; ranking: { id: string; rank: number; score: number }[];
}) {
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
  const exportMd = () => download('cuadrante-estrategico.md', `## Cuadrante estratégico\n\nPosición: ${q.mm} (${k}) · ${q.kind}\n\n${hasAxes ? `- Eje interno (F − D): ${sgn(ix as number)}\n- Eje externo (O − A): ${sgn(ex as number)}\n\n` : ''}${text}\n`);

  const Axis = ({ title, a, b, la, lb, res, ca, cb }: { title: string; a: number | null; b: number | null; la: string; lb: string; res: number | null; ca: string; cb: string }) => (
    <div>
      <div className="flex items-baseline justify-between gap-2"><span className="text-sm">{title}</span>{res != null && <span className="font-mono text-sm" style={{ color: res >= 0 ? 'var(--ok)' : 'var(--danger)' }}>{sgn(res)}</span>}</div>
      {a != null && b != null ? (<>
        <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label={`${la} ${a} frente a ${lb} ${b}`}><span style={{ width: `${bar(a, b)}%`, background: ca }} /><span style={{ width: `${100 - bar(a, b)}%`, background: cb }} /></div>
        <div className="mt-1.5 flex justify-between text-xs text-[var(--muted)]"><span>{la} {a}</span><span>{lb} {b}</span></div>
      </>) : <p className="m-0 mt-1 text-xs text-[var(--muted)]">Los pesos no vienen desglosados en el informe.</p>}
    </div>
  );
  const quadLabel = { DO: 'Reorientación', FO: 'Ofensiva', DA: 'Supervivencia', FA: 'Defensiva' } as Record<K, string>;

  return (
    <section id="sec-cuadrante" className="tw-iso @container my-2 scroll-mt-4 space-y-6 text-[var(--text)]" aria-label="Cuadrante estratégico">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-semibold tracking-tight">Cuadrante estratégico</h2>
          <p className="m-0 mt-1 max-w-[60ch] text-sm leading-snug text-[var(--muted)]">La empresa se ubica en <span className="font-mono text-xs" style={{ color: q.color }}>{k}</span> · {q.kind.toLowerCase()}. {q.posture}.</p>
        </div>
        <button onClick={exportMd} className="btn ghost sm"><Ico d={I.dl} size={14} />Exportar</button>
      </header>

      <div className="grid gap-8 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] @3xl:items-start">
        <figure className="m-0">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--panel)]" role="img" aria-label={`Plano cartesiano: posición ${hasAxes ? `X ${sgn(ix as number)}, Y ${sgn(ex as number)}` : q.mm}`}>
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
              {(['DO', 'FO', 'DA', 'FA'] as K[]).map((kk) => { const c = Q[kk], on = kk === k; return (
                <div key={kk} className="p-3 sm:p-4" style={on ? { background: `color-mix(in srgb, ${c.color} 12%, transparent)` } : undefined}>
                  <span className="font-mono text-xs" style={{ color: on ? c.color : 'var(--faint)' }}>{kk}</span>
                  <span className={`ml-2 text-xs ${on ? 'text-[var(--text)]' : 'text-[var(--faint)]'}`}>{quadLabel[kk]}</span>
                </div>); })}
            </div>
            <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[var(--line-strong)]" /><div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[var(--line-strong)]" />
            <div className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${left}%`, top: `${top}%` }}>
              <span className="block size-4 rounded-full border-2 border-[var(--panel)] bg-[var(--text)] shadow" />
              <span className="absolute left-1/2 top-6 -translate-x-1/2 whitespace-nowrap font-mono text-xs text-[var(--text)]">{hasAxes ? `${sgn(ix as number)}, ${sgn(ex as number)}` : q.mm}</span>
            </div>
          </div>
          <figcaption className="mt-2 flex flex-wrap justify-between gap-x-4 text-xs text-[var(--muted)]"><span>← Debilidades · Fortalezas → (eje interno)</span><span>↑ Oportunidades · Amenazas ↓ (eje externo)</span></figcaption>
        </figure>

        <div className="space-y-5">
          <Axis title="Eje interno · fortalezas − debilidades" a={w.F} b={w.D} la="Fortalezas" lb="Debilidades" res={ix} ca="var(--c-green)" cb="var(--c-amber)" />
          <Axis title="Eje externo · oportunidades − amenazas" a={w.O} b={w.A} la="Oportunidades" lb="Amenazas" res={ex} ca="var(--c-blue)" cb="var(--c-red)" />
          <p className="m-0 text-sm leading-relaxed text-[var(--muted)]">{hasAxes ? <>Con un eje interno de {sgn(ix as number)} y uno externo de {sgn(ex as number)}, el punto cae en el cuadrante {k}.</> : <>El análisis ubica a la empresa en el cuadrante {k}.</>}</p>
          {calc.trim() && (
            <details className="text-sm [&_summary]:cursor-pointer [&_summary]:text-[var(--accent)]">
              <summary>Ver el cálculo de los ejes</summary>
              <div className="md mt-2 text-sm"><Markdown text={calc} /></div>
            </details>
          )}
        </div>
      </div>

      {text.trim() && (
        <section aria-label="Dictamen estratégico">
          <h3 className="m-0 font-[family-name:var(--display)] text-base font-medium">Dictamen</h3>
          <div className={`md relative mt-2 max-w-[70ch] text-[15px] leading-relaxed [&_p]:mb-2 [&_p]:max-w-none [&_p:last-child]:mb-0 ${full ? '' : 'max-h-28 overflow-hidden'}`}>
            <Markdown text={text} />
            {!full && text.length > 330 && <span className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[var(--bg)] to-transparent" />}
          </div>
          {text.length > 330 && <button className="btn ghost sm mt-2" aria-expanded={full} onClick={() => setFull((f) => !f)}>{full ? 'Ver menos' : 'Leer completo'}</button>}
        </section>
      )}

      <section aria-label={`Estrategias del cuadrante ${k}`}>
        <h3 className="m-0 border-b border-[var(--line)] pb-2 font-[family-name:var(--display)] text-sm font-medium text-[var(--muted)]">Estrategias del cuadrante {k} <span className="text-xs text-[var(--faint)]">{key.length}</span></h3>
        {key.length ? (
          <ul className="m-0 list-none divide-y divide-[var(--line)] p-0">
            {key.map((c, i) => { const r = rankOf(c.id); return (
              <li key={c.id} className="flex items-start gap-3 py-3">
                <span className="w-11 flex-none font-mono text-xs font-semibold" style={{ color: q.color }}>{fmtId(c.id)}</span>
                <span className="min-w-0 flex-1 text-[15px] leading-snug">{c.estrategia}</span>
                <span className="flex-none text-xs text-[var(--muted)]">{i === 0 ? 'Prioritaria' : r ? `#${r.rank}` : ''}</span>
              </li>); })}
          </ul>
        ) : <p className="m-0 mt-3 text-sm text-[var(--muted)]">Sin estrategias identificadas para este cuadrante.</p>}
      </section>
    </section>
  );
}
