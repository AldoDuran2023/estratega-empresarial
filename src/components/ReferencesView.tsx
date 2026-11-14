import { useMemo, useRef, useState } from 'react';
import { parseRefs, toBibtex, toRis, type Ref } from '../lib/refs';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { Portal } from './Portal';
import { ExportMenu } from './ExportMenu';
import { ReportBody } from './ReportBody';

type G = Ref['group'];
const GM: Record<G, { letter: string; name: string; desc: string; color: string; pill: string }> = {
  estado: { letter: 'A', name: 'Estado y entes reguladores', desc: 'Normas, estadísticas oficiales, registros y reportes de organismos públicos.', color: 'var(--accent)', pill: 'Estado y reguladores' },
  organismos: { letter: 'B', name: 'Organismos y gremios', desc: 'Organismos internacionales, cámaras, asociaciones y gremios del sector.', color: 'var(--accent)', pill: 'Organismos y gremios' },
  academico: { letter: 'C', name: 'Fuentes académicas e institucionales', desc: 'Universidades, institutos, repositorios, revistas e investigaciones.', color: 'var(--muted)', pill: 'Académicas' },
  prensa: { letter: 'D', name: 'Prensa y medios', desc: 'Medios de comunicación y prensa económica.', color: 'var(--accent)', pill: 'Prensa y medios' },
  otros: { letter: 'E', name: 'Empresa y otras fuentes', desc: 'Sitio y documentos de la propia empresa o institución, y otras fuentes.', color: 'var(--faint)', pill: 'Empresa y otras' },
};
const ORDER: G[] = ['estado', 'organismos', 'academico', 'prensa', 'otros'];
const PILLS = ORDER.map((g) => GM[g].pill);
const I = {
  verified: 'M12 3l2.4 2 3.1-.3.9 3 2.7 1.6-1 2.9 1 2.9-2.7 1.6-.9 3-3.1-.3L12 21l-2.4-2-3.1.3-.9-3L3.9 14.7l1-2.9-1-2.9 2.7-1.6.9-3 3.1.3L12 3Zm-3 9 2.2 2.2L15.5 10', copy: 'M8 8h12v12H8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2', dl: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  sync: 'M7 7h13m0 0-3-3m3 3-3 3M17 17H4m0 0 3 3m-3-3 3-3', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5', x: 'M6 6l12 12M18 6 6 18', policy: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2.2 2.2L15.5 10', task: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.5 12.5l2.5 2.5 4.5-5', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
};

