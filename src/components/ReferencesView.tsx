import { useMemo, useRef, useState } from 'react';
import { parseRefs, toBibtex, toRis, type Ref } from '../lib/refs';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { Portal } from './Portal';
import { ReportBody } from './ReportBody';

type G = Ref['group'];
const GM: Record<G, { letter: string; name: string; desc: string; color: string; pill: string }> = {
  bcrp: { letter: 'A', name: 'Banco Central de Reserva del Perú (BCRP)', desc: 'Notas informativas y reportes macroeconómicos.', color: '#0096C7', pill: 'Reguladores y Estado' },
  sunedu: { letter: 'B', name: 'SUNEDU', desc: 'Licenciamiento institucional, registros y marco normativo.', color: '#10B981', pill: 'Reguladores y Estado' },
  unasam: { letter: 'C', name: 'Repositorio institucional', desc: 'Estatutos, reglamentos, portal y comunicados oficiales de la universidad.', color: '#334155', pill: 'Repositorio institucional' },
  otros: { letter: 'D', name: 'Entorno competitivo y prensa regional', desc: 'Medios regionales y comunicados de universidades competidoras.', color: '#F59E0B', pill: 'Entorno competitivo y prensa' },
};
const ORDER: G[] = ['bcrp', 'sunedu', 'unasam', 'otros'];
const PILLS = ['Reguladores y Estado', 'Repositorio institucional', 'Entorno competitivo y prensa'] as const;
const I = {
  verified: 'M12 3l2.4 2 3.1-.3.9 3 2.7 1.6-1 2.9 1 2.9-2.7 1.6-.9 3-3.1-.3L12 21l-2.4-2-3.1.3-.9-3L3.9 14.7l1-2.9-1-2.9 2.7-1.6.9-3 3.1.3L12 3Zm-3 9 2.2 2.2L15.5 10', copy: 'M8 8h12v12H8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2', dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  sync: 'M7 7h13m0 0-3-3m3 3-3 3M17 17H4m0 0 3 3m-3-3 3-3', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5', x: 'M6 6l12 12M18 6 6 18', policy: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2.2 2.2L15.5 10', task: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.5 12.5l2.5 2.5 4.5-5', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
};

