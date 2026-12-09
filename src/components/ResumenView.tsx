import { useMemo, useState, type ReactNode } from 'react';
import { catTint, catVar, codeCat } from '../lib/cat';
import { parseInterp } from '../lib/interp';
import { parseKpi } from '../lib/kpi';
import type { Tab } from '../lib/workspace';
import { Ico } from './PestelView';

/** Qué contiene cada sección, en una línea: ayuda a decidir a dónde ir sin abrirlas todas. */
const ABOUT: Record<string, string> = {
  empresa: 'Ficha de la empresa, misión, visión y valores.',
  plan: 'Documento para la alta dirección: dónde estamos y hacia dónde vamos.',
  gestion: 'Cómo ejecutar: responsables, hitos e indicadores.',
  pest: 'Entorno político, económico, social, tecnológico, ecológico y legal.',
  porter: 'Las cinco fuerzas que presionan al sector.',
  foda: '16 estrategias cruzadas, Pareto 80/20 y cuadrante estratégico.',
  competitivo: 'Cómo se compara la empresa con sus rivales directos.',
  bcg: 'Qué negocios invertir, mantener o desinvertir.',
  kpi: 'Un indicador por estrategia vital, con fórmula, meta y responsable.',
  tec: 'Qué tecnología desplegar, por qué y con qué inversión.',
  brechas: 'Cumplimiento frente a los lineamientos de la PNTD 2030.',
  interp: 'Lectura final: mandato, recomendaciones y cálculo del cuadrante.',
  fuentes: 'Referencias en formato APA 7.',
};

const fmt = (n: number) => `${n.toFixed(1).replace('.', ',')} %`;
const tint = (c: string, n = 14) => `color-mix(in srgb, ${c} ${n}%, transparent)`;
const sg = (n: number) => (n > 0 ? `+${n}` : String(n));
/** Icono y color de cada sección en el mapa. */
const ICON: Record<string, [string, string]> = {
  empresa: ['M5 21V4h9v17M14 9h5v12M3 21h18', 'var(--c-teal)'], plan: ['M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', 'var(--c-blue)'], gestion: ['M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9', 'var(--c-green)'],
  pest: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', 'var(--c-teal)'], porter: ['M12 3l8 5v8l-8 5-8-5V8l8-5ZM12 12l8-4M12 12v9M12 12 4 8', 'var(--c-violet)'],
  foda: ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', 'var(--c-green)'], competitivo: ['M3 17l6-6 4 4 8-8M15 7h6v6', 'var(--c-blue)'], bcg: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 3v18M3 12h18', 'var(--c-amber)'],
  kpi: ['M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', 'var(--c-blue)'], tec: ['M4 5h16v11H4zM8 20h8M12 16v4', 'var(--c-violet)'], brechas: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 12l4-4M12 7v5', 'var(--c-violet)'],
  interp: ['M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3Z', 'var(--c-amber)'], fuentes: ['M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10', 'var(--c-blue)'],
  pesi: ['M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6', 'var(--c-teal)'], sitd: ['M4 5h16v11H4zM8 20h8M12 16v4M8 9l2 2 4-4', 'var(--c-teal)'],
  arq: ['M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9', 'var(--c-violet)'], impl: ['M4 19V5M4 19h16M8 15l3-3 3 2 4-6', 'var(--c-green)'],
};
const QUAD: Record<string, [string, string, string]> = { FO: ['Maxi-Maxi', 'Ofensiva', 'var(--c-green)'], FA: ['Maxi-Mini', 'Defensiva', 'var(--c-blue)'], DO: ['Mini-Maxi', 'Reorientación', 'var(--c-amber)'], DA: ['Mini-Mini', 'Supervivencia', 'var(--c-red)'] };

/**
 * Primera pestaña del informe: el mensaje en segundos para la alta dirección (indicadores, declaración de estrategia y las 4 vitales)
 * y un mapa de las demás secciones con su estado. No repite contenido: cada tarjeta lleva a la sección completa.
 */