/** Texto APA 7 con títulos en cursiva y enlaces activos que abren en una pestaña nueva. */
function RefText({ raw }: { raw: string }) {
  const parts = raw.split(/(\*[^*]+\*|https?:\/\/[^\s)]*[^\s).,;])/g).filter(Boolean);
  return <>{parts.map((x, i) => (x.startsWith('*') && x.endsWith('*') && x.length > 2 ? <em key={i}>{x.slice(1, -1)}</em> : /^https?:\/\//.test(x) ? <a key={i} href={x} target="_blank" rel="noreferrer" className="font-medium text-[var(--accent)] [overflow-wrap:anywhere] underline-offset-2 hover:underline">{x}</a> : <span key={i}>{x.replace(/\*/g, '')}</span>))}</>;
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
  const [noteOpen, setNoteOpen] = useState(false);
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
    <section className="tw-iso @container my-2 space-y-3 text-[var(--text)]" aria-label="Fuentes y referencias">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-[1_1_20rem]">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.1em] text-[var(--accent)]"><Ico d={I.verified} size={12} />Normas APA 7.ª edición · dossier estratégico</span>
          <h2 className="m-0 font-[family-name:var(--display)] text-2xl font-bold tracking-tight">Fuentes y referencias</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-[var(--panel-3)] px-2.5 py-1">{withUrl.length} de {items.length} con enlace{items.some((r) => r.tags.includes('Nivel 3: referencial')) ? ` · ${items.filter((r) => r.tags.includes('Nivel 3: referencial')).length} de nivel 3` : ''}</span>
          {withUrl.length > 0 && <button onClick={verify} disabled={checking} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)] disabled:cursor-wait"><span className={checking ? 'animate-spin' : ''}><Ico d={I.sync} size={14} /></span>{checking ? 'Verificando…' : 'Verificar enlaces'}</button>}
          {note && <button onClick={() => setNoteOpen((v) => !v)} aria-expanded={noteOpen} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 px-2.5 py-1 hover:bg-[var(--panel-2)]"><Ico d={I.policy} size={14} />Nota metodológica</button>}
          <ExportMenu groups={[{ title: 'Referencias', subtitle: `${items.length} citas`, items: [
            { icon: 'copy', label: 'Copiar citas APA 7', hint: 'Todas, al portapapeles', run: () => copy(items.map((r) => r.plain + (r.url ? ` ${r.url}` : '')).join('\n\n'), `${items.length} citas copiadas.`) },
            { icon: 'download', label: 'BibTeX (.bib)', hint: 'Para LaTeX y gestores', run: () => { download('referencias.bib', toBibtex(items)); say('Archivo .bib descargado.'); } },
            { icon: 'download', label: 'RIS (.ris)', hint: 'Zotero, Mendeley, EndNote', run: () => { download('referencias.ris', toRis(items)); say('Archivo .ris descargado.'); } },
          ] }]} />
        </div>
      </header>

      {note && noteOpen && <div className="rounded-xl bg-[var(--head-bg)] px-4 py-3 text-sm leading-snug text-[var(--head-ink)]/90"><b className="mr-2 text-[11px] uppercase tracking-[.1em] text-[var(--head-ink)]/70">Nota metodológica</b>{note}{cut && <span className="ml-2 inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-white">Corte: {cut}</span>}</div>}

      <div className="flex flex-wrap items-center gap-1.5">
        {(['', ...PILLS] as const).filter((p) => !p || count(ORDER[PILLS.indexOf(p)])).map((p) => { const g = p ? ORDER[PILLS.indexOf(p)] : null; return (
          <button key={p || 'all'} onClick={() => setPill(p)} aria-pressed={pill === p} title={g ? GM[g].desc : undefined} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${pill === p ? 'border-transparent bg-[var(--solid-bg)] text-[var(--solid-ink)] shadow-md' : 'border-stone-200 bg-[var(--panel)] text-stone-700 hover:bg-[var(--panel-2)]'}`}>
            {g && <i className="size-2 rounded-full" style={{ background: GM[g].color }} />}{p || 'Todas'} <span className="opacity-70">{g ? count(g) : items.length}</span></button>); })}
        <div className="relative ml-auto min-w-[12rem] flex-[1_1_14rem] @3xl:max-w-xs"><span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400"><Ico d={I.search} size={15} /></span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar autor, año o palabra" aria-label="Buscar referencias" className="block w-full rounded-lg border border-stone-300 bg-[var(--panel)] py-1.5 pl-8 pr-8 text-sm outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent)]/15" />{q && <button onClick={() => setQ('')} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-stone-400 hover:text-[var(--text)]"><Ico d={I.x} size={14} /></button>}</div>
      </div>
      {(pill || q) && <p className="m-0 text-xs font-semibold text-stone-500">{shown.length} de {items.length} referencias</p>}
      {Object.keys(links).length > 0 && <p className="m-0 flex flex-wrap items-center gap-2 text-xs font-semibold"><span className="rounded-full bg-[var(--ok)]/10 px-2.5 py-0.5 text-[var(--ok)]">{okN} con respuesta</span>{failN > 0 && <span className="rounded-full bg-[var(--danger)]/10 px-2.5 py-0.5 text-[var(--danger)]">{failN} sin respuesta</span>}<span className="text-stone-500">Detecta si el sitio responde; no valida el contenido.</span></p>}

      {shown.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-stone-300 p-10 text-center"><b className="font-[family-name:var(--display)] text-lg">Sin coincidencias</b><button onClick={() => { setQ(''); setPill(''); }} className="mt-3 cursor-pointer rounded-lg bg-[var(--solid-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--solid-ink)]">Limpiar filtros</button></div>
      ) : groups.map((g) => { const list = shown.filter((r) => r.group === g); if (!list.length) return null; const m = GM[g]; return (
        <div key={g}>
          <div className="mb-1.5 flex flex-wrap items-center gap-2"><span className="grid size-6 flex-none place-items-center rounded-md font-[family-name:var(--display)] text-xs font-bold text-white" style={{ background: m.color }}>{m.letter}</span><h3 className="m-0 font-[family-name:var(--display)] text-sm font-bold">{m.name}</h3><span className="rounded-full px-2 text-xs font-bold" style={{ background: `${m.color}1f`, color: m.color }}>{list.length}</span></div>
          <ul className="m-0 grid list-none gap-1.5 p-0 @3xl:grid-cols-2">{list.map((r, i) => (
            <li key={i} className="group flex items-start gap-2 rounded-lg bg-[var(--panel-2)]/70 px-3 py-2 transition-colors hover:bg-[var(--panel-2)]">
              <div className="min-w-0 flex-1">
                {(r.tags.length > 0 || (r.url && links[r.url])) && <div className="mb-1 flex flex-wrap gap-1">{r.tags.map((t) => <span key={t} className={`rounded-full px-1.5 py-px text-[11px] font-bold uppercase tracking-wide ${t.startsWith('Nivel') ? 'bg-[var(--warn)]/20 text-[var(--warn)]' : 'bg-[var(--panel-3)] text-stone-600'}`}>{t}</span>)}{r.url && links[r.url] && <span className={`rounded-full px-1.5 py-px text-[11px] font-bold uppercase tracking-wide ${links[r.url] === 'ok' ? 'bg-[var(--ok)]/15 text-[var(--ok)]' : links[r.url] === 'fail' ? 'bg-[var(--danger)]/15 text-[var(--danger)]' : 'bg-[var(--panel-3)] text-stone-500'}`}>{links[r.url] === 'ok' ? 'Responde' : links[r.url] === 'fail' ? 'Sin respuesta' : 'Verificando'}</span>}</div>}
                <p className="m-0 pl-5 text-[13px] leading-snug [text-indent:-1.25rem]"><RefText raw={r.raw} /></p>
              </div>
              <button onClick={() => copy(r.plain + (r.url ? ` ${r.url}` : ''), 'Cita copiada.')} aria-label="Copiar esta cita" title="Copiar cita" className="grid size-7 flex-none cursor-pointer place-items-center rounded-md border border-stone-200 bg-[var(--panel)] text-stone-500 hover:text-[var(--accent)]"><Ico d={I.copy} size={14} /></button>
            </li>))}</ul>
        </div>); })}

      {toast && <Portal><div role="status" className="fixed bottom-5 right-5 z-[120] rounded-xl bg-[var(--text)] px-4 py-3 text-sm font-semibold text-white shadow-2xl">{toast}</div></Portal>}
    </section>
  );
}
