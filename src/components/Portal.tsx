import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Los bloques con `@container` crean un contenedor para sus descendientes `fixed`: los diálogos se montan en <body> para centrarse en la pantalla. */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(<div className="tw-iso">{children}</div>, document.body);
}

/** Diálogo modal nativo: capa superior, foco atrapado, cierre con Esc o clic fuera, y el foco vuelve al botón que lo abrió. */
export function DialogBox({ label, onClose, width = '42rem', children }: { label: string; onClose: () => void; width?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current, prev = document.activeElement as HTMLElement | null;
    if (d && !d.open) d.showModal();
    return () => { prev?.focus?.(); };
  }, []);
  return createPortal(
    <dialog ref={ref} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="tw-iso m-auto max-h-[92vh] outline-none w-[94vw] overflow-visible rounded-2xl border-0 bg-transparent p-0 text-[var(--text)] shadow-none backdrop:bg-[var(--text)]/45 backdrop:backdrop-blur-sm"
      style={{ maxWidth: width }}>{children}</dialog>,
    document.body,
  );
}
