/** Aviso de una pestaña de análisis cuyo agente no devolvió contenido (respuesta cortada o vacía). */
export function EmptySection({ label }: { label: string }) {
  return (
    <div role="status" className="rounded-2xl border border-[var(--line-strong)] bg-[var(--panel-2)] p-5 text-[var(--text)]">
      <h3 className="m-0 text-[15px] font-bold">{label}: sin contenido</h3>
      <p className="m-0 mt-1.5 text-[13px] leading-relaxed text-[var(--muted)]">
        El analista de esta sección no devolvió resultados (la respuesta llegó cortada o vacía), por eso no hay tablas que mostrar. Las demás secciones no dependen de ella, salvo donde figure «Dato no disponible». Usa «Regenerar» para volver a pedirla.
      </p>
    </div>
  );
}