/** Texto APA 7 con títulos en cursiva y enlaces activos que abren en una pestaña nueva. */
function RefText({ raw }: { raw: string }) {
  const parts = raw.split(/(\*[^*]+\*|https?:\/\/[^\s)]*[^\s).,;])/g).filter(Boolean);
  return <>{parts.map((x, i) => (x.startsWith('*') && x.endsWith('*') && x.length > 2 ? <em key={i}>{x.slice(1, -1)}</em> : /^https?:\/\//.test(x) ? <a key={i} href={x} target="_blank" rel="noreferrer" className="font-medium text-[#0096C7] [overflow-wrap:anywhere] underline-offset-2 hover:underline">{x}</a> : <span key={i}>{x.replace(/\*/g, '')}</span>))}</>;
}

export function ReferencesView({ md }: { md: string }) {
  const data = useMemo(() => parseRefs(md), [md]);
  if (!data) return <div className="md"><ReportBody md={md} /></div>;
  return <Inner items={data.items} notes={data.notes} />;
}

function Inner({ items, notes }: { items: Ref[]; notes: string[] }) {
  const [pill, setPill] = useState('');
  const [q, setQ] = useState('');
  const [toast, setToast] = useState('');
  const [links, setLinks] = useState<Record<string, 'ok' | 'fail' | 'wait'>>({});
  const [checking, setChecking] = useState(false);
  const tm = useRef<number | undefined>(undefined);
  const say = (m: string) => { setToast(m); window.clearTimeout(tm.current); tm.current = window.setTimeout(() => setToast(''), 2600); };
  const copy = (t: string, msg: string) => navigator.clipboard.writeText(t).then(() => say(msg), () => say('No se pudo copiar.'));
  const count = (g: G) => items.filter((r) => r.group === g).length;
  const withUrl = items.filter((r) => r.url);
  const matches = (r: Ref) => (!pill || GM[r.group].pill === pill) && (!q.trim() || r.plain.toLowerCase().includes(q.trim().toLowerCase()));
  const shown = items.filter(matches);
  const groups = ORDER.filter((g) => count(g));
  const note = notes[0];
  const cut = note?.match(/(?:octubre|noviembre|setiembre|septiembre|diciembre|agosto)\s+de\s+20\d\d/i)?.[0];
  const card = 'rounded-2xl border border-stone-200 bg-[var(--panel)] shadow-sm';
  const lbl = 'block font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-500';

  const verify = async () => {
    setChecking(true); setLinks(Object.fromEntries(withUrl.map((r) => [r.url, 'wait'])));
    await Promise.all(withUrl.map(async (r) => {
      const ctl = new AbortController(), t = window.setTimeout(() => ctl.abort(), 7000);
      try { await fetch(r.url, { method: 'HEAD', mode: 'no-cors', signal: ctl.signal }); setLinks((l) => ({ ...l, [r.url]: 'ok' })); } catch { setLinks((l) => ({ ...l, [r.url]: 'fail' })); } finally { window.clearTimeout(t); }
    }));
    setChecking(false);
    say('Verificación terminada.');
  };
  const okN = Object.values(links).filter((v) => v === 'ok').length, failN = Object.values(links).filter((v) => v === 'fail').length;

  return (
    <section className="tw-iso @container my-4 space-y-5 text-[var(--text)]" aria-label="Fuentes y referencias">
      <header className="space-y-3">
        <div className="flex flex-wrap gap-2"><span className="flex items-center gap-1.5 rounded-full bg-[#c2e8ff]/60 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#004d68]"><Ico d={I.verified} size={12} />Normas APA 7.ª edición</span><span className="rounded-full border border-stone-300 px-2.5 py-0.5 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-stone-600">Dossier estratégico</span></div>
        <div className="min-w-0"><h2 className="font-[family-name:var(--display)] text-2xl font-bold tracking-tight sm:text-3xl">Fuentes y referencias bibliográficas</h2><p className="mt-1 max-w-3xl text-sm text-stone-600">Referencias reunidas del dossier institucional y estratégico, en formato APA 7. Cada cita del informe se respalda con una de estas entradas.</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => copy(items.map((r) => r.plain + (r.url ? ` ${r.url}` : '')).join('\n\n'), `${items.length} citas copiadas.`)} className="flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--solid-bg)] px-3.5 py-2 font-[family-name:var(--display)] text-[13px] font-semibold text-[var(--solid-ink)] hover:bg-[var(--solid-hover)] active:scale-[.98]"><Ico d={I.copy} size={16} />Copiar todas las citas (APA 7)</button>
          <div className="inline-flex overflow-hidden rounded-lg border border-stone-300" role="group" aria-label="Exportar referencias"><button onClick={() => { download('referencias.bib', toBibtex(items)); say('Archivo .bib descargado.'); }} className="flex cursor-pointer items-center gap-2 px-3.5 py-2 text-[13px] font-semibold text-[#0369a1] hover:bg-[var(--panel-2)]"><Ico d={I.dl} size={16} />BibTeX</button><button onClick={() => { download('referencias.ris', toRis(items)); say('Archivo .ris descargado.'); }} className="cursor-pointer border-l border-stone-300 px-3.5 py-2 text-[13px] font-semibold text-[#0369a1] hover:bg-[var(--panel-2)]">RIS</button></div>
          {withUrl.length > 0 && <button onClick={verify} disabled={checking} className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 px-3.5 py-2 text-[13px] font-semibold hover:bg-[var(--panel-2)] disabled:cursor-wait"><span className={checking ? 'animate-spin' : ''}><Ico d={I.sync} size={16} /></span>{checking ? 'Verificando…' : 'Verificar enlaces'}</button>}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-5">
        {([['Total de registros', String(items.length), 'entradas APA 7', '#0F172A'], ['Reguladores / Estado', String(count('bcrp') + count('sunedu')).padStart(2, '0'), `BCRP ${count('bcrp')} · SUNEDU ${count('sunedu')}`, '#0096C7'], ['Repositorio institucional', String(count('unasam')).padStart(2, '0'), 'estatutos, reglamentos y notas', '#334155'], ['Competencia y medios', String(count('otros')).padStart(2, '0'), 'universidades y prensa regional', '#F59E0B']] as const).map(([l, v, d, c]) => (
          <div key={l} className={`${card} flex items-center gap-3 p-3.5`}><span className="grid size-11 flex-none place-items-center rounded-full font-[family-name:var(--display)] text-base font-bold text-white" style={{ background: c }}>{v}</span><div className="min-w-0"><span className={lbl}>{l}</span><p className="m-0 text-xs leading-snug text-stone-600">{d}</p></div></div>))}
        <div className={`${card} flex items-center gap-3 p-3.5`}><span className="grid size-11 flex-none place-items-center rounded-full bg-emerald-500/15 text-emerald-600"><Ico d={I.task} size={22} /></span><div className="min-w-0"><span className={lbl}>Trazabilidad</span><b className="font-[family-name:var(--display)] text-base">{withUrl.length} de {items.length}</b><p className="m-0 text-xs leading-snug text-stone-600">con enlace directo{items.some((r) => r.tags.includes('Nivel 3: referencial')) ? ` · ${items.filter((r) => r.tags.includes('Nivel 3: referencial')).length} de nivel 3` : ''}</p></div></div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['', ...PILLS] as const).map((p) => <button key={p || 'all'} onClick={() => setPill(p)} aria-pressed={pill === p} className={`cursor-pointer rounded-full border px-3 py-1.5 text-[13px] font-bold transition-all ${pill === p ? 'border-transparent bg-[var(--solid-bg)] text-[var(--solid-ink)] shadow-md' : 'border-stone-200 bg-[var(--panel)] text-stone-700 hover:bg-[var(--panel-2)]'}`}>{p || `Todas las fuentes (${items.length})`}</button>)}
        <div className="relative ml-auto min-w-[13rem] flex-[1_1_14rem] @3xl:max-w-xs"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"><Ico d={I.search} size={16} /></span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar autor, año o palabra clave" aria-label="Buscar referencias" className="block w-full rounded-lg border border-stone-300 bg-[var(--panel)] py-2 pl-9 pr-8 text-sm outline-none focus:border-[#0096C7] focus:ring-4 focus:ring-[#00B4D8]/15" />{q && <button onClick={() => setQ('')} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-stone-400 hover:text-[var(--text)]"><Ico d={I.x} size={15} /></button>}</div>
      </div>
      {(pill || q) && <p className="m-0 text-xs font-semibold text-stone-500">{shown.length} de {items.length} referencias{Object.keys(links).length > 0 && !checking ? '' : ''}</p>}
      {Object.keys(links).length > 0 && <p className="m-0 flex flex-wrap items-center gap-2 text-xs font-semibold"><span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700">{okN} con respuesta</span>{failN > 0 && <span className="rounded-full bg-rose-500/10 px-2.5 py-0.5 text-rose-700">{failN} sin respuesta</span>}<span className="text-stone-500">La comprobación detecta si el sitio responde; no valida el contenido del documento.</span></p>}

      {shown.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-stone-300 p-10 text-center"><b className="font-[family-name:var(--display)] text-lg">Sin coincidencias</b><button onClick={() => { setQ(''); setPill(''); }} className="mt-3 cursor-pointer rounded-lg bg-[var(--solid-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--solid-ink)]">Limpiar filtros</button></div>
      ) : groups.map((g) => { const list = shown.filter((r) => r.group === g); if (!list.length) return null; const m = GM[g]; return (
        <div key={g} className={`${card} p-4 sm:p-5`}>
          <div className="mb-3 flex flex-wrap items-center gap-3"><span className="grid size-10 flex-none place-items-center rounded-xl font-[family-name:var(--display)] text-lg font-bold text-white" style={{ background: m.color }}>{m.letter}</span><div className="min-w-0 flex-[1_1_16rem]"><h3 className="m-0 font-[family-name:var(--display)] text-base font-bold leading-snug">{m.name}</h3><p className="m-0 text-xs text-stone-600">{m.desc}</p></div><span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: `${m.color}1f`, color: m.color }}>{list.length} {list.length === 1 ? 'entrada' : 'entradas'}</span></div>
          <ul className="m-0 grid list-none gap-2 p-0">{list.map((r, i) => (
            <li key={i} className="group flex items-start gap-3 rounded-lg bg-[var(--panel-2)]/70 p-3.5 transition-colors hover:bg-[var(--panel-2)]">
              <div className="min-w-0 flex-1">
                {r.tags.length > 0 && <div className="mb-1.5 flex flex-wrap gap-1.5">{r.tags.map((t) => <span key={t} className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${t.startsWith('Nivel') ? 'bg-[#F59E0B]/20 text-[#B45309]' : 'bg-[var(--panel-3)] text-stone-600'}`}>{t}</span>)}{r.url && links[r.url] && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${links[r.url] === 'ok' ? 'bg-emerald-500/15 text-emerald-700' : links[r.url] === 'fail' ? 'bg-rose-500/15 text-rose-700' : 'bg-[var(--panel-3)] text-stone-500'}`}>{links[r.url] === 'ok' ? 'Responde' : links[r.url] === 'fail' ? 'Sin respuesta' : 'Verificando'}</span>}</div>}
                <p className="m-0 pl-6 text-[14.5px] leading-relaxed [text-indent:-1.5rem]"><RefText raw={r.raw} /></p>
              </div>
              <button onClick={() => copy(r.plain + (r.url ? ` ${r.url}` : ''), 'Cita copiada.')} aria-label="Copiar esta cita" title="Copiar cita" className="grid size-9 flex-none cursor-pointer place-items-center rounded-lg border border-stone-200 bg-[var(--panel)] text-stone-500 hover:text-[#0096C7]"><Ico d={I.copy} size={16} /></button>
            </li>))}</ul>
        </div>); })}

      {note && (
        <div className="relative overflow-hidden rounded-2xl bg-[#131b2e] p-5 text-white shadow-lg">
          <span className="pointer-events-none absolute -right-4 -top-4 opacity-10"><Ico d={I.policy} size={120} c="#fff" /></span>
          <div className="relative"><span className="flex items-center gap-2 font-[family-name:var(--display)] text-[11px] font-bold uppercase tracking-[.1em] text-[#7c839b]"><Ico d={I.policy} size={14} c="#7c839b" />Nota metodológica</span><p className="m-0 mt-2 max-w-3xl text-sm leading-relaxed text-white/90">{note}</p>{cut && <span className="mt-3 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white">Fecha de corte: {cut}</span>}</div>
        </div>
      )}

      {toast && <Portal><div role="status" className="fixed bottom-5 right-5 z-[120] rounded-xl bg-[#0F172A] px-4 py-3 text-sm font-semibold text-white shadow-2xl">{toast}</div></Portal>}
    </section>
  );
}
