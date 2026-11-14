import { useState } from 'react';
import { SUNAT, TOOLS } from '../lib/constants';
import { answerAsk, changeSelector, onCardAct, toggleTool } from '../lib/flow';
import type { AskMsg, CardMsg, CompanyMsg, DocMsg, NoticeMsg, SelectorMsg, ToolId } from '../lib/types';
import { Icon } from './Icon';

const ORIGEN: Record<string, string> = {
  openruc: 'Datos de SUNAT consultados con OpenRUC',
  web: 'Encontrada en internet, sin verificar con SUNAT',
  demo: 'Datos de demostración (modo demo)',
};

function CompanyCard({ chatId, m }: { chatId: string; m: CompanyMsg }) {
  const { data: d, done } = m;
  const cands = d.candidatos;
  const rejected = done && m.choice === -1;
  return (
    <div className="card-box">
      <div className="card-title">{cands.length > 1 ? 'Encontré varias empresas. ¿Cuál quieres analizar?' : '¿Es esta la empresa que quieres analizar?'}</div>
      {d.origen && ORIGEN[d.origen] && <div className="card-sub">{ORIGEN[d.origen]}</div>}
      {cands.map((e, i) => {
        const picked = done && m.choice === i;
        return (
          <div className={`cand${picked ? ' picked' : ''}`} key={i}>
            <div className="cand-main">
              <b>{e.razon_social || e.nombre_comercial || 'Sin nombre'}</b>
              {e.nombre_comercial && e.razon_social && <span className="muted"> ({e.nombre_comercial})</span>}
              <div className="cand-tags"><span className="cand-ruc">{e.ruc ? 'RUC ' + e.ruc : 'RUC no disponible en la fuente'}</span>{[e.estado, e.condicion].filter(Boolean).map((t) => <span key={t} className={`cand-tag${/^(activo|habido)$/i.test(String(t).trim()) ? ' ok' : ' warn'}`}>{t}</span>)}</div>
              {e.direccion && <div className="cand-meta">{e.direccion}</div>}
              {e.giro && <div className="cand-meta">{e.giro}</div>}
              {e.url && <div className="cand-meta">{e.url}</div>}
              {e.fecha_sunat && <div className="cand-meta">Dato de SUNAT del {e.fecha_sunat}</div>}
            </div>
            <button className={`btn ${picked ? 'ok' : 'solid'} sm`} disabled={done} onClick={() => onCardAct(chatId, m, 'pick', i)}>
              {picked ? <><Icon name="check" />Confirmada</> : <><Icon name="check-circle" />Sí, es esta</>}
            </button>
          </div>
        );
      })}
      <div className="card-foot">
        <button className="btn ghost sm" disabled={done} onClick={() => onCardAct(chatId, m, 'more')}><Icon name="search" />{done && m.choice === -2 ? 'Buscando otras…' : 'No es, seguir buscando'}</button>
        <button className="btn ghost sm" disabled={done} onClick={() => onCardAct(chatId, m, 'reject')}><Icon name="close" />{rejected ? 'Descartada' : 'Cancelar'}</button>
        <a className="link" href={d.verificar_url || SUNAT} target="_blank" rel="noopener noreferrer">Verificar en SUNAT <Icon name="external" /></a>
      </div>
    </div>
  );
}

function DocCard({ chatId, m }: { chatId: string; m: DocMsg }) {
  const { data: d, done } = m;
  const x = d.detectado ?? {};
  const ok = done && m.choice === 0;
  return (
    <div className="card-box">
      <div className="card-title">Esto es lo que detecté en tu documento o página</div>
      <div className="cand"><div className="cand-main">
        <b>{x.nombre || 'Empresa sin nombre'}</b>
        <div className="cand-meta">{x.ruc ? 'RUC ' + x.ruc : 'RUC no aparece en la fuente'}{x.giro ? ' · ' + x.giro : ''}{x.pais ? ' · ' + x.pais : ''}</div>
        <div className="cand-meta">Misión, visión y valores: {x.mvv_encontrado ? 'encontrados en la fuente' : 'no encontrados en la fuente'}</div>
      </div></div>
      {d.avisos.length > 0 && <ul className="card-avisos">{d.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>}
      <div className="card-sub">No se consulta SUNAT ni se busca en internet. Estos datos no se guardan ni se comparten con otros usuarios.</div>
      <div className="card-foot">
        <button className={`btn ${ok ? 'ok' : 'solid'} sm`} disabled={done} onClick={() => onCardAct(chatId, m, 'doc-ok')}>{ok ? <><Icon name="check" />Confirmada</> : <><Icon name="check-circle" />Sí, analizar esta empresa</>}</button>
        <button className="btn ghost sm" disabled={done} onClick={() => onCardAct(chatId, m, 'doc-no')}><Icon name="close" />{done && m.choice === -1 ? 'Descartada' : 'No es esta'}</button>
      </div>
    </div>
  );
}

function AskCard({ chatId, m }: { chatId: string; m: AskMsg }) {
  const { data: d, done } = m;
  const [nombre, setNombre] = useState(d.nombre);
  const [sitio, setSitio] = useState(d.sitio);
  const ok = nombre.trim().length >= 2 && sitio.trim().length > 3;
  return (
    <form className="card-box" onSubmit={(e) => { e.preventDefault(); answerAsk(chatId, m, nombre, sitio, false); }}>
      <div className="card-title">Para identificar bien la empresa necesito dos datos</div>
      <label className="field"><span>Nombre de la empresa <b className="req">*</b></span>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} disabled={done} placeholder="Nombre de la empresa o institución" autoFocus={d.falta[0] === 'nombre'} /></label>
      <label className="field"><span>URL de su sitio web <b className="req">*</b></span>
        <input type="url" inputMode="url" value={sitio} onChange={(e) => setSitio(e.target.value)} disabled={done} placeholder="https://www.empresa.com.pe" autoFocus={d.falta[0] === 'sitio'} /></label>
      <div className="card-foot">
        <button type="submit" className="btn solid sm" disabled={done || !ok}><Icon name="check-circle" />Continuar</button>
        <button type="button" className="btn ghost sm" disabled={done} onClick={() => answerAsk(chatId, m, nombre, sitio, true)}><Icon name="search" />No lo tengo, busca por mí</button>
      </div>
      <div className="card-sub">Si no los tienes, busco en internet posibles empresas y tú eliges la correcta o me pides seguir buscando.</div>
    </form>
  );
}

