import { TAB_ICON } from './AnnexCard';
import { useMemo, useState, type ReactNode } from 'react';
import type { BrechaLineamiento, BrechasPnt } from '../lib/types';
import { catVar, codeCat } from '../lib/cat';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

/** Pestaña «Brechas PNTD»: alineamiento de la empresa con los objetivos prioritarios de la Política Nacional de Transformación Digital al 2030. */

const SHORT: Record<string, string> = { OP1: 'Acceso digital', OP2: 'Economía digital', OP3: 'Servicios públicos', OP4: 'Talento digital', OP5: 'Seguridad y confianza', OP6: 'Ética e innovación' };
/** El color indica el valor: verde = madurez alta, ámbar = media, rojo = baja, gris = sin evidencia. */
const LEVEL_INK: Record<string, string> = { Alto: 'var(--c-green)', Medio: 'var(--c-amber)', Bajo: 'var(--c-red)', 'Sin evidencia': 'var(--faint)', 'No aplica': 'var(--g-edge)' };
const MAG_INK: Record<string, string> = { Alta: 'var(--c-red)', Media: 'var(--c-amber)', Baja: 'var(--muted)' };
const MAG_ORDER: Record<string, number> = { Alta: 0, Media: 1, Baja: 2 };
const OPC: Record<string, string> = { OP1: 'var(--c-blue)', OP2: 'var(--c-green)', OP3: 'var(--c-violet)', OP4: 'var(--c-amber)', OP5: 'var(--c-red)', OP6: 'var(--c-teal)' };
const opc = (op: string) => OPC[op] ?? 'var(--muted)';
const pct = (v: number | null) => (v === null ? 'n/a' : `${v}%`);
const scoreInk = (v: number | null) => (v === null ? 'var(--faint)' : v >= 67 ? 'var(--c-green)' : v >= 34 ? 'var(--c-amber)' : 'var(--c-red)');
const ICO = TAB_ICON.brechas;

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

type Gap = BrechasPnt['brechas'][number];
const levelPill = (n: string) => <span className="bp-lv" style={{ ['--q' as string]: LEVEL_INK[n] ?? 'var(--faint)' }}>{n}</span>;
const vitalStyle = (v: string) => (/^(FO|FA|DO|DA)\d/i.test(v) ? { ['--q' as string]: catVar(codeCat(v)) } : undefined);
const hasVital = (v = '') => !!v && !/sin (vital|estrategia)/i.test(v);

