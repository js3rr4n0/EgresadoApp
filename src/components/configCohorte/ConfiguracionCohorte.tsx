"use client";

// Configuración de una cohorte (entrega C1): resumen, copiar de la cohorte anterior, una tarjeta por facultad y la
// bitácora de cambios. CH4 (specs/COHORTES_AJUSTES.md): bitácora de 10 en 10 y sistema de diseño
// (specs/SISTEMA_DISENO.md §7); copiar la configuración se confirma con ui/DialogoConfirmar.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { copiarConfiguracion } from "@/app/actions/configCohorte";
import type { DatosConfiguracion } from "@/lib/configCohorteServidor";
import { validarConfig } from "@/lib/configCohorte";
import TarjetaFacultad from "./TarjetaFacultad";
import { fechaLargaSV, horaSV } from "@/lib/fechasTexto";
import DialogoJustificacion from "./DialogoJustificacion";
import { CLASES_TONO } from "@/lib/tonos";
import Aviso from "@/components/ui/Aviso";
import Boton from "@/components/ui/Boton";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import PaginadorCliente, { paginarLista } from "@/components/ui/PaginadorCliente";

const POR_PAGINA_BITACORA = 10;

// Mismo texto en servidor y navegador (evita errores de hidratación)
const fecha = fechaLargaSV;
const hora = horaSV;

/** Indicador; con «alerta» lleva el tono de atención (franja y número). */
function Indicador({ etiqueta, valor, detalle, alerta }: { etiqueta: string; valor: number | string; detalle?: string; alerta?: boolean }) {
  const t = CLASES_TONO.atencion;
  return (
    <div className={`rounded-xl border border-border bg-white p-4 shadow-sm ${alerta ? `border-l-4 ${t.franja}` : ""}`}>
      <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{etiqueta}</p>
      <p className={`text-2xl font-bold ${alerta ? t.texto : "text-gray-800"}`}>{valor}</p>
      {detalle && <p className="text-[11px] text-muted">{detalle}</p>}
    </div>
  );
}

