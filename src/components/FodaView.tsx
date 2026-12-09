import { TAB_ICON } from './AnnexCard';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { splitQuadrants, type ParetoRow, type PlanRow, type StratCat, type StratRank } from '../lib/quadrants';
import { stepStore } from '../lib/stepStore';
import { CrossMatrix, parseItems, parseSwot } from './CrossMatrix';
import { parseIt } from './FodaMatrix';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

type K = 'FO' | 'FA' | 'DO' | 'DA';
type S = 'F' | 'D' | 'O' | 'A';

/* Un color por cuadrante, el mismo en todas las pantallas: permite reconocer F, D, O y A (y FO, FA, DO, DA) de un vistazo. */
const SW: Record<S, { name: string; plural: string; tag: string; color: string }> = {
  F: { name: 'Fortaleza', plural: 'Fortalezas', tag: 'Interno · suma', color: 'var(--c-green)' },
  D: { name: 'Debilidad', plural: 'Debilidades', tag: 'Interno · resta', color: 'var(--c-amber)' },
  O: { name: 'Oportunidad', plural: 'Oportunidades', tag: 'Externo · suma', color: 'var(--c-blue)' },
  A: { name: 'Amenaza', plural: 'Amenazas', tag: 'Externo · resta', color: 'var(--c-red)' },
};
const TW: Record<K, { mm: string; kind: string; posture: string; vector: string; color: string; short: string }> = {
  FO: { mm: 'Maxi-Maxi', kind: 'Ofensivas', short: 'Ofensiva', posture: 'Crecer aprovechando fortalezas y oportunidades', vector: 'Fortalezas × Oportunidades', color: 'var(--c-green)' },
  FA: { mm: 'Maxi-Mini', kind: 'Defensivas', short: 'Defensiva', posture: 'Usar fortalezas para neutralizar amenazas', vector: 'Fortalezas × Amenazas', color: 'var(--c-blue)' },
  DO: { mm: 'Mini-Maxi', kind: 'Adaptativas', short: 'Reorientación', posture: 'Corregir debilidades para aprovechar oportunidades', vector: 'Debilidades × Oportunidades', color: 'var(--c-amber)' },
  DA: { mm: 'Mini-Mini', kind: 'Supervivencia', short: 'Supervivencia', posture: 'Reducir debilidades y evitar amenazas', vector: 'Debilidades × Amenazas', color: 'var(--c-red)' },
};
const mix = (c: string, n = 16) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const fmtId = (id: string) => `${id.slice(0, 2)}-${id.slice(2)}`;
const sgn = (n: number) => (n > 0 ? `+${n}` : String(n));
const short = (t: string, n = 80) => (t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t);
const noSup = (t: string) => t.replace(/\[Supuesto[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim();

const STEPS: { key: string; title: string; long: string; icon: string; color: string }[] = [
  { key: 'swot', title: 'Matriz FODA', long: 'Lo que la empresa tiene y lo que enfrenta', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', color: 'var(--ok)' },
  { key: 'cross', title: 'Matriz cruzada', long: 'Estrategias que cruzan lo interno con lo externo', icon: 'm12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5', color: 'var(--accent)' },
  { key: 'strat', title: 'Ponderación', long: 'Impacto × viabilidad de cada estrategia', icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', color: 'var(--warn)' },
  { key: 'pareto', title: 'Estrategias vitales', long: 'Pareto 80/20: las pocas que más pesan', icon: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', color: 'var(--warn)' },
  { key: 'pos', title: 'Cuadrante', long: 'Postura estratégica de la empresa', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15.5 8.5l-2 5-5 2 2-5 5-2Z', color: 'var(--accent)' },
];

/** Extrae del Markdown los cinco cuadros del FODA; null si el informe no los trae (informes antiguos). */
function useFoda(md: string) {
  return useMemo(() => {
    const segs = splitQuadrants(md);
    const quad = (kind: 'swot' | 'cross', pos: boolean) => segs.find((x) => x.type === 'quad' && x.kind === kind && !!x.pos === pos) as Extract<(typeof segs)[number], { type: 'quad' }> | undefined;
    const swot = quad('swot', false), cross = quad('cross', false), pos = quad('cross', true);
    const strat = segs.find((x) => x.type === 'strat') as { catalog: StratCat[]; ranking: StratRank[] } | undefined;
    const pareto = segs.find((x) => x.type === 'pareto') as { pareto: ParetoRow[]; plan: PlanRow[] } | undefined;
    if (segs.filter((x) => x.type !== 'md').length < 3 || !swot) return null;
    const ip = pos ? segs.indexOf(pos) : -1;
    const keep = (t: string) => t.split('\n').filter((l) => !/^\s*-{3,}\s*$/.test(l) && !/^\s*#\s+/.test(l) && !/^\s*#{2,5}\s*fase\s*\d/i.test(l)).join('\n').trim();
    const after = ip >= 0 && segs[ip + 1]?.type === 'md' ? keep((segs[ip + 1] as { text: string }).text) : '';
    let before = '';
    for (let i = ip - 1; i >= 0 && segs[i].type === 'md'; i--) before = keep((segs[i] as { text: string }).text) + '\n' + before;
    return { swot: swot.cells, cross: cross?.cells, pos, strat, pareto, text: after, calc: before.trim() };
  }, [md]);
}

export function FodaView({ md, entity }: { md: string; entity?: string }) {
  const f = useFoda(md);
  if (!f || !f.cross) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;
  return <Inner f={{ ...f, cross: f.cross }} entity={entity} />;
}

interface Data { swot: Record<string, string>; cross: Record<string, string>; pos?: { cells: Record<string, string>; active?: string }; strat?: { catalog: StratCat[]; ranking: StratRank[] }; pareto?: { pareto: ParetoRow[]; plan: PlanRow[] }; text: string; calc: string }

function Dlg({ title, width = '56rem', onClose, children }: { title: string; width?: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogBox label={title} width={width} onClose={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialog-h"><b>{title}</b><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>
        <div className="pt-dialog-b">{children}</div>
      </div>
    </DialogBox>
  );
}

const lines = (raw = '') => raw.split(/<br\s*\/?>/i).map((l) => l.replace(/[*_`]/g, '').trim()).filter(Boolean);
const weightOf = (raw?: string) => { const ws = lines(raw).map((l) => l.match(/peso\s*(?:de importancia)?\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i)?.[1]).filter(Boolean).map((x) => parseFloat(String(x).replace(',', '.'))); return ws.length ? ws.reduce((a, b) => a + b, 0) : null; };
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

function Inner({ f, entity }: { f: Data; entity?: string }) {
  const [shown, setShown] = useState(0);
  const [seen, setSeen] = useState<number[]>([0]);
  const [dlg, setDlg] = useState<string>('');
  const top = useRef<HTMLDivElement>(null);

  const go = (i: number) => { const t = Math.min(STEPS.length - 1, Math.max(0, i)); setShown(t); setSeen((s) => (s.includes(t) ? s : [...s, t])); setDlg(''); };
  /* La barra lateral del informe hace de índice de las cinco secciones. */
  useEffect(() => { stepStore.publish(STEPS.map(({ key, title, icon, color }) => ({ key, title, icon, color })), shown, seen); }, [shown, seen]);
  useEffect(() => () => stepStore.clear(), []);
  const req = useSyncExternalStore(stepStore.subscribe, () => stepStore.get().req);
  useEffect(() => { if (req) go(req.i); }, [req?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- datos derivados ---- */
  const swot = useMemo(() => Object.fromEntries((['F', 'D', 'O', 'A'] as S[]).map((k) => [k, parseIt(f.swot[k] ?? '')])) as Record<S, ReturnType<typeof parseIt>>, [f.swot]);
  const cross = useMemo(() => Object.fromEntries((['FO', 'FA', 'DO', 'DA'] as K[]).map((k) => [k, parseItems(f.cross[k] ?? '', k)])) as Record<K, ReturnType<typeof parseItems>>, [f.cross]);
  const lookup = useMemo(() => Object.fromEntries((['F', 'D', 'O', 'A'] as S[]).flatMap((a) => parseSwot(f.swot[a]).map((x, i) => [x.id || `${a}${i + 1}`, x.text]))), [f.swot]);
  const rank = f.strat?.ranking ?? [];
  const catalog = f.strat?.catalog ?? [];
  const par = f.pareto?.pareto ?? [];
  const plan = f.pareto?.plan ?? [];
  const nameOf = (id: string) => {
    const r = rank.find((x) => x.id === id)?.estrategia;
    if (r) return r;
    const c = cross[id.slice(0, 2) as K]?.find((x) => x.id.replace('-', '') === id)?.title;
    if (c) return c;
    const cat = catalog.find((x) => x.id === id)?.estrategia ?? '';
    return /^ver\s/i.test(cat) ? id : cat || id;
  };
  const total = (Object.values(cross) as unknown[][]).reduce((s, a) => s + a.length, 0);
  const vitals = par.filter((x) => x.vital);

  /* Cuadrante: ejes con los pesos del FODA o con el cálculo del propio informe. */
  const plain = `${f.calc}\n${f.text}`.replace(/[*_`]/g, '');
  const w = { F: weightOf(f.swot.F), D: weightOf(f.swot.D), O: weightOf(f.swot.O), A: weightOf(f.swot.A) };
  const ix = axisValue(plain, 'interno') ?? (w.F != null && w.D != null ? w.F - w.D : null);
  const ex = axisValue(plain, 'externo') ?? (w.O != null && w.A != null ? w.O - w.A : null);
  const byAxes: K | null = ix != null && ex != null && ix !== 0 && ex !== 0 ? (ix > 0 ? (ex > 0 ? 'FO' : 'FA') : ex > 0 ? 'DO' : 'DA') : null;
  const active = (f.pos?.active && f.pos.active in TW ? f.pos.active : byAxes ?? 'FO') as K;

  const cur = STEPS[shown];
  const sub = [entity, `${total} estrategias`, vitals.length ? `${vitals.length} vitales` : '', TW[active].mm].filter(Boolean).join(' · ');

  return (
    <section className="tw-iso rs-glass rs pt fo" aria-label="Análisis FODA" onKeyDown={(e) => { if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(shown + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(shown - 1); } }}>
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={TAB_ICON.foda} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Análisis FODA</h2><p>{sub}</p></div>
      </header>

      <div ref={top} className="pt-tabs fo-tabs" role="tablist" aria-label="Secciones del FODA">
        {STEPS.map((s, i) => (
          <button key={s.key} type="button" role="tab" aria-selected={i === shown} className={i === shown ? 'on' : ''} onClick={() => go(i)}><i>{i + 1}</i>{s.title}</button>
        ))}
      </div>

      <div key={cur.key} className="fo-body" role="tabpanel" aria-label={cur.title}>
        <p className="fo-lead">{cur.long}</p>
        {cur.key === 'swot' && <SwotPanel swot={swot} open={(k) => setDlg(`s${k}`)} />}
        {cur.key === 'cross' && <CrossPanel cross={cross} active={active} open={(k) => setDlg(`c${k}`)} />}
        {cur.key === 'strat' && <StratPanel rank={rank} catalog={catalog} nameOf={nameOf} open={() => setDlg('table')} />}
        {cur.key === 'pareto' && <ParetoPanel par={par} plan={plan} nameOf={nameOf} open={(d) => setDlg(d)} />}
        {cur.key === 'pos' && <PosPanel active={active} ix={ix} ex={ex} w={w} text={f.text} calc={f.calc} nameOf={nameOf} rank={rank} catalog={catalog} cross={cross} open={(d) => setDlg(d)} />}
      </div>

      <footer className="fo-foot">
        {shown > 0 ? <button type="button" className="rs-btn" onClick={() => go(shown - 1)}>← {STEPS[shown - 1].title}</button> : <span />}
        <span>{shown + 1} de {STEPS.length}</span>
        {shown < STEPS.length - 1 ? <button type="button" className="rs-btn fo-next" onClick={() => go(shown + 1)}>{STEPS[shown + 1].title} →</button> : <span />}
      </footer>

      {/* Detalles: se abren solo a petición */}
      {dlg.startsWith('s') && dlg.length === 2 && (() => { const k = dlg[1] as S; return (
        <Dlg title={`${SW[k].plural} · ${swot[k].length}`} width="46rem" onClose={() => setDlg('')}>
          <ul className="fo-full">{swot[k].map((it, i) => (
            <li key={i}><b style={{ background: mix(SW[k].color, 20), color: SW[k].color }}>{it.id || i + 1}</b>
              <div><p>{it.text}</p>{it.detail.length > 0 && <small>{it.detail.join(' ')}</small>}{it.tags.length > 0 && <span className="fo-tags">{it.tags.map((t) => <em key={t}>{t}</em>)}</span>}</div></li>))}</ul>
        </Dlg>); })()}
      {dlg.startsWith('c') && dlg.length === 3 && (() => { const k = dlg.slice(1) as K; return (
        <Dlg title={`${TW[k].kind} · ${k} ${TW[k].mm}`} width="50rem" onClose={() => setDlg('')}>
          <p className="fo-vec">{TW[k].vector}. {TW[k].posture}.</p>
          <ul className="fo-full">{cross[k].map((it) => (
            <li key={it.id}><b style={{ background: mix(TW[k].color, 20), color: TW[k].color }}>{it.id}</b>
              <div><p><strong>{it.title}</strong></p>{it.body && <small>{it.body.replace(/[.\s]+$/, '')}.</small>}
                {it.refs.some((r) => lookup[r]) && <span className="fo-refs">{it.refs.filter((r) => lookup[r]).map((r) => <span key={r} title={lookup[r]}><i style={{ color: SW[r[0] as S].color }}>{r}</i>{short(lookup[r].replace(/\s*\([^)]*\d{4}[^)]*\)\.?$/, ''), 70)}</span>)}</span>}
              </div></li>))}</ul>
        </Dlg>); })()}
      {dlg === 'table' && (
        <Dlg title="Ponderación completa de las 16 estrategias" width="64rem" onClose={() => setDlg('')}>
          <table className="pt-table"><thead><tr>{['#', 'ID', 'Estrategia', 'Impacto', 'Viabilidad', 'Puntaje', 'Nivel', 'Motivada por'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{(rank.length ? rank : catalog.map((c, i) => ({ rank: i + 1, id: c.id, estrategia: '', c1: NaN, c2: NaN, score: NaN, nivel: '' }))).map((r) => (
              <tr key={r.id}><td>{r.rank}</td><td><code style={{ color: TW[r.id.slice(0, 2) as K]?.color }}>{fmtId(r.id)}</code></td><td>{nameOf(r.id)}</td>
                <td>{isNaN(r.c1) ? '—' : r.c1}</td><td>{isNaN(r.c2) ? '—' : r.c2}</td><td><b>{isNaN(r.score) ? '—' : r.score}</b></td><td>{r.nivel || '—'}</td><td>{catalog.find((c) => c.id === r.id)?.comps || '—'}</td></tr>))}</tbody></table>
        </Dlg>
      )}
      {dlg === 'pareto' && (
        <Dlg title="Tabla de Pareto" width="46rem" onClose={() => setDlg('')}>
          <table className="pt-table"><thead><tr>{['#', 'ID', 'Estrategia', 'Puntaje', '% individual', '% acumulado', ''].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{par.map((r) => <tr key={r.id}><td>{r.rank}</td><td><code>{fmtId(r.id)}</code></td><td>{nameOf(r.id)}</td><td>{r.score}</td><td>{isNaN(r.pct) ? '—' : `${r.pct}%`}</td><td>{r.cum}%</td><td>{r.vital ? <b>Vital</b> : ''}</td></tr>)}</tbody></table>
        </Dlg>
      )}
      {dlg === 'plan' && (
        <Dlg title="Cronograma de las estrategias vitales" width="68rem" onClose={() => setDlg('')}>
          <table className="pt-table"><thead><tr>{['Estrategia', 'Plazo', 'Periodo', 'Hitos', 'Responsable', 'Dependencia'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{plan.map((p, i) => <tr key={i}><td><b>{p.estrategia}</b></td><td>{noSup(p.plazo)}</td><td>{p.periodo}</td><td><ol className="fo-hitos">{p.hitos.map((h, k) => <li key={k}>{noSup(h)}</li>)}</ol></td><td>{noSup(p.responsable)}</td><td>{noSup(p.dependencia)}</td></tr>)}</tbody></table>
          {plan.some((p) => /supuesto/i.test(p.responsable + p.dependencia)) && <p className="fo-note">Responsables y dependencias son supuestos del análisis: la dirección debe verificarlos.</p>}
        </Dlg>
      )}
      {dlg === 'dictamen' && (
        <Dlg title="Dictamen del cuadrante estratégico" width="44rem" onClose={() => setDlg('')}>
          <div className="md fo-md"><Markdown text={f.text || f.calc} /></div>
        </Dlg>
      )}
      {dlg === 'all' && (
        <Dlg title="Matriz cruzada completa" width="72rem" onClose={() => setDlg('')}><CrossMatrix cells={f.cross} swot={f.swot} active={active} /></Dlg>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ 1 · matriz FODA */
function SwotPanel({ swot, open }: { swot: Record<S, ReturnType<typeof parseIt>>; open: (k: S) => void }) {
  return (
    <div className="fo-grid">
      {(['F', 'D', 'O', 'A'] as S[]).map((k) => {
        const q = SW[k], items = swot[k], shownN = 3;
        return (
          <article key={k} className="rs-card fo-q" style={{ ['--q' as string]: q.color }} aria-label={q.plural}>
            <div className="fo-q-h">
              <b className="fo-badge">{k}</b>
              <div><h3>{q.plural}</h3><span>{q.tag}</span></div>
              <em className="fo-count">{items.length}</em>
            </div>
            <ul className="fo-list">
              {items.slice(0, shownN).map((it, i) => {
                const wt = it.tags.find((t) => /peso/i.test(t))?.match(/[1-5]/)?.[0];
                const pr = it.tags.find((t) => /prioridad/i.test(t))?.match(/alta|media|baja/i)?.[0].toLowerCase();
                return (
                  <li key={i}><i>{it.id || i + 1}</i><span>{it.text}</span>
                    {(wt || pr) && <small title={`${pr ? `Prioridad ${pr}` : ''}${wt ? ` · peso ${wt}/5` : ''}`} data-p={pr}>{wt ?? ''}</small>}</li>
                );
              })}
              {!items.length && <li className="fo-none">Sin datos.</li>}
            </ul>
            {items.length > 0 && <button type="button" className="em-more" onClick={() => open(k)}>{items.length > shownN ? `Ver los ${items.length}` : 'Ver detalle'} →</button>}
          </article>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ 2 · matriz cruzada */
function CrossPanel({ cross, active, open }: { cross: Record<K, ReturnType<typeof parseItems>>; active: K; open: (k: K) => void }) {
  return (
    <div className="fo-grid">
      {(['FO', 'FA', 'DO', 'DA'] as K[]).map((k) => {
        const q = TW[k], items = cross[k];
        return (
          <article key={k} className="rs-card fo-q" style={{ ['--q' as string]: q.color }} aria-label={q.kind}>
            <div className="fo-q-h">
              <b className="fo-badge">{k}</b>
              <div><h3>{q.kind}</h3><span>{q.vector}</span></div>
              {active === k && <span className="fo-here">Tu cuadrante</span>}
              <em className="fo-count">{items.length}</em>
            </div>
            <ul className="fo-list one">
              {items.slice(0, 4).map((it) => <li key={it.id}><i>{it.id}</i><span>{it.title}</span></li>)}
              {!items.length && <li className="fo-none">Sin estrategias.</li>}
            </ul>
            {items.length > 0 && <button type="button" className="em-more" onClick={() => open(k)}>Ver detalle y factores →</button>}
          </article>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ 3 · ponderación */
function StratPanel({ rank, catalog, nameOf, open }: { rank: StratRank[]; catalog: StratCat[]; nameOf: (id: string) => string; open: () => void }) {
  const all = rank.length ? rank : catalog.map((c, i) => ({ rank: i + 1, id: c.id, estrategia: '', c1: NaN, c2: NaN, score: NaN, nivel: '' }));
  /* Informes con más de 16 estrategias: la lista muestra las 16 de mayor puntaje y la tabla completa, todas. */
  const rows = all.slice(0, 16);
  const max = Math.max(1, ...rows.map((r) => (isNaN(r.score) ? 0 : r.score)));
  const half = Math.ceil(rows.length / 2);
  const lv = (n: string) => (/^alt/i.test(n) ? 'hi' : /^med/i.test(n) ? 'mid' : 'lo');
  const col = (list: typeof rows) => (
    <ol className="fo-rank">
      {list.map((r) => {
        const q = TW[r.id.slice(0, 2) as K];
        return (
          <li key={r.id} data-lv={lv(r.nivel)} style={{ ['--q' as string]: q?.color }}>
            <em>{r.rank}</em><b>{fmtId(r.id)}</b><span title={nameOf(r.id)}>{nameOf(r.id)}</span>
            {!isNaN(r.score) && <><i style={{ ['--w' as string]: `${(r.score / max) * 100}%` }} /><strong>{r.score}</strong></>}
          </li>
        );
      })}
    </ol>
  );
  return (
    <div className="fo-stack">
      <div className="rs-card fo-wide">
        <div className="fo-cols">{col(rows.slice(0, half))}{col(rows.slice(half))}</div>
      </div>
      <div className="fo-row">
        <p className="fo-hint">Puntaje = impacto (C1) × viabilidad (C2), de 1 a 5 cada uno. {all.length > rows.length ? `Se muestran las ${rows.length} de mayor puntaje de ${all.length}.` : 'Ordenadas de mayor a menor.'}</p>
        <button type="button" className="rs-btn" onClick={open}>Ver tabla completa</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ 4 · Pareto */
function ParetoPanel({ par, plan, nameOf, open }: { par: ParetoRow[]; plan: PlanRow[]; nameOf: (id: string) => string; open: (d: string) => void }) {
  const vit = par.filter((x) => x.vital);
  const cover = vit.length ? vit[vit.length - 1].cum : 0;
  const W = 520, H = 290, L = 30, R = 34, T = 14, B = 26, n = par.length || 1, bw = (W - L - R) / n;
  const maxP = Math.max(10, Math.ceil(Math.max(...par.map((x) => x.pct).filter((x) => !isNaN(x)), 1) / 5) * 5);
  const yL = (v: number) => T + (H - T - B) * (1 - v / maxP), yR = (v: number) => T + (H - T - B) * (1 - v / 100);
  const cx = (i: number) => L + bw * i + bw / 2;
  const line = par.map((x, i) => `${i ? 'L' : 'M'}${cx(i).toFixed(1)} ${yR(x.cum).toFixed(1)}`).join('');
  if (!par.length) return <p className="fo-hint">Este informe no trae la tabla de Pareto.</p>;
  return (
    <div className="fo-stack">
      <div className="fo-pareto">
        <figure className="rs-card fo-chart">
          <figcaption><span className="rs-lbl">Pareto 80/20</span><b>{vit.length} de {par.length} estrategias <em>concentran el {Math.round(cover)}% del puntaje</em></b></figcaption>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${vit.length} estrategias vitales de ${par.length}, ${Math.round(cover)}% del puntaje acumulado`}>
            <defs><linearGradient id="fo-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--accent)" /><stop offset="1" stopColor="var(--c-violet)" /></linearGradient></defs>
            {[0, 50, 100].map((g) => <line key={g} x1={L} x2={W - R} y1={yR(g)} y2={yR(g)} className="fo-grid-l" />)}
            <line x1={L} x2={W - R} y1={yR(80)} y2={yR(80)} className="fo-80" /><text x={W - R + 4} y={yR(80) + 3} className="fo-ax">80%</text>
            {[0, 100].map((g) => <text key={g} x={W - R + 4} y={yR(g) + 3} className="fo-ax">{g}%</text>)}
            {par.map((x, i) => (
              <g key={x.id}>
                <rect x={cx(i) - bw * 0.34} y={yL(isNaN(x.pct) ? 0 : x.pct)} width={bw * 0.68} height={Math.max(1, H - B - yL(isNaN(x.pct) ? 0 : x.pct))} rx="3" className={x.vital ? 'fo-bar v' : 'fo-bar'}><title>{`${fmtId(x.id)} · ${nameOf(x.id)} · ${x.score} pts · acumulado ${x.cum}%`}</title></rect>
                <text x={cx(i)} y={H - 9} textAnchor="middle" className={x.vital ? 'fo-id v' : 'fo-id'}>{x.id}</text>
              </g>
            ))}
            <path d={line} className="fo-line" />
            {par.map((x, i) => <circle key={x.id} cx={cx(i)} cy={yR(x.cum)} r={x.vital ? 3.4 : 2.2} className={x.vital ? 'fo-dot v' : 'fo-dot'} />)}
          </svg>
        </figure>
        <ol className="fo-vitals" aria-label="Estrategias vitales">
          {vit.map((v) => {
            const p = plan.find((x) => x.id === v.id);
            const q = TW[v.id.slice(0, 2) as K];
            return (
              <li key={v.id} className="rs-card" style={{ ['--q' as string]: q?.color }}>
                <em>{v.rank}</em><b>{fmtId(v.id)}</b>
                <span title={nameOf(v.id)}>{nameOf(v.id)}</span>
                <small>{v.score} pts{!isNaN(v.pct) ? ` · ${v.pct}%` : ''}{p ? ` · ${noSup(p.plazo).split(/\s+/)[0]}` : ''}</small>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="fo-row">
        <p className="fo-hint">Las vitales son el 20 % de las estrategias con mayor puntaje: concentran el esfuerzo y los indicadores del tablero.</p>
        <span className="fo-btns"><button type="button" className="rs-btn" onClick={() => open('pareto')}>Tabla de Pareto</button>{plan.length > 0 && <button type="button" className="rs-btn" onClick={() => open('plan')}>Cronograma</button>}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ 5 · cuadrante */
function PosPanel({ active, ix, ex, w, text, calc, nameOf, rank, catalog, cross, open }: {
  active: K; ix: number | null; ex: number | null; w: Record<S, number | null>; text: string; calc: string; nameOf: (id: string) => string;
  rank: StratRank[]; catalog: StratCat[]; cross: Record<K, ReturnType<typeof parseItems>>; open: (d: string) => void;
}) {
  const q = TW[active];
  const hasAxes = ix != null && ex != null;
  const R = Math.max(3, Math.max(Math.abs(ix ?? 0), Math.abs(ex ?? 0)) * 1.5);
  const clamp = (v: number) => Math.min(88, Math.max(12, v));
  const left = hasAxes && (ix !== 0 || ex !== 0) ? clamp(50 + ((ix as number) / R) * 42) : 50 + (active[0] === 'F' ? 1 : -1) * 25;
  const top = hasAxes && (ix !== 0 || ex !== 0) ? clamp(50 - ((ex as number) / R) * 42) : 50 - (active[1] === 'O' ? 1 : -1) * 25;
  const rk = (id: string) => rank.find((r) => r.id === id)?.rank ?? 99;
  const ids = (catalog.length ? catalog.map((c) => c.id) : cross[active].map((c) => c.id.replace('-', ''))).filter((id) => id.startsWith(active)).sort((a, b) => rk(a) - rk(b));
  /* Lectura: primer párrafo propio del dictamen (sin cálculos ni viñetas). */
  const lectura = text.split('\n').map((l) => l.replace(/[*_`]/g, '').trim()).find((l) => l.length > 50 && !/^[-|•#]/.test(l) && !/^eje\s/i.test(l)) ?? '';
  const Axis = ({ title, a, b, la, lb, res, ca, cb }: { title: string; a: number | null; b: number | null; la: string; lb: string; res: number | null; ca: string; cb: string }) => {
    const half = Math.min(50, (Math.abs(res ?? 0) / R) * 50), pos = (res ?? 0) >= 0;
    return (
      <div className="rs-card fo-axis">
        <div><span className="rs-lbl">{title}</span>{res != null && <b style={{ color: pos ? ca : cb }}>{sgn(res)}</b>}</div>
        <div className="fo-bal" role="img" aria-label={res != null ? `${title}: ${sgn(res)}` : title}><i /><u style={pos ? { left: '50%', width: `${half}%`, background: ca } : { right: '50%', width: `${half}%`, background: cb }} /></div>
        <p><span style={{ color: cb }}>← {lb}{b != null ? ` ${b}` : ''}</span><span style={{ color: ca }}>{la}{a != null ? ` ${a}` : ''} →</span></p>
      </div>
    );
  };
  return (
    <div className="fo-pos">
      <figure className="rs-card fo-plot">
        <div className="fo-plane" role="img" aria-label={`Plano: posición ${q.mm}`}>
          {(['DO', 'FO', 'DA', 'FA'] as K[]).map((k) => (
            <div key={k} className={k === active ? 'here' : ''} style={{ ['--q' as string]: TW[k].color }}><b>{k}</b><span>{TW[k].short}</span></div>
          ))}
          <svg aria-hidden="true"><line x1="50%" y1="50%" x2={`${left}%`} y2={`${top}%`} stroke={q.color} strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" /></svg>
          <span className="fo-pin" style={{ left: `${left}%`, top: `${top}%`, ['--q' as string]: q.color }}><i />{hasAxes && <em>{sgn(ix as number)} · {sgn(ex as number)}</em>}</span>
        </div>
        <figcaption><span><i style={{ color: 'var(--c-amber)' }}>← Debilidades</i> · <i style={{ color: 'var(--c-green)' }}>Fortalezas →</i></span><span><i style={{ color: 'var(--c-blue)' }}>↑ Oportunidades</i> · <i style={{ color: 'var(--c-red)' }}>Amenazas ↓</i></span></figcaption>
      </figure>

      <div className="fo-verdict">
        <div className="rs-card fo-quadro" style={{ ['--q' as string]: q.color }}>
          <b className="fo-badge">{active}</b>
          <div><span className="rs-lbl">{q.mm} · postura {q.short.toLowerCase()}</span><h3>{q.posture}</h3></div>
        </div>
        {hasAxes && (
          <div className="fo-axes">
            <Axis title="Eje interno · F − D" a={w.F} b={w.D} la="F" lb="D" res={ix} ca="var(--c-green)" cb="var(--c-amber)" />
            <Axis title="Eje externo · O − A" a={w.O} b={w.A} la="O" lb="A" res={ex} ca="var(--c-blue)" cb="var(--c-red)" />
          </div>
        )}
        {lectura && <p className="fo-lectura">{short(lectura, 260)}</p>}
        <div className="rs-card fo-mine">
          <span className="rs-lbl">Estrategias de este cuadrante · {ids.length}</span>
          <ul>{ids.slice(0, 4).map((id) => <li key={id}><b>{fmtId(id)}</b><span>{nameOf(id)}</span></li>)}</ul>
        </div>
        <div className="fo-btns">{(text || calc) && <button type="button" className="rs-btn" onClick={() => open('dictamen')}>Dictamen y cálculo</button>}<button type="button" className="rs-btn" onClick={() => open('all')}>Matriz cruzada completa</button></div>
      </div>
    </div>
  );
}
