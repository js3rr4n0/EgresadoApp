// RP2/RP3 (specs/REDACTAR_PASANTIA_DISENO.md): sección con encabezado neutro, el mismo estilo que «Firmantes de la carta».
export default function Seccion({
  titulo,
  ayuda,
  obligatorio,
  accion,
  children,
}: {
  titulo: React.ReactNode;
  ayuda?: React.ReactNode;
  obligatorio?: boolean;
  /** Botón a la derecha del encabezado. */
  accion?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-gray-50 px-4 py-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-card-dark">
            {titulo} {obligatorio && <span className="text-identidad">*</span>}
          </h3>
          {ayuda && <p className="text-xs text-muted">{ayuda}</p>}
        </div>
        {accion}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}
