import { useId, useMemo, type ReactNode } from 'react';
import { catVar, codeCat } from '../lib/cat';
import { clean, noData, type Table } from '../lib/mdtables';
import { best, cut, edgePath, layoutColumns, levelsOf, norm, toks, wrap, type Box } from '../lib/uml';

/** Diagramas UML generados con los datos de las tablas de la arquitectura de S/TD. Cada nodo o enlace abre su fila con `onPick`. */

export type DiagramProps = { t: Table; mm?: string; big?: boolean; onPick: (i: number) => void };

const VITAL = /\b(?:F[OA]|D[OA])\s?\d{1,2}\b/;
const vitalOf = (s = '') => (VITAL.exec(s)?.[0] ?? '').replace(/\s/g, '').toUpperCase();
const ink = (v: string) => ({ ['--q' as string]: v ? catVar(codeCat(v)) : 'var(--muted)' });
const isNew = (s = '') => /nuevo/i.test(s);

function Svg({ w, h, big, label, children }: { w: number; h: number; big?: boolean; label: string; children: (m: { open: string; fill: string }) => ReactNode }) {
  const id = useId().replace(/\W/g, '');
  const m = { open: `${id}o`, fill: `${id}f` };
  return (
    <svg className={`u-svg${big ? ' big' : ''}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label} style={big ? { aspectRatio: `${w} / ${h}` } : undefined}>
      <defs>
        <marker id={m.open} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M1.5 1.5 9 5l-7.5 3.5" className="u-ao" /></marker>
        <marker id={m.fill} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0 10 5 0 10z" className="u-af" /></marker>
      </defs>
      {children(m)}
    </svg>
  );
}

function Hit({ onPick, i, label, children }: { onPick: (i: number) => void; i: number; label: string; children: ReactNode }) {
  return <g className="u-hit" role="button" tabIndex={0} aria-label={label} onClick={() => onPick(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPick(i))}>{children}</g>;
}
const Lines = ({ lines, x, y, lh = 14, cls = 'u-t' }: { lines: string[]; x: number; y: number; lh?: number; cls?: string }) => (
  <text className={cls} x={x} y={y} textAnchor="middle">{lines.map((l, k) => <tspan key={k} x={x} dy={k ? lh : 0}>{l}</tspan>)}</text>
);

/* ------------------------------------------------------------ 3.1 capas (paquetes) */
export function LayersDiagram({ t, onPick }: DiagramProps) {
  return (
    <div className="u-layers">
      {t.rows.map((r, i) => {
        const nuevo = isNew(r[2]), first = clean(r[1]).split(/[;.]\s/)[0];
        return (
          <button type="button" key={i} className={`u-layer${nuevo ? ' new' : ''}`} onClick={() => onPick(i)}>
            <span className="u-pkg"><small>«capa»</small><b>{r[0]}</b><span className="u-tags">{r[3].split(/[,;]/).map((v) => v.trim()).filter((v) => VITAL.test(v)).map((v) => <code key={v} style={ink(vitalOf(v))}>{v}</code>)}</span></span>
            <span className="u-lc">{noData(first) ? 'Sin evidencia verificable' : first}</span>
            <em className={nuevo ? 'new' : ''}>{nuevo ? 'Nuevo' : 'Existente'}</em>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ 3.2 actividad con carriles */
export function ActivityDiagram({ t, mm, big, onPick }: DiagramProps) {
  const g = useMemo(() => {
    const rows = t.rows, n = rows.length;
    const lane: number[] = rows.map((r) => { const k = norm(r[1]); return k.startsWith('estrat') ? 0 : k.startsWith('apoyo') ? 2 : 1; });
    let edges = [...(mm ?? '').matchAll(/[A-Za-z]+(\d+)\s*(?:\[[^\]]*\])?\s*-+>\s*[A-Za-z]+(\d+)/g)].map((m) => [+m[1] - 1, +m[2] - 1] as [number, number]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && a !== b);
    if (!edges.length) for (let i = 1; i < n; i++) if (vitalOf(rows[i][4]) && vitalOf(rows[i][4]) === vitalOf(rows[i - 1][4])) edges.push([i - 1, i]);
    edges = edges.filter(([a, b], k) => edges.findIndex(([c, d]) => c === a && d === b) === k);
    const lv = levelsOf(n, edges).map((v) => v + 1), L = Math.max(0, ...lv) + 2;
    const NW = 156, NH = 60, GX = 34, HEAD = 34, SMALL = 26;
    const colW = Array.from({ length: L }, (_, l) => (l === 0 || l === L - 1 ? SMALL : NW));
    const colX: number[] = []; let x = HEAD + 14;
    colW.forEach((w, l) => { colX[l] = x; x += w + GX; });
    const W = x - GX + 14;
    const used = [0, 1, 2].filter((k) => lane.includes(k));
    const slot = rows.map(() => 0), cnt: Record<string, number> = {};
    rows.forEach((_, i) => { const key = `${lane[i]}-${lv[i]}`; slot[i] = cnt[key] ?? 0; cnt[key] = slot[i] + 1; });
    const laneH = used.map((k) => Math.max(1, ...rows.map((_, i) => (lane[i] === k ? cnt[`${k}-${lv[i]}`] : 0))) * (NH + 12) + 16);
    const laneY: number[] = []; let yy = 0; laneH.forEach((h, j) => { laneY[j] = yy; yy += h; });
    const box = rows.map((_, i): Box => { const j = used.indexOf(lane[i]); return { x: colX[lv[i]], y: laneY[j] + 8 + slot[i] * (NH + 12) + (laneH[j] - 16 - cnt[`${lane[i]}-${lv[i]}`] * (NH + 12) + 12) / 2, w: NW, h: NH }; });
    const hasIn = new Set(edges.map((e) => e[1])), hasOut = new Set(edges.map((e) => e[0]));
    const src = rows.map((_, i) => i).filter((i) => !hasIn.has(i)), snk = rows.map((_, i) => i).filter((i) => !hasOut.has(i));
    const mid = (i: number) => box[i].y + NH / 2;
    const ini = { x: colX[0] + SMALL / 2, y: src.length ? mid(src[0]) : laneH[0] / 2 };
    const fin = { x: colX[L - 1] + SMALL / 2, y: snk.length ? mid(snk[0]) : laneH[0] / 2 };
    return { rows, lane, used, laneY, laneH, box, edges, src, snk, ini, fin, W, H: yy, NH };
  }, [t, mm]);
  const names: Record<number, string> = { 0: 'Estratégicos', 1: 'Misionales', 2: 'De apoyo' };
  const link = (x1: number, y1: number, x2: number, y2: number) => { const dx = Math.max(16, (x2 - x1) / 2); return `M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`; };
  return (
    <Svg w={g.W} h={g.H} big={big} label="Diagrama BPMN de los procesos empresariales">
      {(m) => (
        <>
          {g.used.map((k, j) => (
            <g key={k}>
              <rect className="u-lane" x={0} y={g.laneY[j]} width={g.W} height={g.laneH[j]} />
              <rect className="u-lane-h" x={0} y={g.laneY[j]} width={34} height={g.laneH[j]} />
              <text className="u-s" transform={`translate(21 ${g.laneY[j] + g.laneH[j] / 2}) rotate(-90)`} textAnchor="middle">{names[k]}</text>
            </g>))}
          {g.edges.map(([a, b], k) => <path key={k} className="u-line" d={link(g.box[a].x + g.box[a].w, g.box[a].y + g.NH / 2, g.box[b].x, g.box[b].y + g.NH / 2)} markerEnd={`url(#${m.fill})`} />)}
          {g.src.map((i) => <path key={'s' + i} className="u-line" d={link(g.ini.x + 8, g.ini.y, g.box[i].x, g.box[i].y + g.NH / 2)} markerEnd={`url(#${m.fill})`} />)}
          {g.snk.map((i) => <path key={'k' + i} className="u-line" d={link(g.box[i].x + g.box[i].w, g.box[i].y + g.NH / 2, g.fin.x - 10, g.fin.y)} markerEnd={`url(#${m.fill})`} />)}
          <circle cx={g.ini.x} cy={g.ini.y} r={9} className="u-ev" />
          <circle cx={g.fin.x} cy={g.fin.y} r={9} className="u-ev end" />
          {g.rows.map((r, i) => { const b = g.box[i], v = vitalOf(r[4]); return (
            <Hit key={i} onPick={onPick} i={i} label={r[0]}>
              <rect className="u-box u-q" style={ink(v)} x={b.x} y={b.y} width={b.w} height={b.h} rx={10} />
              <Lines lines={wrap(r[0], 23, 3)} x={b.x + b.w / 2} y={b.y + (wrap(r[0], 23, 3).length > 2 ? 18 : wrap(r[0], 23, 3).length > 1 ? 26 : 34)} lh={14} />
              {v && <text className="u-v" x={b.x + b.w - 10} y={b.y + 13} textAnchor="end" style={ink(v)}>{v}</text>}
            </Hit>); })}
        </>)}
    </Svg>
  );
}

