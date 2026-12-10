"use client";

// EL1 (specs/REDACTAR_FECHAS_ELEMENTOS.md): el elemento «Portada» del catálogo, uno solo para las tres modalidades.
// Reemplaza a PortadaForm (pasantía) y ProyectoPortadaForm (proyecto e investigación). Con equipo muestra a los
// integrantes; el integrante la ve en solo lectura y solo puede pedir la corrección de sus propios datos.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateTituloPropuesta, solicitarCorreccionDatosDecanato } from "@/app/actions/propuestas";
import { tituloDeCarrera } from "@/lib/tituloCarrera"; // H13
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";

export interface IntegranteEquipo {
  id: number;
  egresadoId: number;
  estado: string;
  nombreCompleto: string;
  carnet: string | null;
  tituloCarrera?: string | null;
}

interface PortadaElementoProps {
  propuestaId: number;
  /** Título y descripción del paso, de la ficha. */
  tituloPaso: string;
  descripcionPaso?: string | null;
  initialData: {
    nombreCompleto: string | null;
    carnet: string | null;
    carrera: string | null;
    tituloCarrera?: string | null;
    mesEnvio: string;
    titulo?: string | null;
  };
  pasoSiguiente: number;
  /** Paso anterior (con equipo, el paso «Equipo de trabajo»); null si es el primero. */
  pasoAnterior?: number | null;
  /** Propuesta en solo lectura (enviada otra, en revisión, etc.). */
  isLocked?: boolean;
  /** Quien mira es el líder (en pasantía, siempre). */
  esLider?: boolean;
  /** Equipo (proyecto e investigación): integrantes y, si quien mira es integrante, el líder. */
  integrantes?: IntegranteEquipo[];
  lider?: { integranteId: number; nombre: string; carnet: string | null } | null;
}

function InputLock() {
  return (
    <div className="absolute right-3 top-3 text-slate-400">
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    </div>
  );
}

