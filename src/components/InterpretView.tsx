import { TAB_ICON } from './AnnexCard';
import { useMemo, useState, type ReactNode } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { parseInterp, type Interp, type Rec } from '../lib/interp';
import { splitQuadrants } from '../lib/quadrants';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

/** Pestaña «Interpretación estratégica»: la lectura de alta dirección (cuadrante, estrategia general, recomendaciones y rigor cuantitativo). */

type K = 'FO' | 'FA' | 'DO' | 'DA';
const Q: Record<K, { mm: string; kind: string; sim: string; color: string; desc: string }> = {
  FO: { mm: 'Maxi-Maxi', kind: 'Ofensivas', sim: 'ofensiva', color: 'var(--c-green)', desc: 'Aprovechar fortalezas y oportunidades para crecer y diferenciarse.' },
  FA: { mm: 'Maxi-Mini', kind: 'Defensivas', sim: 'defensiva', color: 'var(--c-blue)', desc: 'Usar fortalezas para neutralizar amenazas y proteger la posición.' },
  DO: { mm: 'Mini-Maxi', kind: 'Adaptativas', sim: 'adaptativa', color: 'var(--c-amber)', desc: 'Corregir debilidades para capturar oportunidades.' },
  DA: { mm: 'Mini-Mini', kind: 'Supervivencia', sim: 'de supervivencia', color: 'var(--c-red)', desc: 'Reducir debilidades y mitigar amenazas para minimizar el daño.' },
};
const KS: K[] = ['FO', 'FA', 'DO', 'DA'];
const MM: [RegExp, K][] = [[/maxi-maxi/i, 'FO'], [/maxi-mini/i, 'FA'], [/mini-maxi/i, 'DO'], [/mini-mini/i, 'DA']];
const ICO = TAB_ICON.interp;
const sg = (n: number) => (n > 0 ? `+${n.toFixed(1)}` : n.toFixed(1));
/** Cuadrante por signo de los ejes; con un eje en 0 (empate) se usa el que el analista asignó por desempate. */
const quadOf = (i: number, e: number, tie?: K): K => ((i === 0 || e === 0) && tie ? tie : i > 0 ? (e > 0 ? 'FO' : 'FA') : e > 0 ? 'DO' : 'DA');
const short = (t: string) => (t.length > 60 ? `${t.slice(0, 58).replace(/\s+\S*$/, '')}…` : t);
const cInk = (c: string) => (codeCat(c) ? catVar(codeCat(c)) : 'var(--accent)');