/* ------------------------------------------------------------ 3.3 casos de uso */
export function UseCaseDiagram({ t, big, onPick }: DiagramProps) {
  const g = useMemo(() => {
    const rows = t.rows, STEP = 62, TOP = 62, AX = 64, BX = 168, BW = 392;
    const actors: { name: string; ys: number[] }[] = [];
    rows.forEach((r, i) => {
      const key = norm(r[1]); let a = actors.find((x) => norm(x.name) === key);
      if (!a) { a = { name: r[1], ys: [] }; actors.push(a); }
      a.ys.push(TOP + i * STEP);
    });
    const ay = actors.map((a) => a.ys.reduce((s, v) => s + v, 0) / a.ys.length);
    const order = ay.map((_, i) => i).sort((a, b) => ay[a] - ay[b]);
    let last = -Infinity; order.forEach((i) => { ay[i] = Math.max(ay[i], last + 92); last = ay[i]; });
    return { rows, actors, ay, H: Math.max(TOP + (rows.length - 1) * STEP + 56, Math.max(...ay) + 70), BX, BW, TOP, STEP, AX };
  }, [t]);
  const cx = g.BX + g.BW / 2;
  return (
    <Svg w={g.BX + g.BW + 16} h={g.H} big={big} label="Diagrama de casos de uso">
      {() => (
        <>
          <rect className="u-bound" x={g.BX} y={10} width={g.BW} height={g.H - 20} rx={18} />
          <text className="u-s" x={g.BX + 16} y={30}>«sistema» Sistemas y tecnologías digitales</text>
          {g.rows.map((r, i) => g.actors.map((a, k) => (norm(a.name) === norm(r[1]) ? <line key={`${i}-${k}`} className="u-line" x1={g.AX + 12} y1={g.ay[k] - 6} x2={cx - 150} y2={g.TOP + i * g.STEP} /> : null)))}
          {g.actors.map((a, k) => (
            <g key={a.name} transform={`translate(${g.AX} ${g.ay[k]})`}>
              <circle className="u-actor" cx={0} cy={-26} r={9} />
              <path className="u-actor" d="M0 -17V10M-15 -8H15M0 10L-12 28M0 10L12 28" />
              <Lines lines={wrap(a.name, 16, 2)} x={0} y={44} lh={13} cls="u-s c" />
            </g>))}
          {g.rows.map((r, i) => { const y = g.TOP + i * g.STEP, v = vitalOf(r[4]), ls = wrap(r[2], 36, 2); return (
            <Hit key={i} onPick={onPick} i={i} label={`${r[0]}: ${r[2]}`}>
              <ellipse className="u-box u-q" style={ink(v)} cx={cx} cy={y} rx={150} ry={25} />
              <text className="u-v" x={cx - 132} y={y - 12} style={ink(v)}>{r[0]}</text>
              <Lines lines={ls} x={cx + 6} y={y + (ls.length > 1 ? -2 : 4)} lh={13} />
            </Hit>); })}
        </>)}
    </Svg>
  );
}