export default function PortadaElemento({
  propuestaId, tituloPaso, descripcionPaso, initialData, pasoSiguiente, pasoAnterior = null, isLocked = false, esLider = true, integrantes = [], lider = null,
}: PortadaElementoProps) {
  const soloLectura = isLocked || !esLider;
  // Integrantes de la portada además de quien mira: el líder (si mira un integrante) y los demás integrantes aceptados
  const integrantesPortada: { nombre: string; carnet: string | null; titulo?: string | null; lider?: boolean }[] = [
    ...(!esLider && lider ? [{ nombre: lider.nombre, carnet: lider.carnet, lider: true }] : []),
    ...integrantes
      .filter((m) => m.estado === "aceptado" && m.id !== lider?.integranteId)
      .map((m) => ({ nombre: m.nombreCompleto, carnet: m.carnet, titulo: m.tituloCarrera ?? null })),
  ];
  const hayPendientes = integrantes.some((m) => m.estado === "pendiente");
  const router = useRouter();

  // E3 (specs/EMPRESA_SUPERVISOR_FIRMANTE.md): el nombre completo en un solo dato; antes se partía a la mitad
  const nombreCompleto = (initialData.nombreCompleto || "").trim();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [titulo, setTitulo] = useState(initialData.titulo || "");
  // RP1: mensajes con Aviso en lugar de alert()
  const [mensaje, setMensaje] = useState<{ tono: "hecho" | "urgente"; texto: string } | null>(null);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    nombreCompleto: nombreCompleto,
    carnet: initialData.carnet || "",
    carrera: initialData.carrera || "",
    mesEnvio: initialData.mesEnvio || "",
  });

  const handleSave = async () => {
    if (formData.nombreCompleto.trim().split(/\s+/).length < 2 || !formData.carnet.trim()) {
      setErrorModal("Escribe tu nombre completo (nombres y apellidos) y tu carnet.");
      return;
    }

    setErrorModal(null);
    setIsSaving(true);
    const form = new FormData();
    form.append("propuestaId", propuestaId.toString());
    form.append("nombrePropuesto", formData.nombreCompleto.trim().replace(/\s+/g, " "));
    form.append("carnetPropuesto", formData.carnet.trim());
    form.append("justificacion", "Corrección de datos personales/carnet solicitada desde portada.");
    
    const res = await solicitarCorreccionDatosDecanato(form);
    setIsSaving(false);
    
    if (res.success) {
      setIsModalOpen(false);
      setMensaje({ tono: "hecho", texto: res.message || "Solicitud de corrección enviada a revisión. El proceso quedará pausado hasta ser aprobado por las autoridades." });
      router.refresh();
    } else {
      setErrorModal(res.error || "Error al enviar la solicitud de corrección.");
    }
  };

  const handleSaveAndContinue = async () => {
    if (!titulo.trim()) {
      setMensaje({ tono: "urgente", texto: "Escribe el título de la propuesta." });
      return;
    }
    setMensaje(null);
    setIsSaving(true);
    const res = await updateTituloPropuesta(propuestaId, titulo);
    setIsSaving(false);

    if (res.success) {
      router.push(`?id=${propuestaId}&step=${pasoSiguiente}`);
    } else {
      setMensaje({ tono: "urgente", texto: res.error || "No se pudo guardar el título." });
    }
  };

  return (
    <TarjetaPaso titulo={tituloPaso} descripcion={descripcionPaso || "Información general del trabajo."}
      etiqueta={!esLider ? <Etiqueta tono="espera">Integrante del equipo: la edita el líder</Etiqueta> : undefined}>
      <div className="space-y-6">
        <div className="space-y-5">
          {/* RP1: título con etiqueta neutra; bloqueado, en solo lectura como en el proyecto */}
          <div className="space-y-1.5">
            <label className="flex items-center justify-between text-sm font-bold text-foreground">
              <span>Título de la propuesta <span className="text-identidad">*</span></span>
              <Etiqueta tono={soloLectura ? "cerrado" : "accion"}>{soloLectura ? "Solo lectura" : "Se puede editar"}</Etiqueta>
            </label>
            <textarea
              rows={2}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              readOnly={soloLectura}
              placeholder="Escribe el título oficial de tu propuesta..."
              className={`w-full resize-none rounded-lg border border-border px-4 py-2.5 text-sm font-bold text-card-dark transition-colors focus:outline-none ${
                soloLectura ? "cursor-not-allowed bg-slate-50" : "bg-white focus:border-identidad focus:ring-2 focus:ring-identidad/20"
              }`}
            />
            <p className="text-xs text-muted">Es el título oficial que aparecerá en la portada de tu hoja de inscripción.</p>
          </div>

          <div>
            <label className="block text-sm font-bold text-foreground mb-1.5">Nombre completo</label>
            <div className="relative">
              <input 
                type="text" 
                readOnly 
                value={nombreCompleto} 
                className="w-full px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 cursor-not-allowed focus:outline-none" 
              />
              <InputLock />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-foreground mb-1.5">Número de Carnet</label>
            <div className="relative">
              <input 
                type="text" 
                readOnly 
                value={initialData.carnet || ""} 
                className="w-full px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 cursor-not-allowed focus:outline-none" 
              />
              <InputLock />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-foreground mb-1.5">Título al que se quiere optar</label>
            <div className="relative">
              <input 
                type="text" 
                readOnly 
                value={tituloDeCarrera(initialData.carrera, initialData.tituloCarrera) || "Carrera no asignada"} 
                className="w-full px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 cursor-not-allowed focus:outline-none" 
              />
              <InputLock />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-foreground mb-1.5">Mes de envío</label>
            <div className="relative">
              <input 
                type="text" 
                readOnly 
                value={initialData.mesEnvio} 
                className="w-full px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 cursor-not-allowed focus:outline-none capitalize" 
              />
              <InputLock />
            </div>
          </div>
        </div>

        {mensaje && <Aviso tono={mensaje.tono} titulo={mensaje.texto} />}

        <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior} bloqueado={isLocked}>
          <button type="button" onClick={() => setIsModalOpen(true)} className={BOTON_PASO.secundario}>
            ¿Datos erróneos?
          </button>
          {esLider && (<>
          <button
            type="button"
            disabled={isSaving}
            onClick={async () => {
              if (!titulo.trim()) return setMensaje({ tono: "urgente", texto: "Escribe el título de la propuesta." });
              const res = await updateTituloPropuesta(propuestaId, titulo);
              setMensaje(res.success ? { tono: "hecho", texto: "Borrador del título guardado." } : { tono: "urgente", texto: res.error || "No se pudo guardar el título." });
            }}
            className={BOTON_PASO.secundario}
          >
            Guardar borrador
          </button>
          <button type="button" disabled={isSaving} onClick={handleSaveAndContinue} className={BOTON_PASO.principal}>
            {isSaving ? "Guardando..." : "Guardar y continuar"}
          </button>
          </>)}
        </PieRedaccion>
      </div>

      {/* Integrantes que aparecen en la portada (R1). Se gestionan en el paso «Equipo de trabajo». */}
      {integrantesPortada.length > 0 && (
        <section className="mt-8 overflow-hidden rounded-xl border border-border">
          <header className="border-b border-border bg-gray-50 px-4 py-3">
            <h3 className="text-sm font-bold text-card-dark">Integrantes del equipo en la portada</h3>
            <p className="text-xs text-muted">
              Aparecen en la portada junto a tus datos. Para agregar o quitar integrantes, vuelve al paso «Equipo de trabajo».
              «¿Datos erróneos?» solo corrige tus propios datos.
            </p>
          </header>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-gray-50 text-[10px] uppercase tracking-wider text-gray-600">
              <tr><th className="px-4 py-2.5">Nombre completo</th><th className="px-4 py-2.5">Carnet</th><th className="px-4 py-2.5">Título al que opta</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {integrantesPortada.map((m, i) => (
                <tr key={i}>
                  <td className="px-4 py-3 font-semibold text-gray-800">
                    {m.nombre}
                    {m.lider && <span className="ml-2 rounded border border-border bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700">Líder</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-700">{m.carnet || "Sin carnet"}</td>
                  <td className="px-4 py-3 text-gray-700">{m.titulo || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {hayPendientes && <p className="border-t border-border px-4 py-2 text-xs text-muted">Las invitaciones pendientes no aparecen en la portada hasta que la acepten.</p>}
        </section>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start p-6 border-b border-border">
              <div className="flex gap-4">
                <div>
                  <h3 className="text-xl font-bold text-card-dark">Datos erróneos</h3>
                  <p className="text-sm text-muted mt-1">Puedes editar la información incorrecta. Una vez actualizada, guarda los cambios.</p>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-muted hover:text-foreground transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-card-dark mb-1.5">Nombre completo <span className="text-identidad">*</span></label>
                <input
                  type="text"
                  value={formData.nombreCompleto}
                  onChange={(e) => setFormData({...formData, nombreCompleto: e.target.value})}
                  placeholder="Nombres y apellidos, como aparecen en tu documento"
                  className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-card-dark mb-1.5">Número de Carnet <span className="text-identidad">*</span></label>
                <input 
                  type="text" 
                  value={formData.carnet}
                  onChange={(e) => setFormData({...formData, carnet: e.target.value})}
                  className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-card-dark mb-1.5 flex justify-between items-center">
                  <span>Título al que se quiere optar</span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 px-1.5 py-0.5 rounded">No editable</span>
                </label>
                <input 
                  type="text" 
                  readOnly
                  value={tituloDeCarrera(formData.carrera, initialData.tituloCarrera) ?? ""}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-slate-100 text-slate-500 font-medium cursor-not-allowed outline-none"
                  title="Este campo no se puede modificar desde la solicitud de datos erróneos."
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-card-dark mb-1.5 flex justify-between items-center">
                  <span>Mes de envío</span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase bg-slate-100 px-1.5 py-0.5 rounded">No editable</span>
                </label>
                <input 
                  type="text" 
                  readOnly
                  value={formData.mesEnvio}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-slate-100 text-slate-500 font-medium cursor-not-allowed capitalize outline-none"
                  title="Este campo no se puede modificar desde la solicitud de datos erróneos."
                />
              </div>

              <Aviso tono="atencion" titulo="Tu propuesta quedará pausada">
                Al enviar estos cambios a revisión, la propuesta queda en pausa hasta que las autoridades los aprueben.
              </Aviso>
              {errorModal && <Aviso tono="urgente" titulo={errorModal} />}
            </div>

            <div className="p-6 border-t border-border flex justify-end gap-3 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className={BOTON_PASO.secundario}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className={BOTON_PASO.principal}
              >
                {isSaving ? "Enviando a revisión..." : "Enviar a revisión"}
              </button>
            </div>
          </div>
        </div>
      )}
    </TarjetaPaso>
  );
}

