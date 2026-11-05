import { useMemo, useState } from 'react';
import { parseRefs } from '../lib/refs';
import type { Empresa } from '../lib/types';
import { fichaRows } from '../lib/workspace';
import { Markdown } from './Markdown';
import { Ico } from './PestelView';

const IC = {
  pin: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
  brief: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z',
};

const good = (v: string) => /^(activo|habido)$/i.test(v);
const bad = (v: string) => /^(no habido|no hallado|baja|suspendido|inactivo)/i.test(v);

type Part = { key: 'vision' | 'mision' | 'valores'; title: string; color: string; tint: string; icon: string; md: string };
const META = {
  vision: { title: 'Visión', color: '#0096C7', tint: 'rgba(0,180,216,.1)', icon: IC.eye },
  mision: { title: 'Misión', color: '#059669', tint: 'rgba(16,185,129,.1)', icon: IC.flag },
  valores: { title: 'Valores', color: '#D97706', tint: 'rgba(245,158,11,.1)', icon: IC.heart },
};

/** Divide «Misión, visión y valores» en sus tres bloques; si el formato no se reconoce devuelve null y se muestra el Markdown tal cual. */
function parseMvv(md: string): Part[] | null {
  const lines = md.split('\n');
  const head = /^\s*(?:#{2,5}\s*|\*\*\s*|[-*]\s+\*\*\s*)?(visi[oó]n|misi[oó]n|valores)\b[^\n]*$/i;
  const parts: { key: Part['key']; body: string[] }[] = [];
  for (const l of lines) {
    const m = head.exec(l);
    const isHead = m && (/^\s*#{2,5}\s/.test(l) || (/^\s*(?:[-*]\s+)?\*\*/.test(l) && l.replace(/\*\*/g, '').trim().length < 40));
    if (m && isHead) {
      const k = m[1].toLowerCase().startsWith('vis') ? 'vision' : m[1].toLowerCase().startsWith('mis') ? 'mision' : 'valores';
      const rest = /^\s*#/.test(l) ? '' : l.replace(/^\s*(?:[-*]\s+)?\*\*[^*]*\*\*:?\s*/, '');
      parts.push({ key: k, body: rest ? [rest] : [] });
    } else if (parts.length) parts[parts.length - 1].body.push(l);
  }
  const out = parts.map((p) => ({ ...META[p.key], key: p.key, md: p.body.join('\n').trim() })).filter((p) => p.md);
  return out.length ? out : null;
}

interface Site { url: string; label: string; origin: string }
const STOP = new Set(['sociedad', 'anonima', 'cerrada', 'empresa', 'compania', 'grupo', 'peru', 'sac', 'srl', 'eirl', 'sa']);
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const clean = (u: string) => u.replace(/[.,;:)\]]+$/, '');
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

/** Sitios para mostrar: primero el oficial de la ficha, luego los de las referencias y la sección Empresa que parecen de la propia empresa. */
function candidateSites(name: string, ficha: string, empresaMd: string, refsMd: string): Site[] {
  const toks = norm(name).split(/[^a-z0-9]+/).filter((t) => t.length > 3 && !STOP.has(t));
  const out: (Site & { score: number })[] = [];
  const add = (url: string, label: string, origin: string, base: number) => {
    const u = clean(url);
    if (!/^https?:\/\//i.test(u) || !hostOf(u)) return;
    const h = norm(hostOf(u)).replace(/\.[a-z.]+$/, '').replace(/[^a-z0-9]/g, '');
    const hit = toks.some((t) => h.includes(t) || (h.length > 3 && t.includes(h)));
    if (out.some((x) => hostOf(x.url) === hostOf(u))) return;
    out.push({ url: u, label, origin, score: base + (hit ? 100 : 0) });
  };
  if (ficha) add(/^https?:/i.test(ficha) ? ficha : `https://${ficha}`, 'Sitio oficial', 'Ficha de la empresa', 1000);
  (empresaMd.match(/https?:\/\/[^\s)>\]]+/g) ?? []).forEach((u) => add(u, hostOf(clean(u)), 'Sección Empresa', 50));
  parseRefs(refsMd)?.items.forEach((r) => { if (r.url) add(r.url, r.author.split(/[.,(]/)[0].trim() || hostOf(r.url), 'Referencias', r.group === 'otros' ? 30 : r.group === 'estado' ? 10 : 0); });
  return out.sort((a, b) => b.score - a.score).slice(0, 6);
}
const domainOf = (href: string) => { try { return new URL(href).hostname.replace(/^www\./, ''); } catch { return href; } };

