/** Aviso de una pestaña de análisis cuyo agente no devolvió contenido (respuesta cortada o vacía). */
export function EmptySection({ label, failed, onRetry }: { label: string; failed?: boolean; onRetry?: () => void }) {
  return (
    <div role="status" className="rounded-2xl border border-[var(--line-strong)] bg-[var(--panel-2)] p-5 text-[var(--text)]">
      <h3 className="m-0 text-[15px] font-bold">{failed ? `${label}: no se pudo generar` : `${label}: sin contenido`}</h3>
      <p className="m-0 mt-1.5 max-w-[65ch] text-[13px] leading-relaxed text-[var(--muted)]">
        {failed
          ? 'El servicio de análisis devolvió un error al preparar esta sección, así que no hay contenido que mostrar ni exportar. Las demás secciones no dependen de ella.'
          : 'El analista de esta sección no devolvió resultados (la respuesta llegó cortada o vacía), por eso no hay tablas que mostrar. Las demás secciones no dependen de ella, salvo donde figure «Dato no disponible».'}
      </p>
      {onRetry && <button type="button" className="btn solid sm mt-3" onClick={onRetry}>Regenerar el análisis</button>}
    </div>
  );
}