/* ------------------------------------------------------------ 3.4 componentes por fase */
export function ComponentDiagram({ t, big, onPick }: DiagramProps) {
  const g = useMemo(() => {
    const rows = t.rows, names = rows.map((r) => r[0]);
    const fase = rows.map((r) => +(/\d/.exec(r[4])?.[0] ?? 1));
    const uf = [...new Set(fase)].sort((a, b) => a - b);
    const level = fase.map((f) => uf.indexOf(f));
    const ext: string[] = [], pairs: [number, number][] = [];
    rows.forEach((r, i) => {
      r[3].split(/,|;|\/|\s+y\s+|\s+e\s+/i).map(clean).filter((p) => p && !noData(p)).forEach((p) => {
        let j = best(p, names);
        if (j === i) return;
        if (j < 0) { let k = ext.findIndex((e) => best(p, [e]) === 0); if (k < 0 && ext.length < 3 && toks(p).length) { ext.push(p); k = ext.length - 1; } if (k < 0) return; j = rows.length + k; }
        if (!pairs.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) pairs.push([i, j]);
      });
    });
    const N = rows.length + ext.length;
    const lvAll = [...level, ...ext.map(() => uf.length)];
    const adj: number[][] = Array.from({ length: N }, () => []);
    pairs.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
    const w = lvAll.map((_, i) => (i < rows.length ? 190 : 140)), h = lvAll.map((_, i) => (i < rows.length ? 64 : 44));
    const L = layoutColumns({ level: lvAll, w, h, adj, gx: 70, gy: 22, pad: 12, top: 30 });
    return { rows, ext, pairs, uf, lvAll, w, h, L, N };
  }, [t]);
  const box = (i: number): Box => ({ x: g.L.x[i], y: g.L.y[i], w: g.w[i], h: g.h[i] });
  return (
    <Svg w={g.L.W} h={g.L.H} big={big} label="Diagrama de componentes de las aplicaciones">
      {() => (
        <>
          {g.uf.map((f, l) => <text key={f} className="u-s c" x={g.L.colX[l] + g.L.colW[l] / 2} y={16}>Fase {f}</text>)}
          {g.ext.length > 0 && <text className="u-s c" x={g.L.colX[g.uf.length] + g.L.colW[g.uf.length] / 2} y={16}>Externo</text>}
          {g.pairs.map(([a, b], k) => <path key={k} className="u-line" d={edgePath(box(a), box(b)).d} />)}
          {g.rows.map((r, i) => { const b = box(i), nuevo = isNew(r[2]), ls = wrap(r[0], 21, 2); return (
            <Hit key={i} onPick={onPick} i={i} label={r[0]}>
              <rect className={`u-box ${nuevo ? 'u-new' : ''}`} x={b.x} y={b.y} width={b.w} height={b.h} rx={10} />
              <rect className="u-ico" x={b.x + b.w - 26} y={b.y + 8} width={15} height={11} rx={1.5} /><rect className="u-ico" x={b.x + b.w - 30} y={b.y + 11} width={7} height={3} /><rect className="u-ico" x={b.x + b.w - 30} y={b.y + 16} width={7} height={3} />
              <text className="u-s" x={b.x + 12} y={b.y + 15}>{nuevo ? '«nuevo»' : '«existente»'}</text>
              <text className="u-t" x={b.x + 12} y={b.y + 34}>{ls.map((l, k) => <tspan key={k} x={b.x + 12} dy={k ? 14 : 0}>{l}</tspan>)}</text>
            </Hit>); })}
          {g.ext.map((e, k) => { const b = box(g.rows.length + k); return (
            <g key={e}><rect className="u-box u-ext" x={b.x} y={b.y} width={b.w} height={b.h} rx={10} /><text className="u-s" x={b.x + 10} y={b.y + 15}>«externo»</text><Lines lines={wrap(e, 18, 1)} x={b.x + b.w / 2} y={b.y + 33} /></g>); })}
        </>)}
    </Svg>
  );
}

