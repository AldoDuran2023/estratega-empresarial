import { useMemo, useState, type ReactNode } from 'react';
import { clean, parseTable, subsections, type Table } from '../lib/mdtables';
import { Ico } from './PestelView';
import { DialogBox } from './Portal';
import { Markdown } from './Markdown';
import { ReportBody } from './ReportBody';
import { ActivityDiagram, ClassDiagram, ComponentDiagram, DeploymentDiagram, LayersDiagram, UseCaseDiagram, type DiagramProps } from './UmlDiagrams';

/** Pestaña «Arquitectura de S/TD» (guía PESI, cap. III): seis arquitecturas, cada una con su diagrama UML generado de la tabla. */

const ICO = 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9';

const STAGES = [
  { id: 'gen', label: 'Modelo general', uml: 'Diagrama de capas', re: /^(?:3\.)?1\b|modelo general/i, View: LayersDiagram },
  { id: 'proc', label: 'Procesos', uml: 'Diagrama BPMN 2.0', re: /^(?:3\.)?2\b|procesos/i, View: ActivityDiagram },
  { id: 'cu', label: 'Casos de uso', uml: 'Diagrama de casos de uso', re: /^(?:3\.)?3\b|casos de uso/i, View: UseCaseDiagram },
  { id: 'app', label: 'Aplicaciones', uml: 'Diagrama de componentes', re: /^(?:3\.)?4\b|aplicaciones/i, View: ComponentDiagram },
  { id: 'ent', label: 'Entidades', uml: 'Diagrama de clases', re: /^(?:3\.)?5\b|entidades/i, View: ClassDiagram },
  { id: 'com', label: 'Comunicaciones', uml: 'Diagrama de despliegue', re: /^(?:3\.)?6\b|comunicaciones/i, View: UseDeploy },
] as const;
function UseDeploy(p: DiagramProps) { return <DeploymentDiagram {...p} />; }
type StageId = (typeof STAGES)[number]['id'];
type Parsed = { t: Table; mm: string };

function parse(md: string) {
  const out: Partial<Record<StageId, Parsed>> = {};
  let refs = '';
  for (const s of subsections(md)) {
    if (/^referencias/i.test(s.title)) { refs = s.body.trim(); continue; }
    const st = STAGES.find((x) => x.re.test(s.title) && !out[x.id]);
    const t = st && parseTable(s.body);
    if (st && t) out[st.id] = { t, mm: /```mermaid\n([\s\S]*?)```/.exec(s.body)?.[1] ?? '' };
  }
  return { out, refs };
}

function Dlg({ title, width = '48rem', onClose, children }: { title: string; width?: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogBox label={title} width={width} onClose={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialog-h"><b>{title}</b><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>
        <div className="pt-dialog-b">{children}</div>
      </div>
    </DialogBox>
  );
}
const shortHead = (h: string) => h.replace(/\s*\(.*$/, '').trim();

export function ArqView({ md }: { md: string }) {
  const { out, refs } = useMemo(() => parse(md), [md]);
  const [tab, setTab] = useState<StageId>('gen');
  const [pick, setPick] = useState<number | null>(null);
  const [dlg, setDlg] = useState('');
  const found = STAGES.filter((s) => out[s.id]);
  if (found.length < 3) return <div className="rs-glass rs md"><ReportBody md={md} /></div>;

  const cur = found.find((s) => s.id === tab) ?? found[0];
  const data = out[cur.id]!;
  const apps = out.app?.t.rows ?? [];
  const nNew = apps.filter((r) => /nuevo/i.test(r[2])).length;
  const sub = [out.app && `${apps.length} aplicaciones`, out.cu && `${out.cu.t.rows.length} casos de uso`, out.ent && `${out.ent.t.rows.length} entidades`, out.proc && `${out.proc.t.rows.length} procesos`].filter(Boolean).join(' · ');
  const View = cur.View as (p: DiagramProps) => ReactNode;
  const diagram = (big: boolean) => <View t={data.t} mm={data.mm} big={big} onPick={setPick} />;
  const row = pick !== null ? data.t.rows[pick] : null;

  return (
    <section className="tw-iso rs-glass rs pt ar" aria-label="Arquitectura de sistemas y tecnologías digitales">
      <header className="pt-head">
        <span className="rs-ico pt-ico"><Ico d={ICO} size={20} c="currentColor" /></span>
        <div className="pt-title"><h2>Arquitectura de S/TD</h2><p>{sub}</p></div>
        <div className="pt-actions">
          {refs && <button type="button" className="rs-btn" onClick={() => setDlg('refs')}>Referencias</button>}
          <button type="button" className="rs-btn" onClick={() => setDlg('full')}>Informe completo</button>
        </div>
      </header>

      <div className="pt-main">
        <div className="pt-detail">
          <div className="pt-tabs ar-tabs" role="tablist" aria-label="Arquitecturas">
            {found.map((s) => (
              <button key={s.id} type="button" role="tab" aria-selected={cur.id === s.id} className={cur.id === s.id ? 'on' : ''} onClick={() => { setTab(s.id); setPick(null); }}>{s.label} <em>{out[s.id]!.t.rows.length}</em></button>))}
          </div>
          <div className="rs-card ar-stage" key={cur.id}>
            <div className="ar-bar-h">
              <div><b>{cur.label}</b><span className="ar-uml">{cur.uml}</span></div>
              <div className="ar-btns">
                <button type="button" className="rs-btn" onClick={() => setDlg('big')}>Ampliar</button>
                <button type="button" className="rs-btn" onClick={() => setDlg('table')}>Ver datos</button>
              </div>
            </div>
            <div className="ar-canvas">{diagram(false)}</div>
            <p className="ar-leg">
              {cur.id !== 'gen' && cur.id !== 'app' ? (cur.id === 'proc' ? 'Los colores indican la estrategia vital. Toca un elemento para ver su detalle.' : 'Toca un elemento para ver su detalle.') : <><i className="ex" />Existente <i className="nw" />Nuevo · toca un elemento para ver su detalle.</>}
              {cur.id === 'app' && apps.length > 0 && <b className="ar-mixn">{nNew} nuevas · {apps.length - nNew} existentes</b>}
            </p>
          </div>
        </div>
      </div>

      {row && (
        <Dlg title={clean(row[0])} onClose={() => setPick(null)}>
          <dl className="sd-fields">{data.t.head.map((h, k) => (k > 0 && row[k] ? <div key={k}><dt className="rs-lbl">{shortHead(h)}</dt><dd>{row[k]}</dd></div> : null))}</dl>
        </Dlg>
      )}
      {dlg === 'big' && <Dlg title={`${cur.label} · ${cur.uml}`} width="80rem" onClose={() => setDlg('')}><div className="ar-big">{diagram(true)}</div></Dlg>}
      {dlg === 'table' && (
        <Dlg title={`${cur.label} · datos`} width="72rem" onClose={() => setDlg('')}>
          <div className="ar-table"><table><thead><tr>{data.t.head.map((h, k) => <th key={k}>{shortHead(h)}</th>)}</tr></thead><tbody>{data.t.rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table></div>
        </Dlg>)}
      {dlg === 'refs' && <Dlg title="Referencias" onClose={() => setDlg('')}><div className="md"><Markdown text={refs} /></div></Dlg>}
      {dlg === 'full' && <Dlg title="Arquitectura de S/TD · informe completo" width="72rem" onClose={() => setDlg('')}><div className="md"><ReportBody md={md} /></div></Dlg>}
    </section>
  );
}
