"use client";

// Barra lateral de los paneles institucionales: superadministración y administración de facultad (/admin), Decano
// (/decano) y Asistencia Académica (/asistencia). Un solo diseño para los tres (18-dic-2026). Los roles que llevan los
// procesos (coordinador, asesor, egresado, auditor) usan la barra superior (DashboardHeader).
import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";

export interface ItemPanel {
  label: string;
  href: string;
  icon: React.ReactNode;
  /** Pendientes de la sección: se muestran junto al nombre. */
  contador?: number;
  /** Otras rutas que pertenecen a la sección (p. ej. sus pantallas de detalle) y la dejan marcada. */
  tambien?: string[];
}

export default function PanelSidebar({ items, inicio }: { items: ItemPanel[]; /** Ruta raíz del panel: solo se marca si coincide exacta. */ inicio: string }) {
  const pathname = usePathname();
  const coincide = (href: string) => pathname === href || (href !== inicio && pathname.startsWith(href + "/"));
  const rutas = (i: ItemPanel) => [i.href, ...(i.tambien ?? [])];
  // Solo la sección más específica
  const largo = (i: ItemPanel) => Math.max(...rutas(i).filter(coincide).map((r) => r.length), -1);

  return (
    <aside className="w-full lg:w-[280px] shrink-0 bg-[#CC292B] lg:min-h-screen text-white flex flex-col lg:fixed lg:left-0 lg:top-0 lg:bottom-0 z-50 print:hidden">
      <div className="p-4 lg:p-8 flex items-center justify-between lg:justify-start gap-4">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 lg:w-12 lg:h-12 bg-white rounded-full flex items-center justify-center p-1 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/unicaes-logo.png" alt="UNICAES Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="font-bold text-base lg:text-lg leading-tight tracking-wide">Gestión TG</h1>
            <p className="text-[10px] uppercase tracking-widest text-white/70 font-bold">UNICAES</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-4 pb-2 lg:py-4 lg:space-y-2 flex lg:flex-col overflow-x-auto gap-2 lg:gap-0 no-scrollbar">
        {items.map((item) => {
          const mio = largo(item);
          const isActive = mio >= 0 && !items.some((o) => o !== item && largo(o) > mio);
          const n = item.contador ?? 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center gap-2 lg:gap-3 px-3 py-2.5 lg:px-4 lg:py-3 rounded-xl transition-all font-medium text-xs lg:text-sm whitespace-nowrap shrink-0 ${
                isActive ? "bg-white/10 text-white font-bold" : "text-white/80 hover:bg-white/5 hover:text-white"
              }`}
            >
              {item.icon}
              <span className="flex-1">{item.label}</span>
              {n > 0 && (
                <span
                  className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${isActive ? "bg-white text-brand-red" : "bg-white/90 text-brand-red"}`}
                  title={`${n} pendientes`}
                >
                  {n > 99 ? "99+" : n}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 mt-auto mb-2 lg:mb-4 hidden lg:block">
        <LogoutButton
          className="flex items-center gap-3 px-4 py-3 w-full text-left text-white/80 hover:bg-white/5 hover:text-white rounded-xl transition-all font-medium text-sm cursor-pointer"
          title="Cerrar Sesión"
        >
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          Cerrar Sesión
        </LogoutButton>
      </div>
    </aside>
  );
}
