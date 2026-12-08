"use client";

// Botón para copiar un texto (el correo de un usuario) al portapapeles (specs/SUPERADMIN_AJUSTES.md, U2 y U5).
// Muestra «Copiado» unos segundos; si el navegador no deja copiar, «No se pudo copiar».

import { useState } from "react";

export default function CopiarTexto({ texto, etiqueta }: { texto: string; /** Para lectores de pantalla: «Copiar el correo de Ana». */ etiqueta: string }) {
  const [estado, setEstado] = useState<"" | "ok" | "error">("");

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado("ok");
    } catch {
      // Sin permiso o fuera de HTTPS: se copia con un campo temporal
      const campo = document.createElement("textarea");
      campo.value = texto;
      campo.setAttribute("readonly", "");
      campo.style.position = "fixed";
      campo.style.opacity = "0";
      document.body.appendChild(campo);
      campo.select();
      const ok = document.execCommand("copy");
      campo.remove();
      setEstado(ok ? "ok" : "error");
    }
    setTimeout(() => setEstado(""), 2000);
  };

  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" onClick={copiar} title="Copiar correo" aria-label={etiqueta} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-800">
        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      </button>
      <span role="status" className="text-[11px] font-semibold text-estado-hecho">
        {estado === "ok" ? "Copiado" : estado === "error" ? "No se pudo copiar" : ""}
      </span>
    </span>
  );
}
