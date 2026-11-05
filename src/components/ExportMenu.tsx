import { useEffect, useId, useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';

export interface ExportItem { icon: IconName; label: string; hint: string; run: () => void }
export interface ExportGroup { title: string; subtitle?: string; items: ExportItem[] }

/** Un solo botón «Exportar» que abre un menú con las opciones agrupadas (esta sección / informe completo). */
export function ExportMenu({ groups }: { groups: ExportGroup[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  const shown = groups.filter((g) => g.items.length);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  if (!shown.length) return null;
  const close = (back = true) => { setOpen(false); if (back) btn.current?.focus(); };
  const key = (e: React.KeyboardEvent) => {
    const els = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
    else if (e.key === 'Tab') close(false);
  };

  return (
    <div className="xmenu" ref={root} onKeyDown={key}>
      <button ref={btn} type="button" className="btn solid xs" aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <Icon name="download" />Exportar<svg className="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="xmenu-pop" id={id} role="menu" aria-label="Exportar">
          {shown.map((g) => (
            <div key={g.title} className="xmenu-grp" role="group" aria-label={g.title}>
              <p className="xmenu-h"><b>{g.title}</b>{g.subtitle && <span title={g.subtitle}>{g.subtitle}</span>}</p>
              {g.items.map((it) => (
                <button key={it.label} type="button" role="menuitem" tabIndex={-1} className="xmenu-it" onClick={() => { close(); it.run(); }}>
                  <Icon name={it.icon} /><span>{it.label}<small>{it.hint}</small></span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
