// EL3 (specs/REDACTAR_FECHAS_ELEMENTOS.md): el marco común de un paso de la redacción en las tres modalidades: tarjeta
// con el título y la descripción de la ficha. Lo usan los elementos que no pintan su propia tarjeta.
export default function TarjetaPaso({
  titulo,
  descripcion,
  etiqueta,
  children,
}: {
  titulo: string;
  descripcion?: string | null;
  /** Etiqueta a la derecha del título (por ejemplo, «Integrante del equipo»). */
  etiqueta?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-white p-8 shadow-sm">
      <div className={`${children ? "mb-8" : ""} flex flex-wrap items-start justify-between gap-3`}>
        <div>
          <h2 className="mb-2 text-xl font-bold text-foreground">{titulo}</h2>
          {descripcion && <p className="text-sm text-muted">{descripcion}</p>}
        </div>
        {etiqueta}
      </div>
      {children}
    </div>
  );
}
