// Marco de los paneles institucionales (administración, Decano y Asistencia Académica): barra lateral, franja superior
// con el nombre del panel, la campana y quién inició sesión, y el contenido. Ver PanelSidebar.
import NotificationBell from "@/components/NotificationBell";

export default function MarcoPanel({
  barra,
  titulo,
  nombre,
  etiquetaRol,
  rolCampana,
  children,
}: {
  barra: React.ReactNode;
  titulo: string;
  nombre: string;
  etiquetaRol: string;
  /** Rol que entiende la campana (filtra sus avisos y solicitudes). */
  rolCampana: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-muted-bg print:bg-white print:block">
      {barra}
      <div className="flex-1 lg:ml-[280px] w-full min-w-0 print:ml-0 print:w-full flex flex-col">
        <header className="bg-brand-red text-white shadow-md print:hidden">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
            {/* El nombre del panel no se corta: si falta espacio, se acorta el nombre de quien inició sesión. */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-bold text-base sm:text-lg tracking-wide whitespace-nowrap">{titulo}</span>
              <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full uppercase tracking-wider">UNICAES</span>
            </div>

            <div className="flex items-center gap-4 min-w-0">
              <NotificationBell roleName={rolCampana} />
              <div className="flex items-center gap-3 border-l border-white/20 pl-4 min-w-0">
                <div className="text-right hidden sm:block min-w-0">
                  <p className="text-xs font-semibold leading-tight truncate" title={nombre}>{nombre}</p>
                  <p className="text-[10px] text-white/80 uppercase font-bold">{etiquetaRol}</p>
                </div>
                <div className="w-8 h-8 shrink-0 rounded-full bg-white/20 border border-white/40 flex items-center justify-center font-bold text-xs">
                  {nombre?.substring(0, 2).toUpperCase() || "UN"}
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8 overflow-x-hidden print:p-0 print:max-w-none print:overflow-visible">
          {children}
        </main>
      </div>
    </div>
  );
}
