import { useMemo, useState } from 'react';
import { catTint, catVar, codeCat } from '../lib/cat';
import { parseInterp } from '../lib/interp';
import { parseKpi } from '../lib/kpi';
import type { Tab } from '../lib/workspace';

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

/**
 * Primera pestaña del informe: el mensaje en segundos para la alta dirección (declaración de estrategia y las 4 vitales)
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
  const long = (interp?.statement.length ?? 0) > 380;

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Resumen del análisis</h2>
        <p className="m-0 mt-1 text-sm text-[var(--muted)]">{name ? `${name}: ` : ''}lo esencial en un minuto. Cada bloque lleva a su sección completa.</p>
      </header>

      {interp?.statement ? (
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
          <h3 className="m-0 font-[family-name:var(--display)] text-base font-bold">{interp.statementTitle || 'Declaración de estrategia'}</h3>
          <p className={`m-0 mt-2 max-w-[75ch] text-[15px] leading-relaxed ${full || !long ? '' : 'line-clamp-5'}`}>{interp.statement}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {long && <button className="btn ghost sm" onClick={() => setFull((v) => !v)} aria-expanded={full}>{full ? 'Leer menos' : 'Leer completa'}</button>}
            <button className="btn ghost sm" onClick={() => onOpen('interp')}>Abrir interpretación</button>
          </div>
        </section>
      ) : null}

      {vitals.length > 0 && (
        <section aria-label="Estrategias vitales">
          <h3 className="m-0 mb-2 font-[family-name:var(--display)] text-base font-bold">Las 4 estrategias vitales</h3>
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {vitals.map(([code, v]) => (
              <li key={code} className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3">
                <span className="rounded-md px-1.5 py-0.5 font-mono text-xs font-bold" style={{ background: catTint(codeCat(code)), color: catVar(codeCat(code)) }}>{code}</span>
                <p className="m-0 mt-2 line-clamp-4 text-sm text-[var(--muted)]" title={stratOf(code)}>{stratOf(code)}</p>
                <b className="mt-2 block font-[family-name:var(--display)] text-xl">{fmt(v)}</b>
                <span className="text-xs text-[var(--muted)]">del peso Pareto</span>
              </li>
            ))}
          </ul>
          <p className="m-0 mt-2 text-xs text-[var(--muted)]">{vitals.length} de 16 estrategias concentran el impacto{kpis ? `; cada una tiene su KPI (${kpis.length} en total)` : ''}.</p>
        </section>
      )}


      {[['Documentos para la dirección', [1]], ['Anexos de análisis', [2]], ['Referencias', [3]], ['Empresa', [0]]].map(([title, gs]) => {
        const list = sections.filter((t) => (gs as number[]).includes(t.group ?? 2));
        if (!list.length) return null;
        return (
          <section key={title as string} aria-label={title as string}>
            <h3 className="m-0 mb-2 font-[family-name:var(--display)] text-base font-bold">{title as string}</h3>
            <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
              {list.map((t) => {
                const flag = t.failed ? 'No se generó' : t.empty ? 'Incompleta' : '';
                return (
                  <li key={t.id}>
                    <button onClick={() => onOpen(t.id)} className="flex h-full w-full cursor-pointer items-start justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 text-left transition-colors hover:bg-[var(--panel-2)]">
                      <span className="min-w-0">
                        <b className="block font-[family-name:var(--display)] text-[15px]">{t.label}</b>
                        <span className="mt-0.5 block text-[13px] leading-snug text-[var(--muted)]">{ABOUT[t.id] ?? 'Análisis complementario.'}</span>
                      </span>
                      {flag && <span className="flex-none rounded-full bg-[var(--panel-3)] px-2 py-0.5 text-[11px] font-bold text-[var(--warn)]">{flag}</span>}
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