/** Resalta códigos FODA, BCG y Pareto en el texto original. */
function Rich({ t }: { t: string }) {
  return <>{t.split(/(\b(?:[A-Z]{2}\d|BCG|Pareto|MPC|vitales?)\b)/g).map((x, i) => (/^(?:[A-Z]{2}\d|BCG|Pareto|MPC|vitales?)$/.test(x) ? (codeCat(x) ? <span key={i} className="cchip" data-c={codeCat(x)!}>{x}</span> : <b key={i}>{x}</b>) : <span key={i}>{x}</span>))}</>;
}
function Dlg({ title, width = '48rem', onClose, children }: { title: string; width?: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogBox label={title} width={width} onClose={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialog-h"><b>{title}</b><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>
        <div className="pt-dialog-b">{children}</div>
      </div>
    </DialogBox>
  );
}

export function InterpretView({ md, extra }: { md: string; extra?: string }) {
  const p = useMemo(() => parseInterp(md), [md]);
  if (!p || (!p.statement && !p.recs.length)) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;
  return <Inner md={md} extra={extra} p={p} />;
}

type Tab = 'syn' | 'recs' | 'tows' | 'rigor';
function Inner({ md, extra, p }: { md: string; extra?: string; p: Interp }) {
  const [tab, setTab] = useState<Tab>('syn');
  const [dlg, setDlg] = useState('');
  const [rec, setRec] = useState<Rec | null>(null);
  const [read, setRead] = useState<[string, string] | null>(null);
  const baseI = p.ix ?? 0, baseE = p.ex ?? 0;
  const [pos, setPos] = useState<[number, number]>([baseI, baseE]);
  const stated = MM.find(([re]) => re.test(p.quadText))?.[1];
  const active = quadOf(pos[0], pos[1], stated), q = Q[active];
  const changed = active !== quadOf(baseI, baseE, stated);

  const names = useMemo(() => {
    const out: Record<string, string> = {};
    const cat = splitQuadrants(extra ?? '').find((x) => x.type === 'strat') as { catalog: { id: string; estrategia: string }[] } | undefined;
    cat?.catalog.forEach((c) => { out[c.id] = short(c.estrategia.split(/:\s|\saprovechando|\smediante/)[0]); });
    [...md.matchAll(/^\s*-\s*([A-Z]{2}\d):\s*(.+)$/gm)].forEach((m) => { out[m[1]] = m[2].trim(); });
    return out;
  }, [md, extra]);
  const rows = useMemo(() => { const o: Record<string, { tipo: string; ej: string[] }> = {}; [...md.matchAll(/^\|\s*\**\s*(?:Maxi|Mini)-(?:Maxi|Mini)\s*\(([A-Z]{2})\)\s*\**\s*\|\s*([^|]*)\|[^|]*\|\s*([^|]*)\|/gm)].forEach((m) => { o[m[1]] = { tipo: m[2].trim(), ej: m[3].match(/[A-Z]{2}\d/g) ?? [] }; }); return o; }, [md]);
  const ids = (k: K) => rows[k]?.ej ?? [1, 2, 3].map((n) => `${k}${n}`);
  const vital = Object.keys(p.impacts);
  const adv = p.cpm.main != null && p.cpm.rival != null ? p.cpm.main - p.cpm.rival : null;
  const reading = ([['Cuadrante', p.quadText], ['Posición competitiva', p.cpmText], ['Portafolio de negocio', p.bcgText], ['Brechas de política digital', p.brechasText]] as const).filter((x) => x[1]);
  const facts = ([['Licencia SUNEDU', p.facts.licencia && `${p.facts.licencia} años`], ['Estructura académica', p.facts.facultades && `${p.facts.facultades} facultades`], ['Planta docente', p.facts.docentes], ['Entorno regional', p.facts.pbi]] as const).filter((x) => x[1]);
  const sub = [`Cuadrante ${q.mm} (${active})`, vital.length && `${vital.length} estrategias vitales`, p.recs.length && `${p.recs.length} recomendaciones`].filter(Boolean).join(' · ');
  const tabs: [Tab, string, number | null][] = [['syn', 'Estrategia', null], ['recs', 'Recomendaciones', p.recs.length || null], ['tows', 'Matriz TOWS', null], ['rigor', 'Rigor', null]];

  const Gauge = ({ title, a, b, la, lb, res, ca, cb }: { title: string; a: number | null; b: number | null; la: string; lb: string; res: number | null; ca: string; cb: string }) => {
    const half = Math.min(50, (Math.abs(res ?? 0) / Math.max(1, Math.abs(res ?? 0) * 1.4, 5)) * 50), up = (res ?? 0) >= 0;
    return (
      <div className="ip-gauge">
        <div><span className="rs-lbl">{title}</span>{res != null && <b style={{ color: up ? ca : cb }}>{sg(res)}</b>}</div>
        <i className="ip-gbar"><u />{res != null && <s style={up ? { left: '50%', width: `${half}%`, background: ca } : { right: '50%', width: `${half}%`, background: cb }} />}</i>
        <p><span style={{ color: cb }}>← {lb}{b != null ? ` · ${b}` : ''}</span><span style={{ color: ca }}>{la}{a != null ? ` · ${a}` : ''} →</span></p>
        {a != null && b != null && <small>{la} {a} − {lb} {b} = <b>{a - b}</b></small>}
      </div>
    );
  };

  return (
    <section className="tw-iso rs-glass rs pt ip" aria-label="Interpretación estratégica">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Interpretación estratégica</h2><p>{sub}</p></div>
        <div className="pt-actions">
          <button type="button" className="rs-btn" onClick={() => setDlg('sim')}>Simulador</button>
          <button type="button" className="rs-btn" onClick={() => download('interpretacion-estrategica.md', md.trim() + '\n')}>Descargar</button>
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side ip-side" aria-label="Indicadores clave">
          <button type="button" className="ip-quad" style={{ ['--q' as string]: q.color }} onClick={() => setTab('tows')} title="Ver la matriz TOWS">
            <i className="ip-mini" aria-hidden="true">{(['DO', 'FO', 'DA', 'FA'] as K[]).map((k) => <s key={k} className={k === active ? 'on' : ''} style={{ ['--k' as string]: Q[k].color }}>{k}</s>)}</i>
            <span><span className="rs-lbl">Cuadrante</span><b>{q.mm}</b><small>Postura {q.sim} · {sg(pos[0])} / {sg(pos[1])}</small></span>
          </button>
          {changed && <p className="ip-warn" role="status">Simulación distinta del análisis base. <button type="button" onClick={() => setPos([baseI, baseE])}>Restablecer</button></p>}
          {p.cpm.main != null && (
            <div className="ip-mpc">
              <span className="rs-lbl">Posición competitiva</span>
              <div><b style={{ color: adv == null ? 'var(--accent)' : adv > 0 ? 'var(--c-green)' : 'var(--c-red)' }}>{p.cpm.main.toFixed(2)}</b><small>/ 4</small>{adv != null && <em style={{ ['--q' as string]: adv > 0 ? 'var(--c-green)' : 'var(--c-red)' }}>{adv > 0 ? 'Ventaja' : adv < 0 ? 'Desventaja' : 'Empate'} {adv > 0 ? '+' : ''}{adv.toFixed(2)}</em>}</div>
              <i className="ip-bar"><s style={{ width: `${(p.cpm.main / 4) * 100}%` }} />{p.cpm.rival != null && <u style={{ left: `${(p.cpm.rival / 4) * 100}%` }} title={`Rival ${p.cpm.rival.toFixed(2)}`} />}</i>
              {p.cpm.rival != null && <small>La marca vertical es el rival ({p.cpm.rival.toFixed(2)})</small>}
            </div>
          )}
          {vital.length > 0 && (
            <div className="ip-vit">
              <span className="rs-lbl">{vital.length} estrategias vitales</span>
              <ul>{vital.map((v) => <li key={v}><span className="cchip" data-c={codeCat(v) ?? undefined}>{v}</span><i className="ip-bar"><s style={{ width: `${Math.min(100, p.impacts[v] * 2)}%`, background: cInk(v) }} /></i><b>{p.impacts[v]}%</b></li>)}</ul>
            </div>
          )}
        </aside>

        <div className="pt-detail">
          <div className="pt-tabs" role="tablist" aria-label="Vistas">
            {tabs.map(([id, label, n]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}{n !== null && <> <em>{n}</em></>}</button>)}
          </div>

          {tab === 'syn' && (
            <div className="rs-card ip-syn" key="syn">
              {p.statement && (
                <div className="ip-st">
                  <span className="rs-lbl">Declaración de estrategia general</span>
                  {p.statementTitle && <h3>{p.statementTitle}</h3>}
                  <p><Rich t={p.statement} /></p>
                  <button type="button" className="em-more" onClick={() => setDlg('st')}>Leer declaración completa →</button>
                </div>
              )}
              {reading.length > 0 && (
                <ul className="ip-read">{reading.map(([l, v]) => <li key={l}><button type="button" onClick={() => setRead([l, v])}><span className="rs-lbl">{l}</span><span>{v.replace(/\*\*/g, '')}</span></button></li>)}</ul>
              )}
            </div>
          )}

          {tab === 'recs' && (
            <ul className="rs-card sd-rows ip-recs" key="recs">
              {p.recs.length === 0 && <li className="bp-empty">El informe no trae recomendaciones.</li>}
              {p.recs.map((r) => (
                <li key={r.n}><button type="button" onClick={() => setRec(r)} style={{ ['--q' as string]: cInk(r.codes[0] ?? '') }}>
                  <i className="ip-n">{r.n}</i>
                  <span className="sd-txt"><b title={r.title}>{r.title}</b><small>{[r.period, r.impact != null && `Impacto ${r.impact}%`].filter(Boolean).join(' · ') || r.codes.join(', ')}</small></span>
                  <span className="ip-codes">{r.codes.slice(0, 2).map((c) => <span key={c} className="cchip" data-c={codeCat(c) ?? undefined}>{c}</span>)}</span>
                </button></li>))}
            </ul>
          )}

          {tab === 'tows' && (
            <div className="ip-tows" key="tows">
              {KS.map((k) => { const c = Q[k], on = k === active; return (
                <section key={k} className={`rs-card${on ? ' on' : ''}`} style={{ ['--q' as string]: c.color }} aria-label={`${c.mm} (${k})`}>
                  <header><span className="ip-k">{k}</span><div><b>{c.mm}</b><small>{rows[k]?.tipo || c.kind}</small></div>{on && <em>Posición actual</em>}</header>
                  <ul>{ids(k).map((id) => <li key={id}><span className="cchip" data-c={codeCat(id) ?? undefined}>{id}</span><span title={names[id]}>{names[id] ?? '—'}</span>{vital.includes(id) && <em>vital</em>}</li>)}</ul>
                </section>); })}
            </div>
          )}

          {tab === 'rigor' && (
            <div className="rs-card ip-rigor" key="rigor">
              <Gauge title="Eje interno · fortalezas − debilidades" a={p.sums.F} b={p.sums.D} la="Fortalezas" lb="Debilidades" res={p.ix} ca="var(--c-green)" cb="var(--c-amber)" />
              <Gauge title="Eje externo · oportunidades − amenazas" a={p.sums.O} b={p.sums.A} la="Oportunidades" lb="Amenazas" res={p.ex} ca="var(--c-blue)" cb="var(--c-red)" />
              {p.ix != null && p.ex != null && (
                <div className="ip-final" style={{ ['--q' as string]: Q[quadOf(p.ix, p.ex, stated)].color }}>
                  <span className="ip-k">{quadOf(p.ix, p.ex, stated)}</span>
                  <div><span className="rs-lbl">Coordenadas finales</span><b>(X: {sg(p.ix)}, Y: {sg(p.ex)})</b><small>Cuadrante {Q[quadOf(p.ix, p.ex, stated)].mm}</small></div>
                  <button type="button" className="rs-btn" onClick={() => setDlg('sim')}>Probar otros valores</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {rec && (
        <Dlg title={`${rec.n}. ${rec.title}`} onClose={() => setRec(null)}>
          <div className="ip-tags">{rec.codes.map((c) => <span key={c} className="cchip" data-c={codeCat(c) ?? undefined}>{c}</span>)}{rec.period && <span className="bp-chip">{rec.period}</span>}{rec.impact != null && <span className="bp-chip">Impacto {rec.impact}%</span>}</div>
          <p className="ip-body"><Rich t={rec.body.replace(/\s*Hito:.*$/i, '').replace(/\s*Objetivo:.*$/i, '')} /></p>
          {rec.goal && <div className="ip-box g"><span className="rs-lbl">Objetivo</span><p>{rec.goal}</p></div>}
          {rec.hito && <div className="ip-box a"><span className="rs-lbl">Hito</span><p>{rec.hito}</p></div>}
        </Dlg>
      )}
      {read && <Dlg title={read[0]} onClose={() => setRead(null)}><p className="ip-body"><Rich t={read[1].replace(/\*\*/g, '')} /></p></Dlg>}
      {dlg === 'st' && (
        <Dlg title="Declaración de estrategia general" width="52rem" onClose={() => setDlg('')}>
          {p.statementTitle && <h3 className="ip-h3">{p.statementTitle}</h3>}
          <p className="ip-body"><Rich t={p.statement} /></p>
          {facts.length > 0 && <div className="ip-facts">{facts.map(([l, v]) => <div key={l}><span className="rs-lbl">{l}</span><b>{v}</b></div>)}</div>}
        </Dlg>)}
      {dlg === 'sim' && (
        <Dlg title="Simulador de sensibilidad" width="44rem" onClose={() => setDlg('')}>
          <p className="fo-vec">Mueve los ejes y mira en qué cuadrante caería la empresa; el panel se actualiza al instante.</p>
          {([['Eje interno (fortalezas − debilidades)', 0, 'var(--c-green)'], ['Eje externo (oportunidades − amenazas)', 1, 'var(--c-blue)']] as const).map(([l, i, c]) => (
            <label key={l} className="ip-range"><span><span>{l}</span><b style={{ color: c }}>{sg(pos[i])}</b></span>
              <input type="range" min={-5} max={5} step={0.5} value={pos[i]} onChange={(e) => setPos((d) => (i === 0 ? [+e.target.value, d[1]] : [d[0], +e.target.value]))} style={{ accentColor: c }} /></label>))}
          <div className="ip-final" style={{ ['--q' as string]: q.color }}>
            <span className="ip-k">{active}</span>
            <div><span className="rs-lbl">Resultado</span><b>{q.mm} · postura {q.sim}</b>{changed && <small>Distinto del análisis base</small>}</div>
            <button type="button" className="rs-btn" onClick={() => setPos([baseI, baseE])}>Restablecer ({sg(baseI)}, {sg(baseE)})</button>
          </div>
        </Dlg>)}
    </section>
  );
}
