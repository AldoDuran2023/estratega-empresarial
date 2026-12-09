import { TAB_ICON } from './AnnexCard';
import { useMemo, useState, type ReactNode } from 'react';
import { parseBcg, type BcgQuad, type BcgRow } from '../lib/bcg';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { ReportBody } from './ReportBody';

const Q: Record<BcgQuad, { title: string; def: string; act: string; color: string; icon: string; ax: string }> = {
  E: { title: 'Estrella', def: 'Alta cuota en un mercado que crece', act: 'Invertir', color: 'var(--c-blue)', ax: 'Crecimiento alto · cuota fuerte', icon: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z' },
  I: { title: 'Interrogante', def: 'Mercado que crece, cuota todavía baja', act: 'Seleccionar y decidir', color: 'var(--c-amber)', ax: 'Crecimiento alto · cuota débil', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01' },
  V: { title: 'Vaca', def: 'Alta cuota en un mercado maduro: genera fondos', act: 'Mantener y cosechar', color: 'var(--c-green)', ax: 'Crecimiento bajo · cuota fuerte', icon: 'M12 3v18M16 7.5c-.8-1.2-2.2-1.8-4-1.8-2.2 0-3.8 1-3.8 2.7 0 4 8 1.8 8 6 0 1.8-1.7 2.8-4.2 2.8-1.9 0-3.4-.7-4.2-2' },
  P: { title: 'Perro', def: 'Baja cuota y poco crecimiento: pocos fondos', act: 'Desinvertir', color: 'var(--c-red)', ax: 'Crecimiento bajo · cuota débil', icon: 'M6 6l12 12M18 6 6 18' },
};
const ORDER: BcgQuad[] = ['E', 'I', 'V', 'P'];
const ICO = TAB_ICON.bcg;
const clean = (t = '') => t.replace(/\[Supuesto[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim();
const isSup = (t = '') => /\[Supuesto/i.test(t);
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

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

export function BcgView({ md }: { md: string }) {
  const b = useMemo(() => parseBcg(md), [md]);
  if (!b) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;
  return <Inner b={b} />;
}

function Inner({ b }: { b: NonNullable<ReturnType<typeof parseBcg>> }) {
  const { rows } = b;
  const [sel, setSel] = useState(rows[0]?.name ?? '');
  const [tab, setTab] = useState<'uen' | 'dict'>('uen');
  const [moved, setMoved] = useState<Record<string, BcgQuad>>({});
  const [dlg, setDlg] = useState('');

  /* Cuadrante efectivo: el del análisis, o el que el usuario prueba en el simulador. */
  const eq = (r: BcgRow): BcgQuad | '' => moved[r.name] ?? r.q;
  const of = (q: BcgQuad) => rows.filter((r) => eq(r) === q);
  const cur = rows.find((r) => r.name === sel);
  const nMoved = Object.keys(moved).length;
  const none = !rows.some((r) => r.q);
  const strat = (r: BcgRow) => (moved[r.name] ? Q[moved[r.name]].act : clean(r.estrategia));
  const say = (r: BcgRow) => b.verdict.flatMap((p) => p.split(/(?<=[.!?])\s+/)).filter((s) => norm(s).includes(norm(r.name))).join(' ');
  const verdict = b.verdict.join(' ');
  const short = (t: string, n: number) => (t.length > n ? t.slice(0, n - 2).replace(/\s+\S*$/, '') + '…' : t);
  const top = ORDER.map((q) => ({ q, n: of(q).length })).sort((a, z) => z.n - a.n)[0];
  const sub = verdict ? short(verdict, 120) : `${rows.length} ${rows.length === 1 ? 'unidad' : 'unidades'} · mercado frente a cuota relativa. Predomina: ${Q[top.q].title.toLowerCase()}.`;

  const exportMd = () => download('matriz-bcg.md', `## Matriz BCG\n\n| Unidad | % de ingresos | Crecimiento del mercado | Cuota relativa | Cuadrante | Estrategia sugerida |\n|---|---|---|---|---|---|\n${rows.map((r) => `| ${r.name} | ${r.ingresos} | ${r.crecimiento} | ${r.cuota} | ${r.cuadrante} | ${r.estrategia} |`).join('\n')}\n\n${b.note}\n\n${b.verdict.join('\n\n')}\n`);

  const quad = (q: BcgQuad) => {
    const c = Q[q], us = of(q);
    return (
      <div key={q} className="bc-quad" style={{ ['--q' as string]: c.color }}>
        <div className="bc-quad-h"><span className="bc-qi"><Ico d={c.icon} size={14} c="currentColor" /></span><b>{c.title}</b><em>{us.length}</em></div>
        <div className="bc-chips">
          {us.map((u) => <button key={u.name} type="button" className={sel === u.name ? 'on' : ''} onClick={() => { setSel(u.name); setTab('uen'); }} title={u.name}>{u.name}{moved[u.name] && <u>sim.</u>}</button>)}
          {!us.length && <small>Sin unidades</small>}
        </div>
        <small className="bc-act">{c.act}</small>
      </div>
    );
  };

  return (
    <section className="tw-iso rs-glass rs pt bc" aria-label="Matriz BCG">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Matriz BCG</h2><p title={verdict}>{sub}</p></div>
        <div className="pt-actions">
          <button type="button" className="rs-btn" onClick={() => setDlg('datos')}>Datos de las unidades</button>
          {b.verdict.length > 0 && <button type="button" className="rs-btn" onClick={() => setDlg('dict')}>Dictamen</button>}
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side bc-side" aria-label="Matriz de crecimiento y participación">
          <span className="rs-lbl">Crecimiento del mercado × cuota relativa</span>
          {none ? <div className="bc-none"><b>Sin clasificación</b><p>{b.note || 'El analista no tuvo datos suficientes para ubicar las unidades en la matriz.'}</p></div> : <div className="bc-plot">
            <span className="bc-y">Crecimiento del mercado</span>
            <div className="bc-grid">{ORDER.map(quad)}</div>
            <span className="bc-x"><i>Cuota fuerte · &gt; 1</i><i>Cuota débil · &lt; 1</i></span>
          </div>}
        </aside>

        <div className="pt-detail">
          <div className="pt-tabs" role="tablist" aria-label="Vistas">
            <button type="button" role="tab" aria-selected={tab === 'uen'} className={tab === 'uen' ? 'on' : ''} onClick={() => setTab('uen')}>Unidades <em>{rows.length}</em></button>
            {!none && <button type="button" role="tab" aria-selected={tab === 'dict'} className={tab === 'dict' ? 'on' : ''} onClick={() => setTab('dict')}>Dictamen por unidad</button>}
          </div>

          {(tab === 'uen' || none) && (
            <div className="bc-uen" key="uen">
              <ul className="rs-card bc-list">
                {rows.map((r) => { const q = eq(r), c = q ? Q[q] : null; return (
                  <li key={r.name}>
                    <button type="button" className={sel === r.name ? 'on' : ''} onClick={() => setSel(r.name)} style={{ ['--q' as string]: c?.color ?? 'var(--faint)' }}>
                      <i />
                      <b title={r.name}>{r.name}</b>
                      <small>{clean(r.ingresos) || '—'}</small>
                      <span className="bc-pill">{c?.title ?? 'Sin clasificar'}</span>
                    </button>
                  </li>); })}
              </ul>

              {cur && (() => { const q = eq(cur), c = q ? Q[q] : null; return (
                <div className="rs-card bc-det" key={cur.name} style={{ ['--q' as string]: c?.color ?? 'var(--faint)' }}>
                  <div className="bc-det-h"><b>{cur.name}</b>{c && <span className="bc-pill">{c.title}</span>}{moved[cur.name] && <span className="bc-sim">simulado</span>}</div>
                  <div className="bc-nums">
                    {([['Ingresos', cur.ingresos], ['Crecimiento', cur.crecimiento], ['Cuota relativa', cur.cuota]] as const).map(([l, v]) => (
                      <div key={l}><span className="rs-lbl">{l}</span><b>{clean(v) || '—'}</b>{isSup(v) && <small title="Dato supuesto por el analista: verificar">supuesto</small>}</div>))}
                  </div>
                  <p className="bc-do"><span className="rs-lbl">Acción sugerida</span>{strat(cur) || c?.act || '—'}</p>
                  {!none && <div className="bc-move">
                    <span className="rs-lbl">Simular: llevar la unidad a…</span>
                    <div>{ORDER.map((k) => <button key={k} type="button" aria-pressed={eq(cur) === k} style={{ ['--q' as string]: Q[k].color }} onClick={() => setMoved((m) => { const n = { ...m }; if (k === cur.q) delete n[cur.name]; else n[cur.name] = k; return n; })}>{Q[k].title}</button>)}
                      {nMoved > 0 && <button type="button" className="bc-reset" onClick={() => setMoved({})}>Restablecer</button>}</div>
                  </div>}
                </div>); })()}
            </div>
          )}

          {tab === 'dict' && !none && (
            <div className="bc-dict" key="dict">
              {rows.filter((r) => eq(r)).map((r) => { const q = eq(r) as BcgQuad, c = Q[q], sy = moved[r.name] ? '' : say(r); return (
                <article key={r.name} className="rs-card" style={{ ['--q' as string]: c.color }}>
                  <div className="bc-det-h"><b title={r.name}>{r.name}</b><span className="bc-pill">{c.title}</span></div>
                  <p>{sy || c.def}</p>
                  <small>{strat(r) || c.act}</small>
                </article>); })}
            </div>
          )}
        </div>
      </div>

      {dlg === 'datos' && (
        <Dlg title="Datos de las unidades estratégicas" width="64rem" onClose={() => setDlg('')}>
          <table className="pt-table"><thead><tr><th>Unidad</th><th>% de ingresos</th><th>Crecimiento del mercado</th><th>Cuota relativa</th><th>Cuadrante</th><th>Estrategia sugerida</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.name}><td><b>{r.name}</b></td><td>{clean(r.ingresos) || '—'}</td><td>{clean(r.crecimiento) || '—'}</td><td>{clean(r.cuota) || '—'}</td><td>{clean(r.cuadrante) || '—'}</td><td>{strat(r) || '—'}</td></tr>)}</tbody></table>
          {(b.note || rows.some((r) => isSup(r.ingresos + r.crecimiento + r.cuota))) && <p className="fo-note">{b.note || 'Algunas cifras son supuestos del analista que la dirección debe verificar.'}</p>}
          <div className="fo-btns"><button type="button" className="rs-btn" onClick={exportMd}>Exportar en Markdown</button></div>
        </Dlg>
      )}
      {dlg === 'dict' && (
        <Dlg title="Dictamen de la matriz BCG" width="48rem" onClose={() => setDlg('')}>
          <div className="bc-full">{b.verdict.map((p, i) => <p key={i}>{p}</p>)}</div>
        </Dlg>
      )}
    </section>
  );
}
