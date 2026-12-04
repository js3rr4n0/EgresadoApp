// Encabezado de las páginas del coordinador (pedido del usuario, 27-nov-2026): la etiqueta, el título y qué se hace en
// la página. SC6 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): en el granate de identidad, sin el degradado rojo y rosa,
// porque el encabezado es identidad y no comunica ningún estado (specs/SISTEMA_DISENO.md §2.1). Sin emojis.

export default function EncabezadoCoordinacion({
  titulo,
  children,
  etiqueta = "Coordinación de trabajos de graduación",
  extra,
}: {
  titulo: string;
  /** Qué se hace en la página. */
  children?: React.ReactNode;
  etiqueta?: string;
  /** Contenido a la derecha (por ejemplo, un enlace para volver). */
  extra?: React.ReactNode;
}) {
  return (
    <header className="rounded-2xl bg-identidad p-6 text-white shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-4xl">
          <span className="mb-3 inline-block rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white/85">
            {etiqueta}
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{titulo}</h1>
          {children && <p className="mt-2 text-sm leading-relaxed text-white/85">{children}</p>}
        </div>
        {extra && <div className="shrink-0">{extra}</div>}
      </div>
    </header>
  );
}