export function BrechasView({ md, data }: { md: string; data?: BrechasPnt | null }) {
  const [dlg, setDlg] = useState('');
  const [tab, setTab] = useState<'obj' | 'gap'>('obj');
  const [op, setOp] = useState('');
  const [gapSel, setGapSel] = useState<Gap | null>(null);
  const [mag, setMag] = useState('');
  const [showNo, setShowNo] = useState(false);
  const objetivos = data?.objetivos ?? [];
  /* Una tabla cortada deja filas a medias (sin magnitud): no se pintan y se avisa. */
  const incompleta = !!data && (data.brechas.length === 0 || data.brechas.some((b) => !b.magnitud));
  const brechas = useMemo(() => [...(data?.brechas ?? [])].filter((b) => b.magnitud).sort((a, b) => (MAG_ORDER[a.magnitud] ?? 3) - (MAG_ORDER[b.magnitud] ?? 3)), [data]);
  if (!data || objetivos.length < 3) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;

  const r = data.resumen, g = data.cumplimientoGlobal;
  const cur = objetivos.find((o) => o.op === op);
  const weakest = [...objetivos].filter((o) => o.cumplimiento !== null).sort((a, b) => (a.cumplimiento ?? 0) - (b.cumplimiento ?? 0))[0];
  const gapsOf = (o: string) => brechas.filter((b) => b.op === o);
  const word = g === null ? 'sin datos' : g >= 67 ? 'madurez alta' : g >= 34 ? 'madurez media' : 'madurez baja';

  /* radar */
  const n = objetivos.length, cx = 130, cy = 130, R = 88;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, f: number) => [cx + Math.cos(ang(i)) * R * f, cy + Math.sin(ang(i)) * R * f] as const;
  const poly = (f: (i: number) => number) => objetivos.map((_, i) => pt(i, f(i)).join(',')).join(' ');

  const shown = brechas.filter((b) => !mag || b.magnitud === mag);
  const GapCard = ({ b }: { b: Gap }) => (
    <div className="bp-gapcard">
      <div className="bp-tags"><code>{b.id}</code><span className="bp-mag" style={{ ['--q' as string]: MAG_INK[b.magnitud] ?? 'var(--muted)' }}>Magnitud {b.magnitud}</span>{b.op && <code style={{ ['--q' as string]: opc(b.op) }}>{b.op}</code>}{hasVital(b.vital) && <code style={vitalStyle(b.vital)}>{b.vital}</code>}</div>
      <p className="bp-gaptxt">{b.brecha}</p>
      {b.lineamiento && <small>Lineamiento {b.lineamiento}</small>}
      {b.accion && <div className="bp-plan"><span className="rs-lbl">Plan de cierre</span><p>{b.accion}</p></div>}
      {(b.std || b.plazo) && <div className="bp-tags">{b.std && <span className="bp-chip">S/TD: {b.std}</span>}{b.plazo && <span className="bp-chip blue">Plazo: {b.plazo}</span>}</div>}
    </div>
  );

  return (
    <section className="tw-iso rs-glass rs pt bp" aria-label="Brechas frente a la Política Nacional de Transformación Digital">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Brechas frente a la PNTD 2030</h2><p>Aplican {r.aplicables} de {r.lineamientos} lineamientos{weakest ? ` · punto más débil: ${weakest.op} ${SHORT[weakest.op] ?? weakest.nombre} (${pct(weakest.cumplimiento)})` : ''}</p></div>
        <div className="pt-actions"><button type="button" className="rs-btn" onClick={() => setDlg('mat')}>Matrices completas</button></div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side bp-side" aria-label="Cumplimiento por objetivo">
          <div className="bp-score" style={{ ['--q' as string]: scoreInk(g) }}>
            <span className="rs-lbl">Alineamiento global</span>
            <b>{pct(g)}</b><small>{word}</small>
          </div>
          <svg viewBox="0 0 260 260" className="pt-radar" role="img" aria-label="Cumplimiento por objetivo prioritario">
            {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={poly(() => f)} style={{ stroke: 'var(--radar-line)', fill: f === 1 ? 'var(--radar-bg)' : 'none' }} strokeWidth="1" strokeDasharray={f === 1 ? undefined : '3 3'} />)}
            {objetivos.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} style={{ stroke: 'var(--radar-line)' }} />; })}
            <polygon points={poly((i) => (objetivos[i].cumplimiento ?? 0) / 100)} fill="var(--accent)" fillOpacity={0.24} stroke="var(--accent)" strokeWidth="2.2" strokeLinejoin="round" />
            {objetivos.map((o, i) => { const [x, y] = pt(i, (o.cumplimiento ?? 0) / 100), [lx, ly] = pt(i, 1.22), on = op === o.op; return (
              <g key={o.op} className="pt-vertex" role="button" tabIndex={0} aria-label={`${o.op}: ver detalle`} onClick={() => setOp(o.op)} onKeyDown={(e) => e.key === 'Enter' && setOp(o.op)}>
                <circle cx={x} cy={y} r={on ? 6.5 : 4.5} fill={o.cumplimiento === null ? 'var(--bg)' : opc(o.op)} stroke={opc(o.op)} strokeWidth="2" />
                <text x={lx} y={ly - 2} textAnchor="middle" fontSize="10.5" fontWeight="700" style={{ fill: opc(o.op) }}>{o.op}</text>
                <text x={lx} y={ly + 10} textAnchor="middle" fontSize="9.5" style={{ fill: 'var(--muted)' }}>{pct(o.cumplimiento)}</text>
              </g>); })}
          </svg>
          <div className="bp-mags" role="group" aria-label="Brechas por magnitud">
            {([['Alta', r.brechasAlta], ['Media', r.brechasMedia], ['Baja', r.brechasBaja]] as const).map(([m, k]) => (
              <button key={m} type="button" onClick={() => { setMag(m); setTab('gap'); }} style={{ ['--q' as string]: MAG_INK[m] }}><b>{k}</b><span>{m}</span></button>))}
          </div>
        </aside>

        <div className="pt-detail">
          <div className="pt-tabs" role="tablist" aria-label="Vistas">
            <button type="button" role="tab" aria-selected={tab === 'obj'} className={tab === 'obj' ? 'on' : ''} onClick={() => setTab('obj')}>Objetivos <em>{objetivos.length}</em></button>
            <button type="button" role="tab" aria-selected={tab === 'gap'} className={tab === 'gap' ? 'on' : ''} onClick={() => setTab('gap')}>Brechas y plan <em>{brechas.length}</em></button>
          </div>

          {tab === 'obj' && (
            <ul className="rs-card bp-obj" key="obj">
              {objetivos.map((o) => { const k = gapsOf(o.op), weak = weakest?.cumplimiento === o.cumplimiento && o.cumplimiento !== null; return (
                <li key={o.op}>
                  <button type="button" className={weak ? 'weak' : ''} onClick={() => setOp(o.op)} style={{ ['--q' as string]: opc(o.op) }}>
                    <code>{o.op}</code>
                    <span className="bp-name"><b>{SHORT[o.op] ?? o.nombre}</b>
                      <span className="bp-heat" aria-label={`Lineamientos de ${o.op}`}>{o.detalle.map((l) => <i key={l.codigo} title={`${l.codigo} · ${l.nombre} · ${l.aplica ? l.nivel : 'No aplica'}`} style={{ background: l.aplica ? LEVEL_INK[l.nivel] : 'transparent', border: l.aplica ? 0 : '1.5px dashed var(--g-edge)' }} />)}</span></span>
                    <i className="bp-bar"><s style={{ width: `${o.cumplimiento ?? 0}%` }} /></i>
                    {k.length > 0 ? <em className={k.some((x) => x.magnitud === 'Alta') ? 'hi' : ''}>{k.length} {k.length === 1 ? 'brecha' : 'brechas'}</em> : <em className="none" />}
                    <strong style={{ color: scoreInk(o.cumplimiento) }}>{pct(o.cumplimiento)}</strong>
                  </button>
                </li>); })}
              <li className="bp-legend">Cada cuadro es un lineamiento: verde Alto, ámbar Medio, rojo Bajo, gris sin evidencia, punteado no aplica.</li>
            </ul>
          )}

          {tab === 'gap' && (
            <div className="rs-card bp-gaps" key="gap">
              {incompleta && <p className="bp-warn" role="status">La matriz de brechas llegó {data.brechas.length === 0 ? 'vacía' : 'cortada'}{brechas.length ? ': faltan brechas por mostrar' : ''}. Usa «Regenerar» para completarla.</p>}
              <div className="bp-filter" role="group" aria-label="Filtrar por magnitud">
                {([['', 'Todas'], ['Alta', 'Alta'], ['Media', 'Media'], ['Baja', 'Baja']] as const).map(([k, l]) => <button key={k || 'all'} type="button" aria-pressed={mag === k} onClick={() => setMag(k)}>{l}</button>)}
              </div>
              <ul>
                {shown.slice(0, 5).map((b) => (
                  <li key={b.id + b.lineamiento}>
                    <button type="button" onClick={() => setGapSel(b)} style={{ ['--q' as string]: MAG_INK[b.magnitud] ?? 'var(--muted)' }}>
                      <i />
                      <span title={b.brecha}>{b.brecha}</span>
                      {b.op && <code style={{ ['--q' as string]: opc(b.op) }}>{b.op}</code>}
                      {hasVital(b.vital) && <code style={vitalStyle(b.vital)}>{b.vital}</code>}
                    </button>
                  </li>))}
                {!shown.length && <li className="bp-empty">{brechas.length ? 'Ninguna brecha con esa magnitud.' : 'No hay brechas que listar.'}</li>}
              </ul>
              {shown.length > 5 && <button type="button" className="em-more" onClick={() => setDlg('gaps')}>Ver las {shown.length} brechas →</button>}
            </div>
          )}
        </div>
      </div>

      {cur && (
        <Dlg title={`${cur.op} · ${cur.nombre}`} width="52rem" onClose={() => { setOp(''); setShowNo(false); }}>
          <p className="fo-vec">{cur.aplicables} de {cur.lineamientos} lineamientos aplican a la empresa · cumplimiento <b style={{ color: scoreInk(cur.cumplimiento) }}>{pct(cur.cumplimiento)}</b></p>
          {cur.detalle.length === 0 && <p className="fo-note">El analista no evaluó lineamientos de este objetivo.</p>}
          <ul className="bp-lines">
            {cur.detalle.filter((l: BrechaLineamiento) => l.aplica).map((l: BrechaLineamiento) => (
              <li key={l.codigo} style={{ ['--q' as string]: opc(cur.op) }}>
                <div className="bp-tags"><code>{l.codigo}</code>{levelPill(l.nivel)}<span className="bp-lvbar" style={{ ['--q' as string]: LEVEL_INK[l.nivel] }}>{[1, 2, 3].map((k) => <i key={k} className={l.puntaje !== null && l.puntaje >= k ? 'f' : ''} />)}</span></div>
                <b>{l.nombre}</b>
                {l.situacion && <p>{l.situacion}</p>}
              </li>))}
          </ul>
          {cur.detalle.some((l) => !l.aplica) && (
            <div className="fo-btns"><button type="button" className="rs-btn" onClick={() => setShowNo((v) => !v)}>{showNo ? 'Ocultar' : 'Ver'} los {cur.detalle.filter((l) => !l.aplica).length} que no aplican</button></div>)}
          {showNo && <ul className="bp-no">{cur.detalle.filter((l) => !l.aplica).map((l) => <li key={l.codigo}><code>{l.codigo}</code> {l.nombre}</li>)}</ul>}
        </Dlg>
      )}
      {gapSel && <Dlg title="Brecha y plan de cierre" width="44rem" onClose={() => setGapSel(null)}><GapCard b={gapSel} /></Dlg>}
      {dlg === 'gaps' && (
        <Dlg title={`Brechas y plan de cierre · ${shown.length}`} width="52rem" onClose={() => setDlg('')}>
          <div className="bp-filter" role="group" aria-label="Filtrar por magnitud">
            {([['', 'Todas'], ['Alta', 'Alta'], ['Media', 'Media'], ['Baja', 'Baja']] as const).map(([k, l]) => <button key={k || 'all'} type="button" aria-pressed={mag === k} onClick={() => setMag(k)}>{l}</button>)}
          </div>
          <div className="bp-all">{shown.map((b) => <GapCard key={b.id + b.lineamiento} b={b} />)}</div>
        </Dlg>
      )}
      {dlg === 'mat' && <Dlg title="Matrices de brechas PNTD" width="72rem" onClose={() => setDlg('')}><div className="md"><ReportBody md={md} /></div></Dlg>}
    </section>
  );
}
