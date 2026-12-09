import { TAB_ICON } from './AnnexCard';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { parseRefs, toBibtex, toRis, type Ref } from '../lib/refs';
import { download } from '../lib/utils';
import { Ico } from './PestelView';
import { DialogBox, Portal } from './Portal';
import { ReportBody } from './ReportBody';

/** Pestaña «Fuentes»: referencias APA 7 reunidas de todo el informe. Lista paginada; la cita completa y sus acciones van en un diálogo. */

type G = Ref['group'];
const GM: Record<G, { name: string; color: string }> = {
  estado: { name: 'Estado y reguladores', color: 'var(--c-blue)' },
  organismos: { name: 'Organismos y gremios', color: 'var(--c-green)' },
  academico: { name: 'Académicas', color: 'var(--c-violet)' },
  prensa: { name: 'Prensa y medios', color: 'var(--c-amber)' },
  otros: { name: 'Empresa y otras', color: 'var(--muted)' },
};
const ORDER: G[] = ['estado', 'organismos', 'academico', 'prensa', 'otros'];
const PAGE = 8;
const I = {
  book: 'M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM5 17a3 3 0 0 1 3-3h10', copy: 'M8 8h12v12H8zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5', x: 'M6 6l12 12M18 6 6 18', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1',
  prev: 'm15 6-6 6 6 6', next: 'm9 6 6 6-6 6',
};

