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
  const [look, setLook] = useState<K | ''>('');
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
  const ek = (look || k) as K;
  const key = inQuad(ek);
  const exportMd = () => download('cuadrante-estrategico.md', `## Cuadrante estratégico\n\nPosición: ${q.mm} (${k}) · ${q.kind}\n\n${hasAxes ? `- Eje interno (F − D): ${sgn(ix as number)}\n- Eje externo (O − A): ${sgn(ex as number)}\n\n` : ''}${text}\n`);

  const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
  const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
  const eq = Q[ek];
  const max = Math.max(1, ...[w.F, w.D, w.O, w.A].map((x) => x ?? 0));

  /* Eje divergente: el relleno parte del centro hacia el lado que gana. */
  const Axis = ({ title, a, b, la, lb, res, ca, cb }: { title: string; a: number | null; b: number | null; la: string; lb: string; res: number | null; ca: string; cb: string }) => {
    const span = Math.max(1, Math.abs(res ?? 0), 1), half = Math.min(50, (Math.abs(res ?? 0) / Math.max(span, max)) * 50), pos = (res ?? 0) >= 0;
    return (
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3">
        <div className="flex items-baseline justify-between gap-2"><span className={lbl}>{title}</span>{res != null && <b className="font-[family-name:var(--display)] text-xl font-extrabold tabular-nums" style={{ color: pos ? ca : cb }}>{sgn(res)}</b>}</div>
        <div className="relative mt-2 h-2.5 rounded-full bg-[var(--panel-3)]" role="img" aria-label={res != null ? `${title}: ${sgn(res)}` : title}>
          <i className="absolute inset-y-0 left-1/2 w-px bg-[var(--line-strong)]" />
          {res != null && <i className="absolute inset-y-0 rounded-full transition-all duration-500" style={pos ? { left: '50%', width: `${half}%`, background: ca } : { right: '50%', width: `${half}%`, background: cb }} />}
        </div>
        <div className="mt-2 flex justify-between text-xs font-semibold"><span style={{ color: cb }}>← {lb}{b != null ? ` · ${b}` : ''}</span><span style={{ color: ca }}>{la}{a != null ? ` · ${a}` : ''} →</span></div>
        {(a == null || b == null) && <p className="m-0 mt-1.5 text-xs text-[var(--muted)]">Los pesos no vienen desglosados en el informe.</p>}
      </div>
    );
  };
  const quadLabel = { DO: 'Reorientación', FO: 'Ofensiva', DA: 'Supervivencia', FA: 'Defensiva' } as Record<K, string>;

  return (
    <section id="sec-cuadrante" className="tw-iso @container my-2 scroll-mt-4 space-y-3 text-[var(--text)]" aria-label="Cuadrante estratégico">
      <header className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-[family-name:var(--display)] text-xl font-bold tracking-tight" title="Balance entre lo interno (fortalezas − debilidades) y lo externo (oportunidades − amenazas)">Cuadrante estratégico</h2>
        <button onClick={exportMd} className="btn ghost sm"><Ico d={I.dl} size={14} />Exportar</button>
      </header>

      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @3xl:items-stretch">
        <figure className="m-0 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3 sm:p-4">
          <div className="relative mx-auto aspect-[4/3] w-full max-h-[min(46vh,360px)] overflow-hidden rounded-xl" role="img" aria-label={`Plano cartesiano: posición ${hasAxes ? `interno ${sgn(ix as number)}, externo ${sgn(ex as number)}` : q.mm}`}>
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1">
              {(['DO', 'FO', 'DA', 'FA'] as K[]).map((kk) => { const c = Q[kk], here = kk === k, on = kk === ek; return (
                <button key={kk} type="button" onClick={() => setLook(kk === k ? '' : kk)} aria-pressed={on} title={`Ver estrategias ${kk}: ${c.posture}`}
                  className="group relative cursor-pointer rounded-lg p-3 text-left transition-colors sm:p-4" style={{ background: tint(c.color, here ? 20 : on ? 14 : 7), boxShadow: on ? `inset 0 0 0 2px ${tint(c.color, 55)}` : undefined }}>
                  <span className="block font-mono text-sm font-bold" style={{ color: c.color }}>{kk}</span>
                  <span className="block text-xs font-semibold text-[var(--text)]">{quadLabel[kk]}</span>
                  <span className="mt-0.5 hidden text-[11px] leading-snug text-[var(--muted)] opacity-0 transition-opacity group-hover:opacity-100 sm:block">{c.posture}</span>
                </button>); })}
            </div>
            <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
              <line x1="50%" x2="50%" y1="0" y2="100%" style={{ stroke: 'var(--line-strong)' }} strokeWidth="1.5" />
              <line y1="50%" y2="50%" x1="0" x2="100%" style={{ stroke: 'var(--line-strong)' }} strokeWidth="1.5" />
              <line x1="50%" y1="50%" x2={`${left}%`} y2={`${top}%`} stroke={q.color} strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
            </svg>
            <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${left}%`, top: `${top}%` }}>
              <span className="absolute inset-0 -m-2 animate-ping rounded-full opacity-40 motion-reduce:hidden" style={{ background: q.color }} />
              <span className="relative block size-5 rounded-full border-[3px] border-[var(--panel)] shadow-lg" style={{ background: q.color }} />
              <span className="absolute left-1/2 top-7 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--solid-bg)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--solid-ink)]">{hasAxes ? `${sgn(ix as number)} · ${sgn(ex as number)}` : 'Aquí'}</span>
            </div>
          </div>
          <figcaption title="Pulsa un cuadrante para explorar sus estrategias" className="mt-2 flex flex-wrap justify-between gap-x-4 text-xs font-semibold text-[var(--muted)]"><span><span style={{ color: 'var(--c-amber)' }}>← Debilidades</span> · <span style={{ color: 'var(--c-green)' }}>Fortalezas →</span></span><span><span style={{ color: 'var(--c-blue)' }}>↑ Oportunidades</span> · <span style={{ color: 'var(--c-red)' }}>Amenazas ↓</span></span></figcaption>
          
        </figure>

        <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border p-3" style={{ background: tint(q.color, 11), borderColor: tint(q.color, 40) }}>
            <span className="grid size-11 flex-none place-items-center rounded-2xl font-[family-name:var(--display)] text-lg font-extrabold" style={{ background: q.color, color: 'var(--accent-ink)' }}>{k}</span>
            <div className="min-w-0 flex-[1_1_16rem]">
              <span className="block text-[11px] font-bold uppercase tracking-[.12em]" style={{ color: q.color }}>{q.mm} · postura {q.kind.toLowerCase()}</span>
              <p className="m-0 mt-0.5 font-[family-name:var(--display)] text-base font-bold leading-snug">{q.posture}</p>
            </div>
            {hasAxes && (
              <div className="flex gap-2">
                {([['Interno', ix as number, 'Y'], ['Externo', ex as number, 'X']] as const).map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-[var(--panel)] px-3 py-1 text-center"><span className={lbl}>{l}</span><b className="font-[family-name:var(--display)] text-xl font-extrabold tabular-nums" style={{ color: v >= 0 ? 'var(--c-green)' : 'var(--c-red)' }}>{sgn(v)}</b></div>
                ))}
              </div>
            )}
          </div>
          <div className="grid gap-2.5 @xl:grid-cols-2">
          <Axis title="Eje interno · F − D" a={w.F} b={w.D} la="Fortalezas" lb="Debilidades" res={ix} ca="var(--c-green)" cb="var(--c-amber)" />
          <Axis title="Eje externo · O − A" a={w.O} b={w.A} la="Oportunidades" lb="Amenazas" res={ex} ca="var(--c-blue)" cb="var(--c-red)" />
          </div>
          <p className="m-0 px-1 text-sm leading-relaxed text-[var(--muted)]">{hasAxes ? <>Con un eje interno de <b className="text-[var(--text)]">{sgn(ix as number)}</b> y uno externo de <b className="text-[var(--text)]">{sgn(ex as number)}</b>, el punto cae en el cuadrante <b style={{ color: q.color }}>{k}</b>.</> : <>El análisis ubica a la empresa en el cuadrante <b style={{ color: q.color }}>{k}</b>.</>}</p>
          {calc.trim() && (
            <details className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] px-4 py-3 text-sm [&_summary]:cursor-pointer [&_summary]:font-semibold [&_summary]:text-[var(--accent)]">
              <summary>Ver el cálculo de los ejes</summary>
              <div className="md mt-2 text-sm"><Markdown text={calc} /></div>
            </details>
          )}
        </div>
      </div>

      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @4xl:items-start">
      {text.trim() && (
        <section aria-label="Dictamen estratégico" className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5">
          <h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Dictamen</h3>
          <div className={`md relative mt-2 w-full max-w-none text-[15px] leading-relaxed [&_p]:mb-2 [&_p]:max-w-none [&_p:last-child]:mb-0 [&_ul]:max-w-none [&_li]:max-w-none [&_li]:break-inside-avoid [&_p]:break-inside-avoid-column [&_strong]:text-[var(--text)] ${full ? '@3xl:columns-2 @3xl:gap-8' : 'max-h-24 overflow-hidden'}`}>
            <Markdown text={text} />
            {!full && text.length > 330 && <span className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[var(--panel)] to-transparent" />}
          </div>
          {text.length > 330 && <button className="btn ghost sm mt-2" aria-expanded={full} onClick={() => setFull((f) => !f)}>{full ? 'Ver menos' : 'Leer completo'}</button>}
        </section>
      )}

      <section aria-label={`Estrategias del cuadrante ${ek}`}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="m-0 flex items-center gap-2 font-[family-name:var(--display)] text-sm font-bold"><span className="rounded-md px-1.5 py-0.5 font-mono text-xs" style={{ background: tint(eq.color, 20), color: eq.color }}>{ek}</span>Estrategias del cuadrante {eq.kind.toLowerCase()}<span className="text-xs font-semibold text-[var(--muted)]">{key.length}</span></h3>
          {ek !== k && <><span className="rounded-full bg-[var(--panel-3)] px-2 py-0.5 text-[11px] font-bold text-[var(--muted)]">Explorando: no es tu cuadrante</span><button type="button" className="cursor-pointer text-xs font-semibold text-[var(--accent)] underline" onClick={() => setLook('')}>Volver a {k}</button></>}
        </div>
        {key.length ? (
          <ul className="m-0 grid list-none gap-2 p-0 @xl:grid-cols-2">
            {key.map((c, i) => { const r = rankOf(c.id); return (
              <li key={c.id} className="flex items-start gap-3 rounded-2xl border bg-[var(--panel)] p-3" style={{ borderColor: i === 0 ? eq.color : 'var(--line)' }}>
                <b className="flex-none rounded-md px-1.5 py-0.5 font-mono text-[11px]" style={{ background: tint(eq.color, 20), color: eq.color }}>{fmtId(c.id)}</b>
                <span className="min-w-0 flex-1 text-[14px] leading-snug">{c.estrategia}</span>
                {(i === 0 || r) && <span className="flex-none rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide" style={i === 0 ? { background: eq.color, color: 'var(--accent-ink)' } : { background: 'var(--panel-3)', color: 'var(--muted)' }}>{i === 0 ? 'Prioritaria' : `#${r?.rank}`}</span>}
              </li>); })}
          </ul>
        ) : <p className="m-0 mt-3 text-sm text-[var(--muted)]">Sin estrategias identificadas para este cuadrante.</p>}
      </section>
      </div>
    </section>
  );
}
