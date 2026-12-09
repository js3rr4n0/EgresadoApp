// Sistema de diseño (specs/SISTEMA_DISENO.md, SD1): botones.
//   - principal: granate de identidad, uno solo por tarjeta o sección;
//   - secundario: con borde, para las demás acciones;
//   - enlace: texto granate, para acciones repetidas en una lista (por ejemplo, «Revisar» en cada entrega).
import Link from "next/link";

export type VarianteBoton = "principal" | "secundario" | "enlace";

const CLASES: Record<VarianteBoton, string> = {
  principal: "rounded-lg bg-identidad px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-identidad-hover",
  secundario: "rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-50",
  enlace: "text-xs font-bold text-identidad underline-offset-2 hover:underline",
};

export const clasesBoton = (variante: VarianteBoton = "secundario") => `inline-flex shrink-0 items-center gap-1 disabled:cursor-not-allowed disabled:opacity-50 ${CLASES[variante]}`;

export default function Boton({
  variante = "secundario",
  href,
  children,
  ...resto
}: { variante?: VarianteBoton; href?: string; children: React.ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  if (href) {
    return (
      <Link href={href} className={clasesBoton(variante)}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={clasesBoton(variante)} {...resto}>
      {children}
    </button>
  );
}
