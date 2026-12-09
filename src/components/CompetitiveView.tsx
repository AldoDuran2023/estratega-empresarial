import { TAB_ICON } from './AnnexCard';
import { useMemo, useState, type ReactNode } from 'react';
import { classifyNotes, parseCpm, parseReading } from '../lib/competitive';
import { download } from '../lib/utils';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

/* La empresa usa el acento; cada rival, un color distinto (el sector, gris). */
/* Tonos bien separados entre sí y de la empresa (lavanda): ámbar, turquesa, coral, verde, magenta. */
const RIVAL = ['var(--c-amber)', 'var(--c-teal)', 'var(--c-red)', 'var(--c-green)', 'var(--c-violet)'];
const DASH = [undefined, '7 4', '2 4', '10 3 2 3', '5 5'];
const mix = (c: string, n = 16) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const ICO = TAB_ICON.competitivo;
const f2 = (n: number) => (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? n.toFixed(2) : n.toFixed(3));
const isSector = (n: string) => /sector|promedio|industria/i.test(n);
/** Nombre del factor sin citas APA ni marcas de supuesto. */
const tidy = (t: string) => t.replace(/\((?:[^()]*\d{4}[^()]*)\)/g, '').replace(/\[Supuesto[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim();
const MAX = 4;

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

export function CompetitiveView({ md }: { md: string }) {
  const cpm = useMemo(() => parseCpm(md), [md]);
  if (!cpm) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;
  return <Inner cpm={cpm} />;
}

function Inner({ cpm }: { cpm: NonNullable<ReturnType<typeof parseCpm>> }) {
  const { entities, factors } = cpm;
  const read = useMemo(() => { const r = parseReading(cpm.post), n = classifyNotes(cpm.notes); return { ...r, adv: r.adv.length ? r.adv : n.adv, gap: r.gap.length ? r.gap : n.gap }; }, [cpm.post, cpm.notes]);
  const [on, setOn] = useState<boolean[]>(() => entities.map(() => true));
  const [hover, setHover] = useState(-1);
  const [sim, setSim] = useState<number[]>([]);
  const [tab, setTab] = useState<'fac' | 'read'>('fac');
  const [dlg, setDlg] = useState('');

  /* Calificación efectiva de la empresa (índice 0): con el simulador, los factores elegidos suben a 4. */
  const rate = (f: (typeof factors)[number], j: number, i: number) => (j === 0 && sim.includes(i) ? MAX : f.ratings[j]);
  const totals = entities.map((_, j) => (j === 0 && sim.length ? factors.reduce((s, f, i) => s + f.weight * rate(f, 0, i), 0) : cpm.totals[j]));
  const base = cpm.totals[0];
  const others = entities.map((_, j) => j).filter((j) => j > 0);
  const bestRival = (f: (typeof factors)[number]) => (others.length ? Math.max(...others.map((j) => f.ratings[j])) : f.ratings[0]);
  const avgOthers = (f: (typeof factors)[number]) => (others.length ? others.reduce((s, j) => s + f.ratings[j], 0) / others.length : f.ratings[0]);
  const status = factors.map((f, i) => { const r = rate(f, 0, i), a = avgOthers(f); return r > a + 0.01 ? 'ventaja' : r < a - 0.01 ? 'brecha' : 'paridad'; });
  const count = (k: string) => status.filter((s) => s === k).length;
  const gaps = factors.map((f, i) => ({ f, i, pot: f.weight * (MAX - f.ratings[0]) })).filter((x) => x.f.ratings[0] < Math.max(...others.map((j) => x.f.ratings[j]), 0) || (x.f.ratings[0] < MAX && status[x.i] === 'brecha')).sort((a, b) => b.pot - a.pot);
  const target = base + gaps.reduce((s, g) => s + g.pot, 0);
  const order = entities.map((_, j) => j).sort((a, b) => totals[b] - totals[a]);
  const rivalTop = others.length ? Math.max(...others.map((k) => totals[k])) : totals[0];
  const lead = totals[0] - rivalTop;

  const sectorIdx = entities.findIndex(isSector);
  let ri = 0;
  const COLORS = entities.map((_, j) => (j === 0 ? 'var(--accent)' : j === sectorIdx ? 'var(--faint)' : RIVAL[ri++ % RIVAL.length]));
  const stCol: Record<string, string> = { ventaja: 'var(--c-green)', paridad: 'var(--c-amber)', brecha: 'var(--c-red)' };
  const stTxt: Record<string, string> = { ventaja: 'Liderazgo', paridad: 'Paridad', brecha: 'Brecha' };

  /* radar: vértices numerados; el nombre de cada factor está en la lista */
  const n = factors.length, cx = 130, cy = 130, R = 92;
  const ang = (i: number) => (-90 + (360 / n) * i) * (Math.PI / 180);
  const pt = (i: number, v: number) => [cx + R * (v / MAX) * Math.cos(ang(i)), cy + R * (v / MAX) * Math.sin(ang(i))];
  const poly = (j: number) => factors.map((f, i) => pt(i, rate(f, j, i)).join(',')).join(' ');

  const pos = read.pos[0]?.replace(/^\*{0,2}[^:*]{2,40}:\*{0,2}\s*/, '').replace(/\*\*/g, '');
  const posShort = pos ? (pos.length > 110 ? pos.slice(0, 108).replace(/\s+\S*$/, '') + '…' : pos) : 'Calificación de 1 (debilidad mayor) a 4 (fortaleza mayor), ponderada por el peso de cada factor.';

  const exportMd = () => download('perfil-competitivo.md', `## Perfil competitivo\n\n| Factor | Peso | ${entities.join(' | ')} |\n|---|---|${entities.map(() => '---').join('|')}|\n${factors.map((f) => `| ${f.name} | ${Math.round(f.weight * 100)}% | ${f.ratings.map((r, j) => `${r} / ${f2(f.scores[j] || f.weight * r)}`).join(' | ')} |`).join('\n')}\n| **Total** | 100% | ${cpm.totals.map(f2).join(' | ')} |\n\n${cpm.post}\n`);

  /* Cada viñeta del analista puede traer varias ideas separadas por «;» y un rótulo inicial («Ventajas competitivas:»). */
  const pieces = (xs: string[]) => xs.flatMap((t) => t.replace(/^\s*\*{0,2}(?:ventajas?(?: competitivas?)?|brechas?(?: cr[ií]ticas?)?|fortalezas?|debilidades?)\s*:\s*\*{0,2}\s*/i, '').split(/;\s+(?![^()]*\))/)).map((t) => t.replace(/\.\s*$/, '').trim()).filter((t) => t.length > 3).map((t) => t[0].toUpperCase() + t.slice(1));
  const adv = pieces(read.adv.length ? read.adv : factors.filter((_, i) => status[i] === 'ventaja').map((f) => tidy(f.name)));
  const gapT = pieces(read.gap.length ? read.gap : gaps.map((g) => tidy(g.f.name)));

  return (
    <section className="tw-iso rs-glass rs pt cp" aria-label="Perfil competitivo">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Perfil competitivo</h2><p title={pos}>{posShort}</p></div>
        <div className="pt-actions">
          {cpm.pre && <button type="button" className="rs-btn" onClick={() => setDlg('met')}>Metodología</button>}
          <button type="button" className="rs-btn" onClick={() => setDlg('tabla')}>Matriz completa</button>
          <button type="button" className="rs-btn cp-sim" onClick={() => { if (!sim.length && gaps[0]) setSim([gaps[0].i]); setDlg('sim'); }}>Simulador</button>
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side" aria-label="Radar de capacidades">
          <span className="rs-lbl">Radar de capacidades · 1 a {MAX}</span>
          <svg viewBox="0 0 260 260" className="pt-radar" role="img" aria-label="Radar de calificaciones por factor">
            {[1, 2, 3, 4].map((l) => <polygon key={l} points={factors.map((_, i) => pt(i, l).join(',')).join(' ')} style={{ stroke: 'var(--radar-line)', fill: l === MAX ? 'var(--radar-bg)' : 'none' }} strokeWidth="1" />)}
            {factors.map((_, i) => { const [x, y] = pt(i, MAX), [lx, ly] = pt(i, MAX + 0.55), hot = hover === i; return (
              <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)}>
                <line x1={cx} y1={cy} x2={x} y2={y} style={{ stroke: 'var(--radar-line)' }} strokeWidth={hot ? 2 : 1} />
                <circle cx={lx} cy={ly} r="9" style={{ fill: hot ? 'var(--accent)' : 'var(--g-fill-3)' }} />
                <text x={lx} y={ly} fontSize="10.5" fontWeight="700" textAnchor="middle" dominantBaseline="central" style={{ fill: hot ? 'var(--accent-ink)' : 'var(--muted)' }}>{i + 1}</text>
              </g>); })}
            {[...entities.keys()].reverse().map((j) => on[j] && (
              <polygon key={j} points={poly(j)} fill={COLORS[j]} fillOpacity={j === 0 ? 0.24 : j === sectorIdx ? 0 : 0.1} stroke={COLORS[j]} strokeWidth={j === 0 ? 2.8 : 2.2} strokeDasharray={j === sectorIdx && j > 0 ? '4 4' : j === 0 ? undefined : DASH[(j - 1) % DASH.length]} strokeLinejoin="round" />))}
            {on[0] && factors.map((f, i) => { const [x, y] = pt(i, rate(f, 0, i)); return <circle key={i} cx={x} cy={y} r={hover === i ? 5.5 : 3.8} fill={status[i] === 'brecha' ? 'var(--c-red)' : 'var(--c-green)'} style={{ stroke: 'var(--bg)' }} strokeWidth="1.5" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)} />; })}
          </svg>
          <div className="cp-legend" role="group" aria-label="Capas del radar">
            {entities.map((e, j) => <button key={e} type="button" aria-pressed={on[j]} onClick={() => setOn((o) => o.map((v, k) => (k === j ? !v : v)))} title={e}><i style={{ background: COLORS[j] }} />{e}</button>)}
          </div>
        </aside>

        <div className="pt-detail">
          <div className="rs-card cp-score" aria-label="Puntaje total">
            <div className="cp-score-h"><span className="rs-lbl">Puntaje ponderado · máx. {f2(MAX)}</span>
              <em style={{ color: lead >= 0 ? 'var(--c-green)' : 'var(--c-red)' }}>{entities[0]} {lead >= 0 ? 'lidera por' : 'va atrás por'} {f2(Math.abs(lead))}</em></div>
            <ol>
              {order.map((j) => (
                <li key={j} className={j === 0 ? 'me' : ''}>
                  <span title={entities[j]}>{entities[j]}</span>
                  <i style={{ ['--w' as string]: `${(totals[j] / MAX) * 100}%`, ['--c' as string]: COLORS[j] }} />
                  <b>{f2(totals[j])}</b>
                </li>
              ))}
            </ol>
          </div>

          <div className="pt-tabs" role="tablist" aria-label="Vistas">
            <button type="button" role="tab" aria-selected={tab === 'fac'} className={tab === 'fac' ? 'on' : ''} onClick={() => setTab('fac')}>Factores <em>{count('ventaja')} · {count('paridad')} · {count('brecha')}</em></button>
            <button type="button" role="tab" aria-selected={tab === 'read'} className={tab === 'read' ? 'on' : ''} onClick={() => setTab('read')}>Ventajas y brechas</button>
          </div>

          {tab === 'fac' && (
            <ol className="rs-card cp-rows" key="fac">
              {factors.map((f, i) => (
                <li key={i} className={hover === i ? 'hot' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)}>
                  <i className="cp-n">{i + 1}</i>
                  <span className="cp-name" title={f.name}>{tidy(f.name)}</span>
                  <small>{Math.round(f.weight * 100)}%</small>
                  <span className="cp-pips" aria-label={`Calificación ${rate(f, 0, i)} de ${MAX}`}>{Array.from({ length: MAX }, (_, k) => <u key={k} className={k < rate(f, 0, i) ? 'f' : ''} />)}</span>
                  <em>{others.length ? `vs ${bestRival(f)}` : ''}</em>
                  <span className="cp-st" style={{ color: stCol[status[i]], background: mix(stCol[status[i]], 15) }}>{stTxt[status[i]]}</span>
                </li>
              ))}
            </ol>
          )}

          {tab === 'read' && (
            <div className="cp-read" key="read">
              <div className="rs-card cp-col" style={{ ['--q' as string]: 'var(--c-green)' }}><span className="rs-lbl">Ventajas competitivas</span>
                <ul>{adv.slice(0, 3).map((t, k) => <li key={k}><Markdown text={t} /></li>)}{!adv.length && <li>Sin ventajas identificadas.</li>}</ul>{adv.length > 0 && <button type="button" className="em-more" onClick={() => setDlg('read')}>Ver completo →</button>}</div>
              <div className="rs-card cp-col" style={{ ['--q' as string]: 'var(--c-red)' }}><span className="rs-lbl">Brechas críticas</span>
                <ul>{gapT.slice(0, 3).map((t, k) => <li key={k}><Markdown text={t} /></li>)}{!gapT.length && <li>Sin brechas frente a los rivales.</li>}</ul>{gapT.length > 0 && <button type="button" className="em-more" onClick={() => setDlg('read')}>Ver completo →</button>}</div>
              <div className="rs-card cp-target"><span className="rs-lbl">Escenario objetivo</span>
                <b>{f2(target)}<small> / {f2(MAX)}</small></b>
                <p>{gaps.length ? `Cerrando ${gaps.length === 1 ? 'la brecha' : `las ${gaps.length} brechas`}, ${entities[0]} pasaría de ${f2(base)} a ${f2(target)}.` : `${entities[0]} ya no tiene brechas frente a los rivales.`}</p>
                {gaps.length > 0 && <button type="button" className="em-more" onClick={() => { setSim(gaps.map((g) => g.i)); setDlg('sim'); }}>Simular este escenario →</button>}</div>
            </div>
          )}
        </div>
      </div>

      {dlg === 'read' && (
        <Dlg title="Ventajas y brechas competitivas" width="48rem" onClose={() => setDlg('')}>
          <span className="rs-lbl">Ventajas competitivas</span><ul className="cp-full">{adv.map((t, k) => <li key={k}><Markdown text={t} /></li>)}</ul>
          <span className="rs-lbl">Brechas críticas</span><ul className="cp-full">{gapT.map((t, k) => <li key={k}><Markdown text={t} /></li>)}</ul>
          {read.rest.length > 0 && <div className="md fo-md"><Markdown text={read.rest.join('\n')} /></div>}
        </Dlg>
      )}
      {dlg === 'met' && <Dlg title="Metodología" width="44rem" onClose={() => setDlg('')}><div className="md fo-md"><Markdown text={cpm.pre} /></div></Dlg>}
      {dlg === 'tabla' && (
        <Dlg title="Matriz de perfil competitivo" width="72rem" onClose={() => setDlg('')}>
          <table className="pt-table"><thead><tr><th>#</th><th>Factor crítico</th><th>Peso</th>{entities.map((e) => <th key={e}>{e}</th>)}</tr></thead>
            <tbody>{factors.map((f, i) => <tr key={i}><td>{i + 1}</td><td><b>{tidy(f.name)}</b></td><td>{Math.round(f.weight * 100)}%</td>{entities.map((_, j) => <td key={j}><b>{f.ratings[j]}</b> <span className="cp-sub">/ {f2(f.scores[j] || f.weight * f.ratings[j])}</span></td>)}</tr>)}</tbody>
            <tfoot><tr><td /><td><b>Total</b></td><td>{Math.round(factors.reduce((s, f) => s + f.weight, 0) * 100)}%</td>{entities.map((_, j) => <td key={j}><b>{f2(cpm.totals[j])}</b></td>)}</tr></tfoot></table>
          <p className="fo-note">Cada celda: calificación / puntaje ponderado. {/supuesto/i.test(md0(cpm)) ? 'Varias calificaciones son supuestos que la dirección debe verificar.' : ''}</p>
          <div className="fo-btns"><button type="button" className="rs-btn" onClick={exportMd}>Exportar en Markdown</button></div>
        </Dlg>
      )}
      {dlg === 'sim' && (
        <Dlg title="Simulador de escenarios" width="42rem" onClose={() => setDlg('')}>
          <p className="fo-vec">Marca los factores que {entities[0]} lograría llevar a calificación {MAX} y mira cómo cambia su puntaje.</p>
          <div className="cp-simtot"><b>{f2(base)}</b><span>→</span><b style={{ color: totals[0] > base ? 'var(--c-green)' : undefined }}>{f2(totals[0])}</b><button type="button" className="rs-btn" disabled={!sim.length} onClick={() => setSim([])}>Restablecer</button></div>
          <ul className="cp-simlist">{factors.map((f, i) => f.ratings[0] < MAX && (
            <li key={i}><label><input type="checkbox" checked={sim.includes(i)} onChange={() => setSim((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))} /><span>{tidy(f.name)}</span><em>{f.ratings[0]} → {MAX} · +{f2(f.weight * (MAX - f.ratings[0]))}</em></label></li>))}</ul>
        </Dlg>
      )}
    </section>
  );
}
const md0 = (c: { pre: string; post: string; notes: string[] }) => `${c.pre} ${c.post} ${c.notes.join(' ')}`;
