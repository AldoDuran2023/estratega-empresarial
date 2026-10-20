import { useEffect, useState } from 'react';
import type { Progress as P } from '../lib/store';

export function ProgressView({ progress }: { progress: P }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const { stages, t0 } = progress;
  const s = Math.floor((now - t0) / 1000);
  let acc = 0, idx = stages.length - 1;
  for (let i = 0; i < stages.length; i++) { acc += stages[i].s; if (s < acc) { idx = i; break; } }
  const multi = stages.length > 1 && !progress.compact;
  return (
    <article className="msg agent" role="status">
      <div className="agent-row">
        <div className="avatar" aria-hidden="true">E</div>
        <div className="progress">
          <div className="prog-title"><span className="dots"><i /><i /><i /></span><b>{stages[idx].l}…</b><small>{s} s</small></div>
          {multi && (
            <>
              <ol className="stages">{stages.map((st, i) => <li key={i} className={i < idx ? 'done' : i === idx ? 'now' : ''}>{st.l}</li>)}</ol>
              <p className="prog-note">Los pasos son una estimación: el tiempo real puede variar.</p>
            </>
          )}
          {progress.compact && <p className="prog-note">El avance detallado se ve en el panel de análisis.</p>}
        </div>
      </div>
    </article>
  );
}
