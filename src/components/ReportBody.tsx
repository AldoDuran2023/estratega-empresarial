import { useMemo, type ReactNode } from 'react';
import { COMPONENT_ITEMS, splitQuadrants, type BcgQ, type BcgUnit, type QuadKind } from '../lib/quadrants';
import { CrossMatrix } from './CrossMatrix';
import { FodaMatrix } from './FodaMatrix';
import { ParetoView } from './ParetoView';
import { PositionView } from './PositionView';
import { SectionStepper, type StepPanel } from './SectionStepper';
import { StrategyPortfolio } from './StrategyPortfolio';
import { Markdown } from './Markdown';

function Quad({ kind, cells, active, swot }: { kind: QuadKind; cells: Record<string, string>; active?: string; swot?: Record<string, string> }) {
  if (kind === 'swot') return <FodaMatrix cells={cells} />;
  if (kind === 'cross') return <CrossMatrix cells={cells} swot={swot} active={active} />;
  return null;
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
    <figure id="sec-bcg" className="bcg" aria-label="Matriz BCG">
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
  const catalog = useMemo(() => (segs.find((x) => x.type === 'strat') as { catalog: { id: string; tipo: string; estrategia: string }[] } | undefined)?.catalog ?? [], [segs]);
  const swotCells = useMemo(() => (segs.find((x) => x.type === 'quad' && x.kind === 'swot') as { cells: Record<string, string> } | undefined)?.cells, [segs]);
  const ranking = useMemo(() => (segs.find((x) => x.type === 'strat') as { ranking: { id: string; rank: number; score: number }[] } | undefined)?.ranking ?? [], [segs]);
  /* El texto que sigue a la tabla de cuadrantes de la Fase 7 (cálculo y dictamen) se muestra dentro de su propio componente. */
  const eaten = new Set<number>();
  segs.forEach((x, i) => { if (x.type === 'quad' && x.kind === 'cross' && x.pos && segs[i + 1]?.type === 'md') eaten.add(i + 1); });
  /* Los rótulos «FASE n» y «(a) …» que anteceden a un cuadro rediseñado ya van en el título del propio cuadro. */
  const LABEL = /^\s*(?:#{2,5}\s*|\*\*\s*)?(?:fase\s*\d+\b|suma del puntaje total\b|\(?[a-z]\)\s)[^\n]{0,90}$/i;
  const tidy = (text: string, i: number) => (segs[i + 1] && segs[i + 1].type !== 'md' ? text.split('\n').filter((l) => !LABEL.test(l)).join('\n').trim() : text);
  /* Cálculo de los ejes que precede al cuadro del cuadrante (por índice del segmento): va dentro de PositionView, no como texto suelto encima. */
  const calcBy: Record<number, string> = {};
  const node = (s: (typeof segs)[number], i: number) => (s.type === 'md' ? (tidy(s.text, i) ? <Markdown key={i} text={tidy(s.text, i)} /> : null) : s.type === 'pareto' ? <ParetoView key={i} pareto={s.pareto} plan={s.plan} catalog={catalog} /> : s.type === 'strat' ? <StrategyPortfolio key={i} catalog={s.catalog} ranking={s.ranking} /> : s.type === 'bcg' ? <Bcg key={i} units={s.units} /> : s.kind === 'cross' && s.pos ? <PositionView key={i} cells={s.cells} active={s.active} swot={swotCells} catalog={catalog} ranking={ranking} calc={calcBy[i]} text={segs[i + 1]?.type === 'md' ? (segs[i + 1] as { text: string }).text.split('\n').filter((l) => !/^\s*-{3,}\s*$/.test(l) && !/^\s*#\s+/.test(l)).join('\n') : ''} /> : <Quad key={i} kind={s.kind} cells={s.cells} active={s.active} swot={swotCells} />);

  /* Pestaña con varios cuadros (FODA): una sección a la vez. El texto suelto previo a un cuadro viaja con él. */
  if (segs.filter((x) => x.type !== 'md').length >= 3) {
    const META: Record<string, [string, string]> = { swot: ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', 'var(--ok)'], cross: ['m12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5', 'var(--accent)'], strat: ['M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', 'var(--warn)'], pareto: ['M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', 'var(--warn)'], pos: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM15.5 8.5l-2 5-5 2 2-5 5-2Z', 'var(--accent)'], bcg: ['M4 4h7v7H4zM13 13h7v7h-7z', 'var(--danger)'] };
    /* Cada texto suelto se reparte según la fase («FASE n») bajo la que aparece, no según su vecino: así las notas de una fase
       no se cuelan en la sección de al lado. Sin rótulos de fase, el texto acompaña al cuadro que le sigue. */
    const PH: Record<string, number[]> = { swot: [1], cross: [2], strat: [3, 4], pareto: [5, 6], pos: [7] };
    const comps = segs.flatMap((sg, i) => (sg.type === 'md' || eaten.has(i) ? [] : [{ i, sg, key: sg.type === 'quad' ? (sg.kind === 'cross' && sg.pos ? 'pos' : sg.kind) : sg.type }]));
    const lead: ReactNode[][] = comps.map(() => []), trail: ReactNode[][] = comps.map(() => []);
    const leadRaw: string[][] = comps.map(() => []);
    const panelOf = (phase: number | undefined, at: number) => {
      if (phase != null) { const j = comps.findIndex((c) => PH[c.key]?.includes(phase)); if (j >= 0) return j; }
      const nx = comps.findIndex((c) => c.i > at);
      return nx >= 0 ? nx : comps.length - 1;
    };
    let phase: number | undefined;
    let titleSeen = false;
    segs.forEach((sg, i) => {
      if (sg.type !== 'md' || eaten.has(i)) return;
      let buf: string[] = [];
      let n = 0;
      const flush = () => {
        const t = buf.join('\n').trim(); buf = [];
        if (!t) return;
        const j = panelOf(phase, i);
        (comps[j].i > i ? lead : trail)[j].push(<Markdown key={`${i}-${n++}`} text={t} />);
        if (comps[j].i > i) leadRaw[j].push(t);
      };
      sg.text.split('\n').forEach((l) => {
        if (/^\s*#\s+/.test(l) || /^\s*-{3,}\s*$/.test(l)) return; /* títulos sueltos del analista («# ANALISTA FODA…») y separadores */
        if (!titleSeen && /^\s*##\s+(?!#)/.test(l)) { titleSeen = true; return; }
        if (LABEL.test(l)) { const f = l.match(/fase\s*(\d+)/i); if (f) { flush(); phase = +f[1]; } return; }
        buf.push(l);
      });
      flush();
    });
    comps.forEach((c, j) => { if (c.key === 'pos') calcBy[c.i] = leadRaw[j].join('\n\n').split('\n').filter((l) => !/^\s*\|/.test(l)).join('\n').trim(); });
    const panels: StepPanel[] = comps.map((c, j) => {
      const [icon, color] = META[c.key] ?? META.strat;
      return { key: `${c.key}-${c.i}`, title: COMPONENT_ITEMS[c.key] ?? c.key, icon, color, node: <>{c.key === 'pos' ? null : lead[j]}{node(c.sg, c.i)}{trail[j]}</> };
    });
    return <SectionStepper panels={panels} />;
  }
  return <>{segs.map((s, i) => (eaten.has(i) ? null : node(s, i)))}</>;
}
