import { useEffect, useState } from 'react';
import { addFiles } from '../lib/flow';
import { useStore } from '../lib/store';
import { Icon } from './Icon';

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast${t.err ? ' err' : ''}`}>{t.msg}</div>)}</div>;
}

/** Zona para soltar archivos sobre toda la ventana. */
export function DropZone() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let n = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types?.includes('Files');
    const enter = (e: DragEvent) => { if (hasFiles(e)) { n++; setShow(true); } };
    const leave = () => { n = Math.max(0, n - 1); if (!n) setShow(false); };
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => { e.preventDefault(); n = 0; setShow(false); if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files); };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragleave', leave); window.removeEventListener('dragover', over); window.removeEventListener('drop', drop); };
  }, []);
  if (!show) return null;
  return <div className="dropzone"><div><Icon name="paperclip" /><b>Suelta tus documentos</b><small>PDF con texto, TXT, CSV, MD o JSON</small></div></div>;
}