export function EmpresaView({ emp, md, refs = '' }: { emp: Empresa; md: string; extra?: string; refs?: string }) {
  const rows = Object.fromEntries(fichaRows(emp));
  const name = rows['Razón social'] || rows['Nombre comercial'] || 'Empresa';
  const parts = useMemo(() => parseMvv(md.replace(/^##[^\n]*\n+/, '')), [md]);
  const [live, setLive] = useState(true);
  const [open, setOpen] = useState<string>('');
  const [shot, setShot] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const url = rows['Sitio web'];
  const sites = useMemo(() => candidateSites(name, url && !/^[a-z][a-z0-9+.-]*:/i.test(url) || /^https?:/i.test(url ?? '') ? url : '', md, refs), [name, url, md, refs]);
  const [pick, setPick] = useState(0);
  const site = sites[Math.min(pick, sites.length - 1)];
  const href = site?.url ?? '';
  const estado = rows['Estado'], cond = rows['Condición'];
  const chip = (v: string) => `rounded-full px-2.5 py-0.5 text-[11px] font-bold ${good(v) ? 'bg-emerald-500/15 text-emerald-700' : bad(v) ? 'bg-rose-500/15 text-rose-700' : 'bg-[var(--panel-3)] text-stone-600'}`;

  return (
    <div className="tw-iso space-y-3 text-[var(--text)]">
      <section className="rounded-2xl border border-stone-200 bg-[var(--panel)] p-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-12 flex-none place-items-center rounded-2xl bg-[var(--panel-3)] font-[family-name:var(--display)] text-2xl font-bold" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-[1_1_18rem]">
            <span className="text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">Perfil de la empresa</span>
            <h2 className="m-0 break-words font-[family-name:var(--display)] text-xl font-bold leading-tight tracking-tight sm:text-2xl">{name}</h2>
            {rows['Nombre comercial'] && rows['Nombre comercial'] !== name && <p className="m-0 mt-0.5 text-sm text-stone-600">Nombre comercial: <b className="text-[var(--text)]">{rows['Nombre comercial']}</b></p>}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {rows['RUC'] && <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-0.5 font-mono text-[12px] font-bold">RUC {rows['RUC']}</span>}
              {estado && <span className={chip(estado)}>● {estado}</span>}
              {cond && <span className={chip(cond)}>● {cond}</span>}
            </div>
          </div>
          {href && <a href={href} target="_blank" rel="noreferrer noopener" className="flex flex-none items-center gap-2 rounded-lg bg-[var(--solid-bg)] px-4 py-2.5 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]"><Ico d={IC.link} size={16} />{site?.label === 'Sitio oficial' ? 'Sitio oficial' : 'Abrir sitio'}<Ico d="M14 4h6v6M20 4 10 14" size={14} /></a>}
        </div>
      </section>

      <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          {(rows['Giro'] || rows['Dirección'] || rows['Dato SUNAT del']) && <dl className="m-0 grid content-start gap-2 rounded-2xl border border-stone-200 bg-[var(--panel)] p-3">
            {([['Giro', rows['Giro'], IC.brief], ['Dirección', rows['Dirección'], IC.pin], ['Dato SUNAT del', rows['Dato SUNAT del'], IC.cal]] as const).filter((x) => x[1]).map(([l, v, ic]) => (
              <div key={l} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-7 flex-none place-items-center rounded-lg bg-[var(--panel-3)] text-stone-600"><Ico d={ic} size={16} /></span>
                <div className="min-w-0"><dt className="text-[11px] font-bold uppercase tracking-[.1em] text-stone-500">{l}</dt><dd className="m-0 text-sm font-semibold leading-snug">{v}</dd></div>
              </div>
            ))}
          </dl>}
              {md.trim() && (parts ? (
                <div className="flex flex-col gap-3" aria-label="Misión, visión y valores">
                  {parts.map((p) => {
                    const long = p.md.length > 200, expanded = open === p.key;
                    return (
                      <article key={p.key} className="flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-[var(--panel)] p-3">
                        <div className="mb-1 flex items-center gap-2.5">
                          <span className="grid size-8 place-items-center rounded-full" style={{ background: p.tint, color: p.color }}><Ico d={p.icon} size={17} /></span>
                          <h4 className="m-0 font-[family-name:var(--display)] text-base font-bold">{p.title}</h4>
                        </div>
                        <div className="relative">
                          <div className={`text-sm leading-relaxed [&_li]:marker:text-[var(--faint)] [&_p]:mb-1.5 [&_ul]:list-disc [&_ul]:space-y-0.5 [&_ul]:pl-5 ${expanded ? '' : 'max-h-[5.6rem] overflow-hidden'}`}><Markdown text={p.md} /></div>
                          {!expanded && long && <span className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[var(--panel)] to-transparent" />}
                        </div>
                        {long && <button onClick={() => setOpen(expanded ? '' : p.key)} aria-expanded={expanded} className="mt-1 cursor-pointer self-start text-xs font-bold text-stone-600 hover:underline">{expanded ? 'Ver menos' : 'Leer completo'}</button>}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-stone-200 bg-[var(--panel)] p-3.5 text-sm"><Markdown text={md.replace(/^##[^\n]*\n+/, '')} /></div>
              ))}

        </div>
          <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[var(--panel)]" aria-label="Sitio oficial de la empresa">
            <div className="flex items-center gap-2 border-b border-stone-200 bg-[var(--panel-2)] px-3 py-2">
              <span className="flex gap-1" aria-hidden="true"><i className="size-2.5 rounded-full bg-stone-300" /><i className="size-2.5 rounded-full bg-stone-300" /><i className="size-2.5 rounded-full bg-stone-300" /></span>
              <span className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-stone-200 bg-[var(--panel)] px-2.5 py-1 text-xs text-stone-600"><Ico d={IC.link} size={12} />
                {sites.length > 1 ? (
                  <select aria-label="Sitio a mostrar" value={pick} onChange={(e) => { setPick(+e.target.value); setShot(0); setLoaded(false); }} className="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-xs text-stone-700 outline-none">
                    {sites.map((x, i) => <option key={x.url} value={i}>{domainOf(x.url)} · {x.label === domainOf(x.url) ? x.origin : x.label}</option>)}
                  </select>
                ) : <span className="truncate">{href ? domainOf(href) : 'Sin sitio web registrado'}</span>}</span>
              {href && <button onClick={() => setLive((v) => !v)} aria-pressed={live} className="cursor-pointer rounded-md border border-stone-300 px-2 py-0.5 text-xs font-semibold hover:bg-[var(--panel-3)]">{live ? 'Ver captura' : 'Ver en vivo'}</button>}
              {href && <a href={href} target="_blank" rel="noreferrer noopener" className="rounded-md bg-[var(--solid-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)]">Abrir</a>}
            </div>
            <div className="relative min-h-[18rem] w-full flex-1 bg-[var(--panel-3)] lg:min-h-[26rem]">
              {href && live ? (
                <iframe src={href} title={`Sitio de ${name}`} loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-popups" className="absolute inset-0 size-full border-0 bg-white" />
              ) : href && shot < 2 ? (
                <>
                  {!loaded && <div className="absolute inset-0 animate-pulse bg-[var(--panel-3)]" aria-hidden="true" />}
                  <img key={`${href}-${shot}`} src={shot === 0 ? `https://image.thum.io/get/width/1200/crop/760/${href}` : `https://api.microlink.io/?url=${encodeURIComponent(href)}&screenshot=true&meta=false&embed=screenshot.url`}
                    alt={`Página principal de ${name}`} loading="lazy" referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setShot((n) => n + 1); }}
                    className={`absolute inset-0 size-full object-cover object-top transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`} />
                </>
              ) : (
                <div className="absolute inset-0 grid place-items-center p-4 text-center">
                  <div><span className="mx-auto grid size-16 place-items-center rounded-2xl bg-[var(--panel)] font-[family-name:var(--display)] text-3xl font-bold" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
                    <b className="mt-2 block font-[family-name:var(--display)] text-base">{name}</b>
                    <p className="m-0 mt-1 text-xs text-stone-500">{href ? 'No se pudo obtener la captura del sitio. Ábrelo o prueba la vista en vivo.' : 'No hay un sitio web en la ficha, las referencias ni la sección Empresa.'}</p></div>
                </div>
              )}
            </div>
            {href && <p className="m-0 border-t border-stone-200 px-3 py-1.5 text-[11px] text-stone-500">{site && site.label !== 'Sitio oficial' ? `Sitio tomado de: ${site.origin.toLowerCase()}. ` : ''}{live ? 'Vista en vivo: si aparece en blanco, el sitio no permite mostrarse aquí.' : 'Captura generada por un servicio externo (thum.io) a partir de la dirección pública del sitio.'}</p>}
          </section>
      </div>
    </div>
  );
}
