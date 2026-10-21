import { useMemo } from 'react';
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

function Detail({ label, value, icon, href }: { label: string; value: string; icon: string; href?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--panel)] p-4 shadow-sm">
      <div className="mb-1.5 flex items-center gap-2 text-stone-500"><Ico d={icon} size={16} /><small className="font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em]">{label}</small></div>
      {href ? <a className="break-all text-sm font-semibold text-[#0096C7] hover:underline" href={href} target="_blank" rel="noreferrer">{value}</a> : <p className="m-0 text-sm font-semibold leading-snug">{value}</p>}
    </div>
  );
}

export function EmpresaView({ emp, md }: { emp: Empresa; md: string; extra?: string }) {
  const rows = Object.fromEntries(fichaRows(emp));
  const name = rows['Razón social'] || rows['Nombre comercial'] || 'Empresa';
  const parts = useMemo(() => parseMvv(md.replace(/^##[^\n]*\n+/, '')), [md]);
  const url = rows['Sitio web'];
  const href = url && (/^https?:/i.test(url) ? url : `https://${url}`);
  const estado = rows['Estado'], cond = rows['Condición'];
  const chip = (v: string) => `rounded-full px-3 py-1 text-[11px] font-bold backdrop-blur-md ${good(v) ? 'bg-emerald-400/25 text-emerald-100' : bad(v) ? 'bg-rose-400/30 text-rose-100' : 'bg-white/20 text-white'}`;

  return (
    <div className="tw-iso space-y-6 text-[var(--text)]">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#1e293b] to-[#0369a1] p-6 text-white shadow-lg sm:p-8 md:rounded-tl-[4.5rem]">
        <div className="pointer-events-none absolute -right-12 -top-12 size-60 rounded-full bg-[#00B4D8]/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 size-52 rounded-full bg-[#10B981]/25 blur-3xl" />
        <span className="pointer-events-none absolute -bottom-8 right-4 select-none font-[family-name:var(--display)] text-[9rem] font-bold leading-none text-white/10" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
        <div className="relative flex flex-wrap items-center gap-5">
          <span className="grid size-20 flex-none place-items-center rounded-2xl bg-white/20 font-[family-name:var(--display)] text-4xl font-bold backdrop-blur-md">{name.trim().charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-black/25 px-3 py-1 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em]">Perfil de la empresa</span>
            <h2 className="mt-2 break-words font-[family-name:var(--display)] text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">{name}</h2>
            {rows['Nombre comercial'] && rows['Nombre comercial'] !== name && <p className="m-0 mt-1 text-sm text-white/80">Nombre comercial: <b className="text-white">{rows['Nombre comercial']}</b></p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {rows['RUC'] && <span className="rounded-full bg-white px-3 py-1 font-mono text-[12px] font-bold text-slate-900">RUC {rows['RUC']}</span>}
              {estado && <span className={chip(estado)}>● {estado}</span>}
              {cond && <span className={chip(cond)}>● {cond}</span>}
            </div>
          </div>
        </div>
      </section>

      {(rows['Giro'] || rows['Dirección'] || url || rows['Dato SUNAT del']) && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {rows['Giro'] && <Detail label="Giro" value={rows['Giro']} icon={IC.brief} />}
          {rows['Dirección'] && <Detail label="Dirección" value={rows['Dirección']} icon={IC.pin} />}
          {url && <Detail label="Sitio web" value={url} icon={IC.link} href={href} />}
          {rows['Dato SUNAT del'] && <Detail label="Dato SUNAT del" value={rows['Dato SUNAT del']} icon={IC.cal} />}
        </div>
      )}

      {md.trim() && (
        <section>
          <div className="mb-3 flex items-center gap-2">
            <h3 className="m-0 font-[family-name:var(--display)] text-xl font-bold">Misión, visión y valores</h3>
            <span className="rounded-full border border-[#0096C7]/30 bg-[#00B4D8]/10 px-3 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#0096C7]">Direccionamiento</span>
          </div>
          {parts ? (
            <div className="grid gap-4 lg:grid-cols-3">
              {parts.map((p) => (
                <article key={p.key} className="rounded-2xl border border-stone-200 border-t-[3px] bg-[var(--panel)] p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg" style={{ borderTopColor: p.color }}>
                  <div className="mb-3 flex items-center gap-3">
                    <span className="grid size-11 place-items-center rounded-full" style={{ background: p.tint, color: p.color }}><Ico d={p.icon} size={22} /></span>
                    <h4 className="m-0 font-[family-name:var(--display)] text-lg font-bold" style={{ color: p.color }}>{p.title}</h4>
                  </div>
                  <div className="text-sm leading-relaxed [&_li]:marker:text-[var(--faint)] [&_p]:mb-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5"><Markdown text={p.md} /></div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-200 border-t-[3px] border-t-[#0096C7] bg-[var(--panel)] p-5 shadow-sm"><Markdown text={md.replace(/^##[^\n]*\n+/, '')} /></div>
          )}
        </section>
      )}
    </div>
  );
}
