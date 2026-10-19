import { setTheme, useStore } from '../lib/store';
import type { ThemePref } from '../lib/types';
import { Icon, type IconName } from './Icon';

const OPTS: { v: ThemePref; label: string; icon: IconName }[] = [
  { v: 'light', label: 'Claro', icon: 'sun' },
  { v: 'system', label: 'Auto', icon: 'monitor' },
  { v: 'dark', label: 'Oscuro', icon: 'moon' },
];

/** Selector de tres posiciones: claro, automático (sigue al sistema) y oscuro. */
export function ThemeSwitch() {
  const theme = useStore((s) => s.theme);
  return (
    <div className="theme-switch" role="radiogroup" aria-label="Tema de color">
      {OPTS.map((o) => (
        <button key={o.v} role="radio" aria-checked={theme === o.v} className={theme === o.v ? 'on' : ''} onClick={() => setTheme(o.v)} title={o.label}>
          <Icon name={o.icon} /><span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Botón rápido de la barra superior: alterna entre claro y oscuro. */
export function ThemeButton({ dark }: { dark: boolean }) {
  return (
    <button className="icon-btn" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} title={dark ? 'Modo claro' : 'Modo oscuro'}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}
