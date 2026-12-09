import { useEffect, useId, useState } from 'react';

/* Mermaid no admite renders simultáneos (comparte un nodo temporal): se encolan para dibujar un diagrama tras otro. */
let cola: Promise<unknown> = Promise.resolve();
function dibujar(id: string, code: string, dark: boolean): Promise<string> {
  const tarea = cola.then(async () => {
    const { default: mermaid } = await import('mermaid');
    mermaid.initialize({ startOnLoad: false, htmlLabels: false, flowchart: { htmlLabels: false }, securityLevel: 'strict', theme: dark ? 'dark' : 'neutral', fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' });
    const r = await mermaid.render(`mmd${id}`, code);
    if (!r.svg || !/<svg[\s>]/.test(r.svg)) throw new Error('svg vacío');
    return r.svg;
  });
  cola = tarea.catch(() => undefined);
  return tarea;
}

/** Diagrama Mermaid (cargado bajo demanda para no pesar en el paquete principal). Si el código no es válido se muestra como texto. */
export function Mermaid({ code }: { code: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [svg, setSvg] = useState('');
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let off = false;
    const dark = document.documentElement.getAttribute('data-theme') !== 'light';
    dibujar(uid, code, dark).then((s) => { if (!off) setSvg(s); }).catch(() => { if (!off) setBad(true); });
    return () => { off = true; };
  }, [code, uid]);
  if (bad) return <pre className="mmd-src"><code>{code}</code></pre>;
  if (!svg) return <div className="mmd mmd-wait" role="status" aria-label="Dibujando diagrama">Dibujando diagrama…</div>;
  return <figure className="mmd" role="img" aria-label="Diagrama de la arquitectura" dangerouslySetInnerHTML={{ __html: svg }} />;
}