function Dlg({ title, width = '44rem', onClose, children }: { title: string; width?: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogBox label={title} width={width} onClose={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialog-h"><b>{title}</b><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>
        <div className="pt-dialog-b">{children}</div>
      </div>
    </DialogBox>
  );
}

/** Texto APA 7 con títulos en cursiva y enlaces activos que abren en una pestaña nueva. */
function RefText({ raw }: { raw: string }) {
  const parts = raw.split(/(\*[^*]+\*|https?:\/\/[^\s)]*[^\s).,;])/g).filter(Boolean);
  return <>{parts.map((x, i) => (x.startsWith('*') && x.endsWith('*') && x.length > 2 ? <em key={i}>{x.slice(1, -1)}</em> : /^https?:\/\//.test(x) ? <a key={i} href={x} target="_blank" rel="noreferrer">{x}</a> : <span key={i}>{x.replace(/\*/g, '')}</span>))}</>;
}

export function ReferencesView({ md }: { md: string }) {
  const data = useMemo(() => parseRefs(md), [md]);
  if (!data || data.items.length < 2) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;
  return <Inner items={data.items} notes={data.notes} />;
}

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

function Inner({ items, notes }: { items: Ref[]; notes: string[] }) {
  const [grp, setGrp] = useState<G | ''>('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [dlg, setDlg] = useState<'' | 'nota' | 'exp'>('');
  const [sel, setSel] = useState<Ref | null>(null);
  const [toast, setToast] = useState('');
  const [links, setLinks] = useState<Record<string, 'ok' | 'fail' | 'wait'>>({});
  const [checking, setChecking] = useState(false);
  const tm = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(tm.current), []);
  const say = (m: string) => { setToast(m); window.clearTimeout(tm.current); tm.current = window.setTimeout(() => setToast(''), 2400); };
  const copy = (t: string, msg: string) => navigator.clipboard.writeText(t).then(() => say(msg), () => say('No se pudo copiar.'));
  const cite = (r: Ref) => r.plain + (r.url ? ` ${r.url}` : '');

  const count = (g: G) => items.filter((r) => r.group === g).length;
  const withUrl = items.filter((r) => r.url);
  const lvl3 = items.filter((r) => r.tags.includes('Nivel 3: referencial')).length;
  const groups = ORDER.filter((g) => count(g));
  const shown = useMemo(() => items.filter((r) => (!grp || r.group === grp) && (!q.trim() || r.plain.toLowerCase().includes(q.trim().toLowerCase()))), [items, grp, q]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const pg = Math.min(page, pages - 1);
  const list = shown.slice(pg * PAGE, pg * PAGE + PAGE);
  const note = notes[0];
  const cut = note?.match(/(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|octubre|noviembre|setiembre|septiembre|diciembre)\s+de\s+20\d\d/i)?.[0];
  const okN = Object.values(links).filter((v) => v === 'ok').length, failN = Object.values(links).filter((v) => v === 'fail').length;

  const verify = async () => {
    setChecking(true); setLinks(Object.fromEntries(withUrl.map((r) => [r.url, 'wait'])));
    await Promise.all(withUrl.map(async (r) => {
      const ctl = new AbortController(), t = window.setTimeout(() => ctl.abort(), 7000);
      try { await fetch(r.url, { method: 'HEAD', mode: 'no-cors', signal: ctl.signal }); setLinks((l) => ({ ...l, [r.url]: 'ok' })); } catch { setLinks((l) => ({ ...l, [r.url]: 'fail' })); } finally { window.clearTimeout(t); }
    }));
    setChecking(false);
    say('Verificación terminada.');
  };
  const pickGrp = (g: G | '') => { setGrp(g === grp ? '' : g); setPage(0); };

  return (
    <section className="tw-iso rs-glass rs pt rf" aria-label="Fuentes y referencias">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={TAB_ICON.fuentes} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Fuentes y referencias</h2><p>{items.length} referencias APA 7 · {withUrl.length} con enlace{lvl3 ? ` · ${lvl3} de nivel 3` : ''}</p></div>
        <div className="pt-actions">
          {withUrl.length > 0 && <button type="button" className="rs-btn" onClick={verify} disabled={checking}>{checking ? 'Verificando…' : 'Verificar enlaces'}</button>}
          {note && <button type="button" className="rs-btn" onClick={() => setDlg('nota')}>Nota metodológica</button>}
          <button type="button" className="rs-btn" onClick={() => setDlg('exp')}>Exportar</button>
        </div>
      </header>

      <div className="pt-main">
        <aside className="rs-card pt-side">
          <span className="rs-lbl">Por tipo de fuente</span>
          <ul className="rf-groups">
            {groups.map((g) => (
              <li key={g}><button type="button" className={grp === g ? 'on' : ''} aria-pressed={grp === g} onClick={() => pickGrp(g)} style={{ ['--q' as string]: GM[g].color }}>
                <span><i />{GM[g].name}</span><b>{count(g)}</b>
                <u><s style={{ width: `${(count(g) / items.length) * 100}%` }} /></u>
              </button></li>
            ))}
          </ul>
          <span className="rs-lbl">Con enlace directo</span>
          <div className="rf-cov"><b>{Math.round((withUrl.length / items.length) * 100)}%</b><u><s style={{ width: `${(withUrl.length / items.length) * 100}%` }} /></u></div>
          {Object.keys(links).length > 0 && <p className="rf-ver"><span className="ok">{okN} responden</span>{failN > 0 && <span className="bad">{failN} sin respuesta</span>}</p>}
        </aside>

        <div className="pt-detail">
          <div className="rf-bar">
            <label className="rf-search"><Ico d={I.search} size={15} c="currentColor" />
              <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Buscar autor, año o palabra" aria-label="Buscar referencias" />
              {q && <button type="button" onClick={() => { setQ(''); setPage(0); }} aria-label="Borrar búsqueda"><Ico d={I.x} size={14} c="currentColor" /></button>}
            </label>
            {(grp || q) && <button type="button" className="rs-btn" onClick={() => { setGrp(''); setQ(''); setPage(0); }}>Limpiar</button>}
            <span className="rf-n">{shown.length === items.length ? `${items.length} referencias` : `${shown.length} de ${items.length}`}</span>
          </div>

          {shown.length === 0 ? <div className="bp-empty">Sin coincidencias con esos filtros.</div> : (
            <ul className="pt-rows rf-rows">
              {list.map((r) => (
                <li key={r.raw}>
                  <button type="button" className="rf-row" onClick={() => setSel(r)} style={{ ['--q' as string]: GM[r.group].color }}>
                    <i aria-hidden="true" />
                    <span className="rf-t"><b>{short(r.author, 60)} <em>({r.year || 's. f.'})</em></b><small>{short(r.title, 140)}</small></span>
                    {r.tags.includes('Nivel 3: referencial') && <span className="bp-chip amber">Nivel 3</span>}
                    {r.url && <span className={`rf-lk ${r.url && links[r.url] ? links[r.url] : ''}`} title={links[r.url] === 'fail' ? 'Sin respuesta' : links[r.url] === 'ok' ? 'Responde' : 'Tiene enlace'}><Ico d={I.link} size={14} c="currentColor" /></span>}
                    <Ico d={I.next} size={14} c="currentColor" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {pages > 1 && (
            <nav className="rf-pager" aria-label="Páginas de referencias">
              <button type="button" className="rs-btn" disabled={pg === 0} onClick={() => setPage(pg - 1)} aria-label="Página anterior"><Ico d={I.prev} size={14} c="currentColor" /></button>
              <span>{pg + 1} / {pages}</span>
              <button type="button" className="rs-btn" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} aria-label="Página siguiente"><Ico d={I.next} size={14} c="currentColor" /></button>
            </nav>
          )}
        </div>
      </div>

      {sel && (
        <Dlg title="Referencia" onClose={() => setSel(null)}>
          <div className="ip-tags"><span className="bp-chip" style={{ ['--q' as string]: GM[sel.group].color }}>{GM[sel.group].name}</span>{sel.tags.filter((t) => t !== 'Enlace directo').map((t) => <span key={t} className={`bp-chip ${t.startsWith('Nivel') ? 'amber' : ''}`}>{t}</span>)}{sel.url && links[sel.url] && links[sel.url] !== 'wait' && <span className={`bp-chip ${links[sel.url] === 'ok' ? 'green' : 'red'}`}>{links[sel.url] === 'ok' ? 'Responde' : 'Sin respuesta'}</span>}</div>
          <p className="rf-cite"><RefText raw={sel.raw} /></p>
          <div className="rf-acts">
            <button type="button" className="rs-btn solid" onClick={() => copy(cite(sel), 'Cita copiada.')}>Copiar cita</button>
            {sel.url && <a className="rs-btn" href={sel.url} target="_blank" rel="noreferrer">Abrir enlace</a>}
          </div>
        </Dlg>
      )}

      {dlg === 'nota' && note && (
        <Dlg title="Nota metodológica" onClose={() => setDlg('')}>
          <p className="ip-body">{note}</p>
          {cut && <span className="bp-chip blue">Corte: {cut}</span>}
        </Dlg>
      )}

      {dlg === 'exp' && (
        <Dlg title="Exportar referencias" width="30rem" onClose={() => setDlg('')}>
          <ul className="pt-rows">
            {[
              { l: 'Copiar citas APA 7', h: `Las ${items.length}, al portapapeles`, run: () => copy(items.map(cite).join('\n\n'), `${items.length} citas copiadas.`) },
              { l: 'BibTeX (.bib)', h: 'Para LaTeX y gestores', run: () => { download('referencias.bib', toBibtex(items)); say('Archivo .bib descargado.'); } },
              { l: 'RIS (.ris)', h: 'Zotero, Mendeley, EndNote', run: () => { download('referencias.ris', toRis(items)); say('Archivo .ris descargado.'); } },
            ].map((o) => (
              <li key={o.l}><button type="button" className="rf-opt" onClick={() => { o.run(); setDlg(''); }}><b>{o.l}</b><small>{o.h}</small></button></li>
            ))}
          </ul>
        </Dlg>
      )}

      {toast && <Portal><div role="status" className="rf-toast">{toast}</div></Portal>}
    </section>
  );
}