/* ------------------------------------------------------------ 3.5 clases */
export function ClassDiagram({ t, big, onPick }: DiagramProps) {
  const g = useMemo(() => {
    const rows = t.rows, stems = rows.map((r) => toks(r[0]));
    const edges: { a: number; b: number; label: string }[] = [];
    rows.forEach((r, i) => {
      const words = r[3].split(/\s+/).filter(Boolean), wt = words.map((w) => toks(w)[0] ?? '');
      let pick = -1, bestN = 0;
      stems.forEach((s, j) => { if (j !== i && s.length && s.every((x) => wt.includes(x)) && s.length > bestN) { pick = j; bestN = s.length; } });
      if (pick < 0) return;
      const at = Math.min(...stems[pick].map((x) => wt.indexOf(x)));
      edges.push({ a: i, b: pick, label: words.slice(0, at).join(' ') });
    });
    const attrs = rows.map((r) => r[1].split(/[,;]/).map(clean).filter(Boolean).slice(0, 6));
    const w = rows.map(() => 180), h = rows.map((_, i) => 44 + Math.max(1, attrs[i].length) * 17 + 8);
    const adj: number[][] = Array.from({ length: rows.length }, () => []);
    edges.forEach((e) => { adj[e.a].push(e.b); adj[e.b].push(e.a); });
    const level = levelsOf(rows.length, edges.map((e) => [e.a, e.b] as [number, number]));
    return { rows, edges, attrs, w, h, L: layoutColumns({ level, w, h, adj, gx: 64, gy: 22, pad: 12 }) };
  }, [t]);
  const box = (i: number): Box => ({ x: g.L.x[i], y: g.L.y[i], w: g.w[i], h: g.h[i] });
  return (
    <Svg w={g.L.W} h={g.L.H} big={big} label="Diagrama de clases de las entidades empresariales">
      {(m) => (
        <>
          {g.edges.map((e, k) => { const p = edgePath(box(e.a), box(e.b)); return (
            <g key={k}><path className="u-line" d={p.d} markerEnd={`url(#${m.open})`} />{e.label && <text className="u-s c u-lbl" x={p.mx} y={p.my - 5}>{cut(e.label, 18)}</text>}</g>); })}
          {g.rows.map((r, i) => { const b = box(i); return (
            <Hit key={i} onPick={onPick} i={i} label={r[0]}>
              <rect className="u-box" x={b.x} y={b.y} width={b.w} height={b.h} rx={6} />
              <rect className="u-lane-h" x={b.x} y={b.y} width={b.w} height={36} rx={6} /><rect className="u-lane-h" x={b.x} y={b.y + 24} width={b.w} height={12} />
              <line className="u-div" x1={b.x} y1={b.y + 36} x2={b.x + b.w} y2={b.y + 36} />
              <text className="u-t" x={b.x + b.w / 2} y={b.y + 23} textAnchor="middle">{cut(r[0], 22)}</text>
              {g.attrs[i].map((a, k) => <text key={k} className="u-s" x={b.x + 10} y={b.y + 56 + k * 17}>{'+ ' + cut(a, 26)}</text>)}
            </Hit>); })}
        </>)}
    </Svg>
  );
}