export default function ConfiguracionCohorte({ datos, iniciada }: { datos: DatosConfiguracion; iniciada: boolean }) {
  const router = useRouter();
  const [copiando, setCopiando] = useState(false);
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmandoCopia, setConfirmandoCopia] = useState(false);
  const [pagina, setPagina] = useState(1);
  const pagBitacora = paginarLista(datos.bitacora, pagina, POR_PAGINA_BITACORA);

  const nombres = useMemo(() => {
    const usuarios: Record<number, string> = {};
    [...datos.admins, ...datos.coordinadores, ...datos.asesores].forEach((u) => (usuarios[u.id] = u.nombre));
    const carreras: Record<number, string> = {};
    datos.facultades.forEach((f) => f.carreras.forEach((c) => (carreras[c.id] = c.nombre)));
    return { usuarios, carreras };
  }, [datos]);

  const resumen = useMemo(() => {
    const conf = datos.facultades.filter((f) => f.config);
    const n = { usuario: (id: number) => nombres.usuarios[id] ?? "", carrera: (id: number) => nombres.carreras[id] ?? "" };
    return {
      configuradas: conf.length,
      conAdmin: conf.filter((f) => f.config!.administracion === "facultad").length,
      sinCoordinador: conf.filter((f) => f.config!.coordinacion === "sin_coordinador").length,
      porCarrera: conf.filter((f) => f.config!.coordinacion === "por_carrera").length,
      avisos: conf.reduce((s, f) => s + validarConfig(f.config!, f.carreras.map((c) => c.id), n).avisos.length, 0),
    };
  }, [datos, nombres]);

  /** Devuelve el error para mostrarlo en la ventana que lo pidió, o null si se copió. */
  const copiar = async (justificacion: string | null): Promise<string | null> => {
    if (!datos.anterior) return null;
    setCopiando(true);
    setError(null);
    const res = await copiarConfiguracion(datos.periodo.id, datos.anterior.id, justificacion);
    setCopiando(false);
    if (!res.success) {
      if (res.pideJustificacion) setPidiendo(true);
      setError(res.error);
      return res.error;
    }
    setPidiendo(false);
    router.refresh();
    return null;
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/periodos" className="text-sm font-semibold text-muted hover:text-identidad transition-colors">Volver a Configuración de Cohortes</Link>
        <div className="mt-3 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Configuración de la cohorte {datos.periodo.nombre}</h1>
            <p className="text-sm text-muted mt-1">
              Quién administra cada facultad, si tiene coordinadores y cuáles, y qué asesores participan en esta cohorte.
            </p>
          </div>
          {datos.anterior && (
            <Boton onClick={() => (iniciada ? setPidiendo(true) : setConfirmandoCopia(true))} disabled={copiando}>
              {copiando ? "Copiando..." : `Copiar configuración de ${datos.anterior.nombre}`}
            </Boton>
          )}
        </div>
      </div>

      {iniciada ? (
        <Aviso tono="atencion" titulo={`La cohorte inició el ${fecha(datos.periodo.inicioRecepcion)}`} etiqueta="Los cambios piden justificación">
          Cada cambio pide confirmación y justificación, y no modifica las propuestas ya asignadas.
        </Aviso>
      ) : (
        <Aviso tono="espera" titulo={`La cohorte inicia el ${fecha(datos.periodo.inicioRecepcion)}`}>
          Hasta esa fecha los cambios se guardan sin justificación.
        </Aviso>
      )}
      {error && !pidiendo && !confirmandoCopia && <Aviso tono="urgente" titulo="No se copió la configuración">{error}</Aviso>}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Indicador etiqueta="Facultades configuradas" valor={`${resumen.configuradas} de ${datos.facultades.length}`} alerta={resumen.configuradas < datos.facultades.length} />
        <Indicador etiqueta="Con administrador propio" valor={resumen.conAdmin} detalle="Las demás, administración central" />
        <Indicador etiqueta="Sin coordinador" valor={resumen.sinCoordinador} detalle="Asignación directa de asesor" />
        <Indicador etiqueta="Coordinador por carrera" valor={resumen.porCarrera} />
        <Indicador etiqueta="Avisos" valor={resumen.avisos} detalle="Carreras sin coordinador, sin asesores..." alerta={resumen.avisos > 0} />
      </div>

      <div className="space-y-4">
        {datos.facultades.map((f) => (
          <TarjetaFacultad
            key={`${f.id}-${f.actualizadoEn ?? "nueva"}`}
            periodoId={datos.periodo.id}
            facultad={f}
            admins={datos.admins}
            coordinadores={datos.coordinadores}
            asesores={datos.asesores}
            nombres={nombres}
            iniciada={iniciada}
            cuposDistintos={datos.cuposDistintos}
          />
        ))}
      </div>

      <section className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <header className="px-5 py-3 border-b border-border bg-gray-50 flex items-baseline justify-between">
          <h2 className="font-bold text-card-dark">Bitácora de la configuración</h2>
          <span className="text-xs text-muted">{datos.bitacora.length} {datos.bitacora.length === 1 ? "cambio" : "cambios"} · del más reciente al más antiguo</span>
        </header>
        <div className="p-5">
          {datos.bitacora.length === 0 ? (
            <p className="text-sm text-muted">Todavía no hay cambios registrados.</p>
          ) : (
            <ol className="relative border-l-2 border-border ml-2 space-y-5">
              {pagBitacora.items.map((e) => (
                <li key={e.id} className="pl-5 relative">
                  <span className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full ring-4 ring-white ${e.justificacion ? CLASES_TONO.atencion.solido : "bg-gray-400"}`} title={e.justificacion ? "Cambio con justificación (la cohorte ya había iniciado)" : undefined} />
                  <div className="flex items-baseline gap-3 flex-wrap">
                    <span className="font-bold text-sm text-gray-800">{e.facultad ?? "Fechas de la cohorte"}</span>
                    <span className="text-xs text-muted">{fecha(e.fecha)}, {hora(e.fecha)}{e.autor ? ` · ${e.autor}` : ""}</span>
                  </div>
                  <ul className="text-sm text-gray-600 mt-1 list-disc pl-5 space-y-0.5">
                    {e.cambios.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                  {e.justificacion && (
                    <div className="text-sm text-gray-800 bg-gray-50 border border-border rounded-lg p-3 mt-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wide text-muted mb-1">Justificación</span>
                      {e.justificacion}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
          {datos.bitacora.length > 0 && (
            <div className="mt-5">
              <PaginadorCliente actual={pagBitacora.actual} paginas={pagBitacora.paginas} total={datos.bitacora.length} porPagina={POR_PAGINA_BITACORA} nombre="cambios" onCambiar={setPagina} />
            </div>
          )}
        </div>
      </section>

      {confirmandoCopia && datos.anterior && (
        <DialogoConfirmar
          titulo={`Copiar la configuración de ${datos.anterior.nombre}`}
          subtitulo={`A la cohorte ${datos.periodo.nombre}`}
          textoConfirmar="Copiar configuración"
          onConfirmar={() => copiar(null)}
          onCerrar={() => { setConfirmandoCopia(false); setError(null); }}
        >
          <ul className="list-disc space-y-1 pl-4">
            <li>Se copian las facultades configuradas en {datos.anterior.nombre}; las demás no cambian.</li>
            {resumen.configuradas > 0 && <li>Si una de esas facultades ya está configurada aquí, su configuración se reemplaza.</li>}
            <li>Solo se copian usuarios que siguen teniendo su rol. Cada facultad copiada queda en la bitácora.</li>
          </ul>
        </DialogoConfirmar>
      )}

      {pidiendo && datos.anterior && (
        <DialogoJustificacion
          titulo={`Copiar la configuración de ${datos.anterior.nombre} (solo las facultades configuradas allí)`}
          cambios={[]}
          guardando={copiando}
          error={error}
          onConfirmar={(j) => { void copiar(j); }}
          onCancelar={() => { setPidiendo(false); setError(null); }}
        />
      )}
    </div>
  );
}
