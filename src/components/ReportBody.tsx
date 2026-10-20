import { useMemo } from 'react';
import { splitQuadrants, type BcgQ, type BcgUnit, type QuadKind } from '../lib/quadrants';
import { Markdown } from './Markdown';

const TITLES: Record<QuadKind, Record<string, [string, string]>> = {
  swot: { F: ['Fortalezas', 'Interno · positivo'], D: ['Debilidades', 'Interno · negativo'], O: ['Oportunidades', 'Externo · positivo'], A: ['Amenazas', 'Externo · negativo'] },
  cross: { FO: ['FO · Maxi-Maxi', 'Ofensiva'], FA: ['FA · Maxi-Mini', 'Defensiva'], DO: ['DO · Mini-Maxi', 'Reorientación'], DA: ['DA · Mini-Mini', 'Supervivencia'] },
};
const ORDER: Record<QuadKind, string[]> = { swot: ['F', 'D', 'O', 'A'], cross: ['FO', 'DO', 'FA', 'DA'] };

/** Las viñetas del agente vienen separadas por <br>: se convierten en lista o en párrafos. */
function cellMd(raw: string): string {
  const lines = raw.split(/<br\s*\/?>/i).map((l) => l.trim()).filter(Boolean);
  if (lines.every((l) => /^([-*•]|\d+[.)])\s/.test(l))) return lines.map((l) => l.replace(/^•/, '-')).join('\n');
  return lines.join('\n\n');
}

/** Cuadrantes estratégicos: mismo diseño y orden que el esquema de referencia (F-O, D-O / F-A, D-A). */
const CROSS_INFO: Record<string, { n: number; a: 'F' | 'D'; b: 'O' | 'A'; name: [string, string]; desc: string }> = {
  FO: { n: 1, a: 'F', b: 'O', name: ['MAXI', 'MAXI'], desc: 'Usar Fortalezas para maximizar las Oportunidades' },
  DO: { n: 2, a: 'D', b: 'O', name: ['MINI', 'MAXI'], desc: 'Minimizar debilidades aprovechando las oportunidades' },
  FA: { n: 3, a: 'F', b: 'A', name: ['MAXI', 'MINI'], desc: 'Usar Fortalezas para minimizar las Amenazas' },
  DA: { n: 4, a: 'D', b: 'A', name: ['MINI', 'MINI'], desc: 'Minimizar debilidades evitando las amenazas' },
};
const neg = (w: string) => (w === 'MINI' || w === 'D' || w === 'A' ? <span className="neg">{w}</span> : <>{w}</>);

function Quad({ kind, cells, active }: { kind: QuadKind; cells: Record<string, string>; active?: string }) {
  if (kind === 'cross') {
    return (
      <div className="quad quad-cross" role="group" aria-label="Cuadrantes estratégicos">
        {ORDER.cross.map((k) => {
          const c = CROSS_INFO[k];
          return (
            <div className={`q q-${k} row-${c.b}${active === k ? ' on' : ''}`} key={k}>
              {active === k && <span className="qc-here">Posición de la empresa</span>}
              <h4 className="qc-num">{c.n}. {neg(c.a)} – {neg(c.b)}</h4>
              <p className="qc-name">Estrategia {neg(c.name[0])}-{neg(c.name[1])}</p>
              <p className="qc-desc">{c.desc}</p>
              <div className="md q-body"><Markdown text={cellMd(cells[k])} /></div>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className={`quad quad-${kind}`} role="group" aria-label="Matriz FODA">
      {ORDER[kind].map((k) => (
        <div className={`q q-${k}`} key={k}>
          <h4 className="q-title">{TITLES[kind][k][0]}<small>{TITLES[kind][k][1]}</small></h4>
          <div className="md q-body"><Markdown text={cellMd(cells[k])} /></div>
        </div>
      ))}
    </div>
  );
}


/** Matriz BCG: crecimiento del mercado (filas) por participación relativa (columnas), con las unidades ubicadas. */
const BCG: Record<BcgQ, { title: string; icon: string; desc: string; act: string }> = {
  E: { title: 'Estrella', icon: '★', desc: 'Alta inversión y alta participación (rentabilidad)', act: 'Invertir' },
  I: { title: 'Interrogación', icon: '?', desc: 'Requieren mucha inversión y su participación es baja', act: 'Seleccionar y decidir' },
  V: { title: 'Vaca', icon: '$', desc: 'Generan fondos y utilidades', act: 'Mantener y cosechar' },
  P: { title: 'Perros', icon: '×', desc: 'Baja participación y generan pocos fondos', act: 'Desinvertir' },
};

function Bcg({ units }: { units: BcgUnit[] }) {
  return (
    <figure className="bcg" aria-label="Matriz BCG">
      <div className="bcg-y">Crecimiento del mercado</div>
      <div className="bcg-yl hi">Alto</div>
      <div className="bcg-yl lo">Bajo</div>
      <div className="bcg-grid">
        {(['E', 'I', 'V', 'P'] as BcgQ[]).map((k) => {
          const us = units.filter((u) => u.q === k);
          return (
            <div className={`bq bq-${k}`} key={k}>
              <h4>{BCG[k].title}</h4>
              <span className="bq-icon" aria-hidden="true">{BCG[k].icon}</span>
              <p className="bq-desc">{BCG[k].desc}</p>
              <span className="bq-act">{BCG[k].act}</span>
              <ul className="bq-units">
                {us.length ? us.map((u, i) => <li key={i} title={[u.detail, u.strategy].filter(Boolean).join(' — ') || undefined}><b>{u.name}</b>{u.strategy && <small>{u.strategy}</small>}</li>) : <li className="none">Ninguna unidad</li>}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="bcg-xl"><span>Fuerte · &gt; 1</span><span>Débil · &lt; 1</span></div>
      <div className="bcg-x">Participación relativa de la empresa en el mercado</div>
    </figure>
  );
}

/** Informe en Markdown con el FODA y la matriz cruzada como cuadros 2×2. */
export function ReportBody({ md }: { md: string }) {
  const segs = useMemo(() => splitQuadrants(md), [md]);
  return <>{segs.map((s, i) => (s.type === 'md' ? <Markdown key={i} text={s.text} /> : s.type === 'bcg' ? <Bcg key={i} units={s.units} /> : <Quad key={i} kind={s.kind} cells={s.cells} active={s.active} />))}</>;
}
