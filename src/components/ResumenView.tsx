import { useMemo, useState } from 'react';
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
const lbl = 'block text-[11px] font-bold uppercase tracking-[.1em] text-[var(--muted)]';
const sg = (n: number) => (n > 0 ? `+${n}` : String(n));
/** Icono y color de cada sección en el mapa. */
const ICON: Record<string, [string, string]> = {
  empresa: ['M5 21V4h9v17M14 9h5v12M3 21h18', 'var(--c-teal)'], plan: ['M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', 'var(--c-blue)'], gestion: ['M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9', 'var(--c-green)'],
  pest: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', 'var(--c-teal)'], porter: ['M12 3l8 5v8l-8 5-8-5V8l8-5ZM12 12l8-4M12 12v9M12 12 4 8', 'var(--c-violet)'],
  foda: ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', 'var(--c-green)'], competitivo: ['M3 17l6-6 4 4 8-8M15 7h6v6', 'var(--c-blue)'], bcg: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 3v18M3 12h18', 'var(--c-amber)'],
  kpi: ['M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', 'var(--c-blue)'], tec: ['M4 5h16v11H4zM8 20h8M12 16v4', 'var(--c-violet)'], brechas: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 12l4-4M12 7v5', 'var(--c-violet)'],
  interp: ['M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3Z', 'var(--c-amber)'], fuentes: ['M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10', 'var(--c-blue)'],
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
  const card = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)]';

  return (
    <div className="tw-iso @container space-y-5 text-[var(--text)]">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Resumen del análisis</h2>
          <p className="m-0 mt-1 max-w-[62ch] text-sm leading-snug text-[var(--muted)]">{name ? <b className="text-[var(--text)]">{name}: </b> : null}lo esencial en un minuto. Cada bloque lleva a su sección completa.</p>
        </div>
        <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: tint(ready === sections.length ? 'var(--c-green)' : 'var(--c-amber)', 16), color: ready === sections.length ? 'var(--c-green)' : 'var(--c-amber)' }}>{ready} de {sections.length} secciones listas</span>
      </header>

      {/* Indicadores: el veredicto en cifras */}
      {(quad || adv != null || star || vitals.length > 0) && (
        <div className="grid grid-cols-2 gap-2.5 @3xl:grid-cols-4">
          {quad && <button type="button" onClick={() => onOpen('foda')} className="cursor-pointer rounded-2xl border p-3.5 text-left transition-transform hover:-translate-y-0.5" style={{ background: tint(QUAD[quad][2], 10), borderColor: tint(QUAD[quad][2], 40) }}>
            <span className={lbl}>Cuadrante</span><b className="mt-1 block font-[family-name:var(--display)] text-2xl font-extrabold leading-none" style={{ color: QUAD[quad][2] }}>{quad}</b><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">{QUAD[quad][0]} · {QUAD[quad][1]}</span></button>}
          {interp && interp.ix != null && interp.ex != null && <div className={`${card} p-3.5`}><span className={lbl}>Ejes</span><b className="mt-1 block font-[family-name:var(--display)] text-2xl font-extrabold leading-none tabular-nums">{sg(interp.ix)} <span className="text-[var(--faint)]">/</span> {sg(interp.ex)}</b><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">Interno / externo</span></div>}
          {adv != null && interp?.cpm.main != null && <button type="button" onClick={() => onOpen('competitivo')} className={`${card} cursor-pointer p-3.5 text-left transition-transform hover:-translate-y-0.5`}><span className={lbl}>Posición competitiva</span><b className="mt-1 block font-[family-name:var(--display)] text-2xl font-extrabold leading-none tabular-nums" style={{ color: adv > 0 ? 'var(--c-green)' : 'var(--c-red)' }}>{interp.cpm.main.toFixed(2)}</b><span className="mt-1 block text-xs font-semibold" style={{ color: adv > 0 ? 'var(--c-green)' : 'var(--c-red)' }}>{adv > 0 ? 'Ventaja' : adv < 0 ? 'Desventaja' : 'Empate'} {adv > 0 ? '+' : ''}{adv.toFixed(2)} vs. rival</span></button>}
          {star ? <button type="button" onClick={() => onOpen('bcg')} className={`${card} cursor-pointer p-3.5 text-left transition-transform hover:-translate-y-0.5`}><span className={lbl}>Negocio estrella</span><b className="mt-1 block font-[family-name:var(--display)] text-2xl font-extrabold leading-none" style={{ color: 'var(--c-amber)' }}>★ {star.name}</b><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">Matriz BCG</span></button>
            : kpis && <button type="button" onClick={() => onOpen('kpi')} className={`${card} cursor-pointer p-3.5 text-left`}><span className={lbl}>Indicadores</span><b className="mt-1 block font-[family-name:var(--display)] text-2xl font-extrabold leading-none">{kpis.length}</b><span className="mt-1 block text-xs font-semibold text-[var(--muted)]">KPI definidos</span></button>}
        </div>
      )}

      {interp?.statement ? (
        <section className={`${card} overflow-hidden`}>
          <div className="flex items-center gap-3 px-4 py-3 sm:px-5" style={{ background: tint('var(--accent)', 10) }}>
            <span className="grid size-9 flex-none place-items-center rounded-xl" style={{ background: tint('var(--accent)', 22), color: 'var(--accent)' }}><Ico d={ICON.interp[0]} size={18} c="var(--accent)" /></span>
            <div className="min-w-0"><span className={lbl}>Estrategia general</span><h3 className="m-0 font-[family-name:var(--display)] text-lg font-bold leading-snug">{interp.statementTitle || 'Declaración de estrategia'}</h3></div>
          </div>
          <div className="p-4 sm:p-5">
            <p className={`m-0 w-full text-[15px] leading-relaxed ${full || !long ? '@3xl:columns-2 @3xl:gap-8' : 'line-clamp-5'}`}>{interp.statement}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {long && <button className="btn ghost sm" onClick={() => setFull((v) => !v)} aria-expanded={full}>{full ? 'Leer menos' : 'Leer completa'}</button>}
              <button className="btn solid sm" onClick={() => onOpen('interp')}>Abrir interpretación</button>
            </div>
          </div>
        </section>
      ) : null}

      {vitals.length > 0 && (
        <section aria-label="Estrategias vitales">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">Las {vitals.length} estrategias vitales</h3><span className="text-xs text-[var(--muted)]">{vitals.length} de 16 concentran {fmt(totalV)} del impacto{kpis ? ` · ${kpis.length} KPI` : ''}</span></div>
          <div className="mb-3 flex h-3 overflow-hidden rounded-full bg-[var(--panel-3)]" role="img" aria-label="Reparto del impacto entre las vitales">{vitals.map(([code, v]) => <i key={code} className="block h-full" style={{ flexGrow: v, background: catVar(codeCat(code)) }} title={`${code} ${fmt(v)}`} />)}</div>
          <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2 @3xl:grid-cols-4">
            {vitals.map(([code, v], i) => { const c = catVar(codeCat(code)); return (
              <li key={code}>
                <button type="button" onClick={() => onOpen('foda')} className="flex h-full w-full cursor-pointer flex-col gap-2 rounded-2xl border bg-[var(--panel)] p-3.5 text-left transition-all hover:-translate-y-0.5" style={{ borderColor: tint(c, 38) }}>
                  <span className="flex items-center gap-2"><span className="rounded-md px-1.5 py-0.5 font-mono text-xs font-bold" style={{ background: catTint(codeCat(code)), color: c }}>{code}</span>{i === 0 && <span className="rounded-full px-1.5 py-px text-[10px] font-bold uppercase" style={{ background: c, color: 'var(--accent-ink)' }}>Mayor impacto</span>}</span>
                  <p className="m-0 line-clamp-4 text-[13.5px] leading-snug" title={stratOf(code)}>{stratOf(code)}</p>
                  <span className="mt-auto block"><b className="font-[family-name:var(--display)] text-2xl font-extrabold tabular-nums" style={{ color: c }}>{fmt(v)}</b><span className="ml-1.5 text-xs text-[var(--muted)]">del peso</span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--panel-3)]"><i className="block h-full rounded-full" style={{ width: `${(v / maxV) * 100}%`, background: c }} /></span></span>
                </button>
              </li>); })}
          </ul>
        </section>
      )}

      {[['Documentos para la dirección', [1]], ['Anexos de análisis', [2]], ['Referencias', [3]], ['Empresa', [0]]].map(([title, gs]) => {
        const list = sections.filter((t) => (gs as number[]).includes(t.group ?? 2));
        if (!list.length) return null;
        return (
          <section key={title as string} aria-label={title as string}>
            <h3 className="m-0 mb-2 font-[family-name:var(--display)] text-base font-bold">{title as string}</h3>
            <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2 @5xl:grid-cols-3">
              {list.map((t) => {
                const flag = t.failed ? 'No se generó' : t.empty ? 'Incompleta' : '';
                const [d, c] = ICON[t.id] ?? ['M5 12h14', 'var(--muted)'];
                return (
                  <li key={t.id}>
                    <button onClick={() => onOpen(t.id)} className="group flex h-full w-full cursor-pointer items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3.5 text-left transition-all hover:-translate-y-0.5 hover:bg-[var(--panel-2)]">
                      <span className="grid size-10 flex-none place-items-center rounded-xl" style={{ background: tint(c, 16), color: c }}><Ico d={d} size={20} c={c} /></span>
                      <span className="min-w-0 flex-1">
                        <b className="block font-[family-name:var(--display)] text-[15px] leading-tight">{t.label}</b>
                        <span className="mt-0.5 block text-[13px] leading-snug text-[var(--muted)]">{ABOUT[t.id] ?? 'Análisis complementario.'}</span>
                      </span>
                      {flag ? <span className="flex-none rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tint('var(--warn)', 16), color: 'var(--warn)' }}>{flag}</span> : <span className="flex-none self-center text-[var(--faint)] transition-transform group-hover:translate-x-0.5"><Ico d="M5 12h14m0 0-6-6m6 6-6 6" size={16} c="currentColor" /></span>}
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
