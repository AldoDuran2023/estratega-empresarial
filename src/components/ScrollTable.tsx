import { type ComponentProps } from 'react';

/** Tabla con desplazamiento horizontal nativo cuando no cabe en el ancho disponible. */
export function ScrollTable({ children }: ComponentProps<'table'>) {
  return (
    <div className="table-block">
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Tabla (desplazable horizontalmente)">
        <table>{children}</table>
      </div>
    </div>
  );
}
