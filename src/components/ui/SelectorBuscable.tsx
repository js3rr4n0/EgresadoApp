"use client";

// Sistema de diseño (specs/SISTEMA_DISENO.md §7): selector en el que se busca escribiendo el nombre o el correo
// (specs/COHORTES_AJUSTES.md, CH3). Reemplaza los <select> largos de coordinadores, asesores y administradores.
// Teclado: ↑ ↓ para moverse, Enter para elegir, Esc para cerrar.

import { useId, useMemo, useRef, useState } from "react";

export interface OpcionBuscable {
  id: number;
  nombre: string;
  /** Segunda línea y también se busca en ella (por ejemplo, el correo). */
  detalle?: string;
}

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function SelectorBuscable({
  opciones,
  onElegir,
  etiqueta,
  placeholder = "Escribe un nombre o correo...",
  seleccionado,
  vacio = "Nadie coincide.",
}: {
  opciones: OpcionBuscable[];
  onElegir: (id: number) => void;
  /** Para lectores de pantalla. */
  etiqueta: string;
  placeholder?: string;
  /** Nombre elegido, si el selector guarda un valor (por ejemplo, el administrador de facultad). */
  seleccionado?: string | null;
  vacio?: string;
}) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [marcado, setMarcado] = useState(0);
  const lista = useId();
  const campo = useRef<HTMLInputElement>(null);

  const visibles = useMemo(() => {
    const q = sinTildes(texto.trim());
    return q ? opciones.filter((o) => sinTildes(`${o.nombre} ${o.detalle ?? ""}`).includes(q)) : opciones;
  }, [opciones, texto]);

  const elegir = (o: OpcionBuscable) => {
    onElegir(o.id);
    setTexto("");
    setAbierto(false);
    setMarcado(0);
    campo.current?.blur();
  };

  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAbierto(true);
      setMarcado((m) => Math.min(m + 1, visibles.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setMarcado((m) => Math.max(m - 1, 0));
    } else if (e.key === "Enter") {
      if (abierto && visibles[marcado]) {
        e.preventDefault();
        elegir(visibles[marcado]);
      }
    } else if (e.key === "Escape") {
      setAbierto(false);
    }
  };

  return (
    <div className="relative w-full">
      <input
        ref={campo}
        type="text"
        role="combobox"
        aria-label={etiqueta}
        aria-expanded={abierto}
        aria-controls={lista}
        aria-autocomplete="list"
        value={texto}
        placeholder={seleccionado ? seleccionado : placeholder}
        onChange={(e) => { setTexto(e.target.value); setAbierto(true); setMarcado(0); }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setTimeout(() => setAbierto(false), 150)}
        onKeyDown={tecla}
        className={`w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-identidad focus:ring-1 focus:ring-identidad ${seleccionado ? "placeholder:font-semibold placeholder:text-gray-800" : ""}`}
      />
      <svg className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
      </svg>
      {abierto && (
        <ul id={lista} role="listbox" className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-white py-1 shadow-lg">
          {visibles.length === 0 && <li className="px-3 py-2 text-xs text-muted">{opciones.length === 0 ? "No hay a quién agregar." : vacio}</li>}
          {visibles.map((o, i) => (
            <li
              key={o.id}
              role="option"
              aria-selected={i === marcado}
              onMouseDown={(e) => { e.preventDefault(); elegir(o); }}
              onMouseEnter={() => setMarcado(i)}
              className={`cursor-pointer px-3 py-1.5 ${i === marcado ? "bg-identidad-suave" : ""}`}
            >
              <span className="block text-sm font-semibold text-gray-800">{o.nombre}</span>
              {o.detalle && <span className="block text-[11px] text-muted">{o.detalle}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