export function ResumenView({ name, tabs, onOpen }: { name: string; tabs: Tab[]; onOpen: (id: string) => void }) {
  const [full, setFull] = useState(false);
  const interp = useMemo(() => { const t = tabs.find((x) => x.id === 'interp'); return t && !t.empty ? parseInterp(t.md) : null; }, [tabs]);
  const kpis = useMemo(() => { const t = tabs.find((x) => x.id === 'kpi'); return t && !t.empty ? parseKpi(t.md) : null; }, [tabs]);
  const vitals = useMemo(() => Object.entries(interp?.impacts ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 4), [interp]);
  const norm = (c: string) => c.toUpperCase().replace(/0/g, 'O').replace(/[^A-Z0-9]/g, '');
  const stratOf = (code: string) => {
    const k = kpis?.find((x) => norm(x.fodaCode || x.strategy.slice(0, 4)) === norm(code) || norm(x.strategy).startsWith(norm(code)));
    const t = (k?.strategy ?? interp?.names[code] ?? '').replace(/^[A-Z]{2}\s?\d+\s*[—–-]\s*/i, '').trim();
    return t || 'Estrategia vital';
  };
  const sections = tabs.filter((t) => t.id !== 'overview');
  const ready = sections.filter((t) => !t.empty && !t.failed).length;
  const long = (interp?.statement.length ?? 0) > 380;
  const quad = interp && interp.ix != null && interp.ex != null ? (interp.ix > 0 ? (interp.ex > 0 ? 'FO' : 'FA') : interp.ex > 0 ? 'DO' : 'DA') : null;
  const adv = interp && interp.cpm.main != null && interp.cpm.rival != null ? interp.cpm.main - interp.cpm.rival : null;
  const star = interp?.bcg.find((b) => b.q === 'estrella');
  const maxV = Math.max(1, ...vitals.map(([, v]) => v));
  const totalV = vitals.reduce((a, [, v]) => a + v, 0);
  const verdict = adv != null ? (adv > 0 ? 'Ventaja' : adv < 0 ? 'Desventaja' : 'Empate') : '';
  const allReady = ready === sections.length;
  const stat = (key: string, label: string, value: ReactNode, sub: ReactNode, color?: string, to?: string) => {
    const inner = <><span className="rs-lbl">{label}</span><b className="rs-val" style={color ? { color } : undefined}>{value}</b><span className="rs-sub" style={color ? { color } : undefined}>{sub}</span></>;
    return to ? <button key={key} type="button" className="rs-stat rs-click" onClick={() => onOpen(to)}>{inner}</button> : <div key={key} className="rs-stat">{inner}</div>;
  };

  return (
    <div className="tw-iso rs-glass rs">
      <header className="rs-head">
        <div className="rs-head-t">
          <h2>Resumen del análisis</h2>
          <p>{name ? <b>{name}</b> : null}{name ? ' · ' : ''}lo esencial en un minuto.</p>
        </div>
        <span className={`rs-chip ${allReady ? 'ok' : 'warn'}`}><i />{ready} de {sections.length} secciones listas</span>
      </header>

      {(quad || adv != null || star || kpis) && (
        <div className="rs-stats">
          {quad && stat('q', 'Cuadrante', quad, `${QUAD[quad][0]} · ${QUAD[quad][1]}`, QUAD[quad][2], 'foda')}
          {interp && interp.ix != null && interp.ex != null && stat('e', 'Ejes', <>{sg(interp.ix)}<span className="rs-slash">/</span>{sg(interp.ex)}</>, 'Interno / externo')}
          {adv != null && interp?.cpm.main != null && stat('c', 'Posición competitiva', interp.cpm.main.toFixed(2), `${verdict} ${adv > 0 ? '+' : ''}${adv.toFixed(2)} vs. rival`, adv > 0 ? 'var(--c-green)' : adv < 0 ? 'var(--c-red)' : undefined, 'competitivo')}
          {star ? stat('s', 'Negocio estrella', <span className="rs-star">★ {star.name}</span>, 'Matriz BCG', 'var(--c-amber)', 'bcg')
            : kpis && stat('k', 'Indicadores', kpis.length, 'KPI definidos', undefined, 'kpi')}
        </div>
      )}

      {interp?.statement ? (
        <section className="rs-card rs-strategy" aria-label="Estrategia general">
          <div className="rs-card-h">
            <span className="rs-ico" style={{ color: 'var(--accent)' }}><Ico d={ICON.interp[0]} size={18} c="currentColor" /></span>
            <div className="min-w-0"><span className="rs-lbl">Estrategia general</span><h3>{interp.statementTitle || 'Declaración de estrategia'}</h3></div>
          </div>
          <p className={`rs-text${full || !long ? '' : ' clamp'}`}>{interp.statement}</p>
          <div className="rs-actions">
            {long && <button type="button" className="rs-btn" onClick={() => setFull((v) => !v)} aria-expanded={full}>{full ? 'Leer menos' : 'Leer completa'}</button>}
            <button type="button" className="rs-btn solid" onClick={() => onOpen('interp')}>Abrir interpretación</button>
          </div>
        </section>
      ) : null}

      {vitals.length > 0 && (
        <section className="rs-card" aria-label="Estrategias vitales">
          <div className="rs-card-h rs-between">
            <h3>Las {vitals.length} estrategias vitales</h3>
            <span className="rs-meta">{fmt(totalV)} del impacto{kpis ? ` · ${kpis.length} KPI` : ''}</span>
          </div>
          <div className="rs-bar" role="img" aria-label="Reparto del impacto entre las vitales">{vitals.map(([code, v]) => <i key={code} style={{ flexGrow: v, background: catVar(codeCat(code)) }} title={`${code} ${fmt(v)}`} />)}</div>
          <ol className="rs-vitals">
            {vitals.map(([code, v], i) => { const c = catVar(codeCat(code)); return (
              <li key={code}>
                <button type="button" className="rs-vital rs-click" onClick={() => onOpen('foda')}>
                  <span className="rs-rank">{i + 1}</span>
                  <span className="rs-code" style={{ background: catTint(codeCat(code)), color: c }}>{code}</span>
                  <span className="rs-vtext" title={stratOf(code)}>{stratOf(code)}</span>
                  <span className="rs-vpct"><b style={{ color: c }}>{fmt(v)}</b><i><u style={{ width: `${(v / maxV) * 100}%`, background: c }} /></i></span>
                </button>
              </li>); })}
          </ol>
        </section>
      )}

      {[['Documentos para la dirección', [1]], ['Anexos de análisis', [2]], ['Empresa y fuentes', [0, 3]]].map(([title, gs]) => {
        const list = sections.filter((t) => (gs as number[]).includes(t.group ?? 2));
        if (!list.length) return null;
        return (
          <section key={title as string} className="rs-group" aria-label={title as string}>
            <h3 className="rs-lbl">{title as string}</h3>
            <ul className="rs-links">
              {list.map((t) => {
                const flag = t.failed ? 'No se generó' : t.empty ? 'Incompleta' : '';
                const [d, c] = ICON[t.id] ?? ['M5 12h14', 'var(--muted)'];
                return (
                  <li key={t.id}>
                    <button type="button" className="rs-link rs-click" onClick={() => onOpen(t.id)} title={ABOUT[t.id]}>
                      <span className="rs-ico sm" style={{ background: tint(c, 16), color: c }}><Ico d={d} size={16} c="currentColor" /></span>
                      <span className="rs-link-t"><b>{t.label}</b><small>{ABOUT[t.id] ?? 'Análisis complementario.'}</small></span>
                      {flag && <span className="rs-flag">{flag}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
