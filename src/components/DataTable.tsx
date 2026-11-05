import { Children, cloneElement, isValidElement, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';

type El = ReactElement<{ children?: ReactNode; rowSpan?: number; className?: string }>;
const els = (n: ReactNode) => Children.toArray(n).filter(isValidElement) as El[];
const text = (c: ReactNode): string => (typeof c === 'string' || typeof c === 'number' ? String(c) : Array.isArray(c) ? c.map(text).join('') : isValidElement(c) ? text((c.props as { children?: ReactNode }).children) : '');

const QUARTER = /^Q[1-4]\s*\d{4}$/i;
const NUMERIC = /^[\d.,\s%*]+(?:\s*(?:S\/|US\$|k|M|x|pts?))?$|^S\/\s*[\d.,\s–-]+[kM]?$/i;
const GROUPS: [RegExp, string][] = [[/fortaleza/i, 'f'], [/debilidad/i, 'd'], [/oportunidad/i, 'o'], [/amenaza/i, 'a']];

interface Parsed { head: El[]; rows: El[][] }
function parse(children: ReactNode): Parsed {
  const parts = els(children);
  const thead = parts.find((p) => p.type === 'thead');
  const tbody = parts.find((p) => p.type === 'tbody');
  const head = thead ? els(els(thead.props.children)[0]?.props.children) : [];
  const rows = tbody ? els(tbody.props.children).map((tr) => els(tr.props.children)) : [];
  return { head, rows };
}

type View = 'auto' | 'table' | 'cards';

/** Tabla del informe: ajusta al ancho disponible, alterna con tarjetas (la vista por defecto en pantallas angostas), funde celdas de grupo y dibuja cronogramas por trimestre. */
export function DataTable({ children }: ComponentProps<'table'>) {
  const { head, rows } = useMemo(() => parse(children), [children]);
  const box = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [view, setView] = useState<View>('auto');
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 640));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const heads = head.map((h) => text(h.props.children).trim());
  const cols = heads.length;
  const gantt = cols >= 5 && heads.filter((h) => QUARTER.test(h)).length >= 4;
  const body = rows.map((r) => r.map((c) => c.props.children));
  const first = body.map((r) => text(r[0]).trim());
  const grouped = !gantt && cols >= 3 && first.some((t) => !t) && first.some((t) => t);
  /* Texto de la primera columna repetido hacia abajo cuando la celda viene vacía (agrupación). */
  const filled = first.reduce<string[]>((acc, t, i) => (acc.push(t || acc[i - 1] || ''), acc), []);
  const numeric = heads.map((_, c) => {
    const vals = body.map((r) => text(r[c]).replace(/\*\*/g, '').trim()).filter(Boolean);
    return vals.length > 0 && c > 0 && vals.filter((v) => NUMERIC.test(v)).length / vals.length >= 0.8;
  });
  const canCards = !gantt && cols >= 3;
  const cards = canCards && (view === 'cards' || (view === 'auto' && narrow));
  const idLike = (t: string) => t.length > 0 && t.length <= 9 && !/\s{2,}/.test(t);

  const bar = canCards && (
    <div className="dt-bar" role="group" aria-label="Vista de la tabla">
      <button type="button" aria-pressed={!cards} onClick={() => setView('table')}>Tabla</button>
      <button type="button" aria-pressed={cards} onClick={() => setView('cards')}>Tarjetas</button>
    </div>
  );

  if (gantt) {
    const qIdx = heads.map((h, i) => (QUARTER.test(h) ? i : -1)).filter((i) => i >= 0);
    const labelCols = heads.map((_, i) => i).filter((i) => !qIdx.includes(i));
    return (
      <div className="table-block dt dt-gantt" ref={box}>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Cronograma (desplazable horizontalmente)">
          <table>
            <thead><tr>{labelCols.length > 0 && <th className="gt-name">{heads[labelCols[0]]}</th>}{qIdx.map((i) => <th key={i} className="gt-q">{(() => { const m = heads[i].match(/^(Q\d)\s*(\d{4})$/i); return m ? <>{m[1]}<small>{m[2]}</small></> : heads[i]; })()}</th>)}</tr></thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>
                  <td className="gt-name">{r[labelCols[0]]}{labelCols.length > 1 && <small>{labelCols.slice(1).map((c) => text(r[c]).trim()).filter(Boolean).join(' → ')}</small>}</td>
                  {qIdx.map((c) => {
                    const t = text(r[c]).trim();
                    const lvl = (t.match(/●/g) ?? []).length;
                    const tag = t.match(/\[([^\]]+)\]/)?.[1];
                    const done = /✓/.test(t) && !lvl;
                    return (
                      <td key={c} className={`gt-cell${lvl ? ` l${Math.min(lvl, 4)}` : done ? ' ok' : ''}`} title={t || 'Sin actividad'}>
                        {lvl > 0 ? <span>{tag ?? '●'}</span> : done ? <span aria-label="Operativo">✓</span> : <i aria-label="Sin actividad" />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="gt-legend" aria-hidden="true"><span><i className="l1" />Inicio</span><span><i className="l2" />Media</span><span><i className="l3" />Alta</span><span><i className="l4" />Crítica</span><span><i className="ok" />Operativo</span></div>
      </div>
    );
  }

  return (
    <div className="table-block dt" ref={box}>
      {bar}
      {cards ? (
        <div className="dt-cards">
          {body.map((r, ri) => {
            const L = grouped ? 1 : 0;
            const hasId = cols > L + 2 && idLike(text(r[L]).trim());
            const used = L + (hasId ? 2 : 1);
            const group = grouped ? filled[ri].replace(/\*\*/g, '') : '';
            const gk = GROUPS.find(([re]) => re.test(group))?.[1];
            return (
              <article key={ri} className={`dt-card${gk ? ` g-${gk}` : ''}`}>
                <header>
                  {group && <span className="dt-grp">{group}</span>}
                  {hasId && <span className="idtag">{r[L]}</span>}
                  <span className="dt-ttl">{r[hasId ? L + 1 : L]}</span>
                </header>
                <dl>
                  {heads.map((h, c) => (c < used || !text(r[c]).trim() ? null : <div key={c}><dt>{h}</dt><dd>{r[c]}</dd></div>))}
                </dl>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Tabla (desplazable horizontalmente)">
          <table>
            <thead><tr>{head.map((h, i) => cloneElement(h, { key: i, className: numeric[i] ? 'num' : undefined } as never))}</tr></thead>
            <tbody>
              {rows.map((r, ri) => {
                const total = /^\**total\b/i.test(first[ri]);
                const starts = grouped && first[ri] !== '';
                let span = 1;
                if (starts) while (ri + span < rows.length && first[ri + span] === '') span++;
                return (
                  <tr key={ri} className={`${total ? 'tot ' : ''}${starts ? 'grp-start' : ''}`}>
                    {r.map((c, ci) => {
                      if (grouped && ci === 0 && !starts) return null;
                      const gk = grouped && ci === 0 ? GROUPS.find(([re]) => re.test(first[ri]))?.[1] : '';
                      const cls = `${numeric[ci] ? 'num ' : ''}${gk ? `grp g-${gk}` : ''}`.trim();
                      return cloneElement(c, { key: ci, ...(grouped && ci === 0 ? { rowSpan: span } : {}), className: cls || undefined } as never);
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