/* ------------------------------------------------------------ 3.6 despliegue / comunicaciones */
export function DeploymentDiagram({ t, mm, big, onPick }: DiagramProps) {
  const g = useMemo(() => {
    const names: string[] = [];
    const idx = (raw: string) => {
      const tk = toks(raw);
      for (let i = 0; i < names.length; i++) {
        const o = toks(names[i]), [s, l] = tk.length <= o.length ? [tk, o] : [o, tk];
        if (s.length && s.every((x) => l.includes(x)) && (s.length >= 2 || s.length === l.length)) { if (raw.length > names[i].length) names[i] = raw; return i; }
      }
      names.push(raw); return names.length - 1;
    };
    const links: { a: number; b: number; row: number }[] = [];
    const rows = t.rows;
    /* 1) El diagrama Mermaid que trae el agente es la fuente más fiable de los enlaces; los nombres se toman de la tabla (con tildes). */
    const lab: Record<string, string> = {};
    for (const m of (mm ?? '').matchAll(/\b([A-Za-z]\w*)\s*\[\s*"?([^\]"]+?)"?\s*\]/g)) lab[m[1]] = clean(m[2]);
    const pieces = rows.flatMap((r) => r[1].split(/→|->|=>|➜|\s+a\s+|\s+y\s+/i).map(clean).filter(Boolean));
    const nice = (id: string) => { const l = lab[id] ?? id, j = best(l, pieces); return j >= 0 && toks(pieces[j]).length <= toks(l).length + 2 ? pieces[j] : l; };
    const has = (txt: string, label: string) => { const a = toks(txt), b = toks(label); return b.length > 0 && b.every((x) => a.includes(x)); };
    const mEdges: [string, string][] = [];
    for (const line of (mm ?? '').split('\n')) {
      const ids = line.split(/-+>/).map((seg) => /[A-Za-z]\w*/.exec(seg.replace(/\|[^|]*\|/g, ''))?.[0] ?? '');
      for (let k = 0; k + 1 < ids.length; k++) if (ids[k] && ids[k + 1]) mEdges.push([ids[k], ids[k + 1]]);
    }
    mEdges.forEach(([a, b], k) => {
      let row = mEdges.length === rows.length ? k : rows.findIndex((r) => has(r[1], lab[a] ?? '') && has(r[1], lab[b] ?? ''));
      if (row < 0) row = -1;
      links.push({ a: idx(nice(a)), b: idx(nice(b)), row });
    });
    /* 2) Sin Mermaid: «A → B», «A a B» o «A y B» en la tabla. */
    if (!links.length) rows.forEach((r, row) => {
      const parts = r[1].split(/→|->|=>|➜/).map(clean).filter(Boolean);
      const two = parts.length > 1 ? parts : r[1].split(/\s+a\s+/i).length === 2 ? r[1].split(/\s+a\s+/i).map(clean) : r[1].split(/\s+y\s+/i).map(clean);
      for (let k = 0; k + 1 < two.length; k++) if (two[k] && two[k + 1]) links.push({ a: idx(two[k]), b: idx(two[k + 1]), row });
    });
    const N = names.length;
    const adj: number[][] = Array.from({ length: N }, () => []);
    links.forEach((e) => { adj[e.a].push(e.b); adj[e.b].push(e.a); });
    /* Las cadenas largas se pliegan en 3 columnas para que el diagrama no quede ancho y diminuto. */
    const level = levelsOf(N, links.map((e) => [e.a, e.b] as [number, number])).map((l) => l % 3);
    const w = names.map(() => 164), h = names.map(() => 52);
    return { names, links, w, h, L: layoutColumns({ level, w, h, adj, gx: 128, gy: 40, pad: 18 }) };
  }, [t, mm]);
  if (!g.links.length) return <p className="u-none">No se pudieron identificar los enlaces de comunicación.</p>;
  const box = (i: number): Box => ({ x: g.L.x[i], y: g.L.y[i], w: g.w[i], h: g.h[i] });
  return (
    <Svg w={g.L.W + 8} h={g.L.H + 8} big={big} label="Diagrama de despliegue de las comunicaciones">
      {(m) => (
        <>
          {g.links.map((e, k) => { const p = edgePath(box(e.a), box(e.b)), r = t.rows[e.row] ?? ['', '', 'Dato no disponible'], med = noData(r[2]) ? '' : cut(clean(r[2]).split(/[;:]/)[0], 20), wd = Math.max(34, med.length * 5.6 + 14); return (
            <Hit key={k} onPick={(i) => i >= 0 && onPick(i)} i={e.row} label={`Enlace ${r[0]}`}>
              <path className="u-line" d={p.d} markerEnd={`url(#${m.open})`} />
              <path className="u-hitpath" d={p.d} />
              {r[0] && <rect className="u-pill" x={p.mx - wd / 2} y={p.my - (med ? 15 : 10)} width={wd} height={med ? 30 : 20} rx={9} />}
              <text className="u-v c" x={p.mx} y={p.my + (med ? -2 : 4)} textAnchor="middle" style={{ fill: 'var(--accent)' }}>{r[0]}</text>
              {med && <text className="u-s c" x={p.mx} y={p.my + 10}>{med}</text>}
            </Hit>); })}
          {g.names.map((n0, i) => { const n = n0.charAt(0).toUpperCase() + n0.slice(1), b = box(i), ls = wrap(n, 22, 2); return (
            <g key={n}>
              <path className="u-box" d={`M${b.x} ${b.y}l9 -8h${b.w}l-9 8zM${b.x + b.w} ${b.y}l9 -8v${b.h}l-9 8z`} />
              <rect className="u-box" x={b.x} y={b.y} width={b.w} height={b.h} />
              <text className="u-s" x={b.x + 8} y={b.y + 12}>«nodo»</text>
              <Lines lines={ls} x={b.x + b.w / 2} y={b.y + (ls.length > 1 ? 27 : 34)} />
            </g>); })}
        </>)}
    </Svg>
  );
}
