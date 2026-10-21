/** Lectura de la tabla de las 5 fuerzas de Porter del Markdown del analista. */
export type PorterKey = 'rivalidad' | 'entrantes' | 'proveedores' | 'clientes' | 'sustitutos';
export interface PorterForce { key: PorterKey | ''; n: number; name: string; sector: string; points: string[]; evidence: string[]; level: string; pressure: number; impl: string }
export interface Porter { entity: string; industry: string; forces: PorterForce[]; competitors: string; attractiveness: string; assumptions: string[] }

const plain = (c = '') => c.replace(/<br\s*\/?>/gi, ' ').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
const split = (l: string) => { let t = l.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|')) t = t.slice(0, -1); return t.split(/(?<!\\)\|/).map((c) => c.trim()); };
const isSep = (l = '') => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const KEYS: [PorterKey, RegExp][] = [['rivalidad', /rivalidad|competidores/], ['entrantes', /entrantes|nuevos/], ['proveedores', /proveedor/], ['clientes', /cliente|comprador/], ['sustitutos', /sustituto/]];
/** Presión (%) según el nivel declarado por el analista. */
export const pressureOf = (lvl: string) => { const n = norm(lvl); return /medio.?alto/.test(n) ? 70 : /medio.?bajo/.test(n) ? 35 : /alto/.test(n) ? 85 : /bajo/.test(n) ? 20 : 50; };
export const levelGroup = (lvl: string): 'alto' | 'medio' | 'bajo' => { const n = norm(lvl); return /alto/.test(n) ? 'alto' : /bajo/.test(n) ? 'bajo' : 'medio'; };

export function parsePorter(md: string): Porter | null {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((l, i) => l.includes('|') && isSep(lines[i + 1]) && /fuerza/i.test(l) && /nivel/i.test(l));
  if (start < 0) return null;
  const head = split(lines[start]).map(plain);
  const rows: string[][] = [];
  let end = start + 2;
  for (; end < lines.length && lines[end].trim() && lines[end].includes('|'); end++) rows.push(split(lines[end]));
  const col = (re: RegExp) => head.findIndex((h) => re.test(norm(h)));
  const cF = col(/fuerza/), cN = col(/nivel/), cE = col(/evidencia|cita|apa/), cI = col(/implicaci/);
  const cP = head.map((_, i) => i).filter((i) => ![cF, cN, cE, cI].includes(i));
  const forces: PorterForce[] = rows.map((r, i) => {
    const name = plain(r[cF]);
    const key: PorterKey | '' = KEYS.find(([, re]) => re.test(norm(name)))?.[0] ?? '';
    const ev = r[cE] ?? '';
    const chips = ev.match(/\([^()]*\d{4}[^()]*\)(?:\s*\[[^\]]*\])?|\([^()]*s\.\s?f\.[^()]*\)(?:\s*\[[^\]]*\])?/g)?.map((x) => plain(x)) ?? plain(ev).split(/;\s*/).filter(Boolean);
    const level = plain(r[cN]);
    return { key, n: i + 1, name, sector: plain(name.match(/\(([^)]+)\)/)?.[1] ?? ''), points: cP.map((c) => plain(r[c])).filter(Boolean), evidence: chips, level, pressure: pressureOf(level), impl: plain(r[cI]) };
  }).filter((f) => f.name);
  if (forces.length < 3) return null;
  const pre = lines.slice(0, start).join('\n'), post = lines.slice(end).join('\n');
  const grab = (txt: string, label: RegExp) => { const m = txt.match(new RegExp(`\\*{0,2}\\s*(?:${label.source})\\s*:?\\*{0,2}\\s*:?\\s*([^\\n]+)`, 'i')); return m ? plain(m[1]) : ''; };
  const sup = [...(pre + '\n' + post).matchAll(/\[Supuesto[^\]]*\]\s*([^.\n]*(?:\.|$))/gi)].map((m) => plain(m[0])).filter(Boolean);
  const entity = (head[cI] ?? '').match(/para\s+(.+)$/i)?.[1]?.trim() ?? '';
  return { entity, industry: grab(pre, /industria y mercado/), forces, competitors: grab(post, /competidores/), attractiveness: grab(post, /atractivo global de la industria|atractivo/), assumptions: [...new Set(sup)] };
}