function NoticeCard({ chatId, m }: { chatId: string; m: NoticeMsg }) {
  const d = m.data;
  return (
    <div className={`card-box notice ${d.tone || 'info'}`}>
      <div className="card-title"><Icon name="alert" />{d.title || 'Aviso'}</div>
      {d.text && <div className="card-text">{d.text}</div>}
      {!!d.avisos?.length && <ul className="card-avisos">{d.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>}
      {(!!d.actions?.length || d.link) && (
        <div className="card-foot">
          {d.actions?.map((a) => <button key={a.act} className="btn ghost sm" onClick={() => onCardAct(chatId, m, a.act)}><Icon name={a.act === 'n-docs' ? 'paperclip' : a.act === 'n-url' ? 'link' : 'search'} />{a.label}</button>)}
          {d.link && <a className="link" href={d.link} target="_blank" rel="noopener noreferrer">Verificar en SUNAT <Icon name="external" /></a>}
        </div>
      )}
    </div>
  );
}

const CUSTOM_TOOLS: ToolId[] = ['pest', 'porter', 'foda', 'mvv'];

function SelectorCard({ chatId, m }: { chatId: string; m: SelectorMsg }) {
  const { data: d, done } = m;
  const emp = d.empresa;
  const custom = d.mode === 'custom';
  let info: string;
  let upd = '';
  if (d.via === 'doc') info = 'Se analizará solo con tu documento o página. Estos datos no se guardan ni se comparten con otros usuarios.';
  else info = 'Se investigará en internet con fuentes confiables y luego se hará el análisis completo. Esta tarjeta es de una conversación antigua; las nuevas lo hacen sin pedir confirmación.';
  const name = `mode-${m.id}`;
  return (
    <div className="card-box">
      <div className="card-title"><Icon name="building" />Empresa confirmada: {emp.razon_social || emp.nombre || ''}{emp.ruc && <span className="muted"> · RUC {emp.ruc}</span>}</div>
      <div className="card-sub">{info}</div>
      {upd && (
        <label className="opt"><input type="checkbox" checked={d.actualizar} disabled={done} onChange={(e) => changeSelector(chatId, m, 'actualizar', e.target.checked)} /><span>{upd}</span></label>
      )}
      <div className="card-title sm">¿Qué quieres analizar?</div>
      <label className="opt"><input type="radio" name={name} checked={!custom} disabled={done} onChange={() => changeSelector(chatId, m, 'mode', 'completo')} /><span><b>Análisis completo</b><small>PESTEL, Porter, perfil competitivo, FODA, BCG, misión, visión y valores, KPI, plan e informes</small></span></label>
      <label className="opt"><input type="radio" name={name} checked={custom} disabled={done} onChange={() => changeSelector(chatId, m, 'mode', 'custom')} /><span><b>Personalizado</b><small>Elige solo lo que necesitas</small></span></label>
      <div className={`opt-list${custom ? '' : ' off'}`}>
        {CUSTOM_TOOLS.map((v) => (
          <label className="opt" key={v}><input type="checkbox" checked={d.sel.includes(v)} disabled={done || !custom} onChange={(e) => toggleTool(chatId, m, v, e.target.checked)} /><span>{TOOLS[v]}</span></label>
        ))}
      </div>
      <div className="card-sub">Cada análisis incluye sus KPI; no se piden solos. </div>
      <div className="card-foot"><button className="btn solid" disabled={done} onClick={() => onCardAct(chatId, m, 'run')}><Icon name="chart" />{done ? 'Análisis en curso o listo' : 'Analizar empresa'}</button></div>
    </div>
  );
}

export function CardView({ chatId, m }: { chatId: string; m: CardMsg }) {
  switch (m.kind) {
    case 'company': return <CompanyCard chatId={chatId} m={m} />;
    case 'doc': return <DocCard chatId={chatId} m={m} />;
    case 'notice': return <NoticeCard chatId={chatId} m={m} />;
    case 'selector': return <SelectorCard chatId={chatId} m={m} />;
    case 'ask': return <AskCard chatId={chatId} m={m} />;
  }
}

export function cardText(m: CardMsg): string {
  switch (m.kind) {
    case 'company': return m.data.candidatos.map((e) => `${e.razon_social || e.nombre_comercial} (RUC ${e.ruc || 's/n'})`).join('; ');
    case 'doc': return `Detectado: ${m.data.detectado?.nombre ?? ''}`;
    case 'notice': return `${m.data.title ? m.data.title + ': ' : ''}${m.data.text ?? ''}`;
    case 'ask': return 'Faltan el nombre de la empresa o la URL de su sitio web.';
    case 'selector': return `Empresa confirmada: ${m.data.empresa.razon_social ?? ''}`;
  }
}
