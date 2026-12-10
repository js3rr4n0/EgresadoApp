"use client";

// EL2 (specs/REDACTAR_FECHAS_ELEMENTOS.md, 10-dic-2026): el elemento «Carta de aceptación» del catálogo, uno solo para
// las tres modalidades. Reemplaza a CartaForm (pasantía) y CartaProyectoForm (proyecto e investigación).
// - Fechas con las reglas de FE2 (días y duración de la ficha) y los avisos de la cohorte de FE3.
// - Archivos que se suben al elegirlos, con «Ver» y «Reemplazar» (RP2).
// - Imagen de la firma del emisor solo si la ficha la pide (parámetro del elemento; sin él, solo pasantía).

import { useState } from "react";
import { useRouter } from "next/navigation";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Seccion from "@/components/redaccion/Seccion";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PersonasCarta from "@/components/proyecto/PersonasCarta";
import { saveCartaAceptacion } from "@/app/actions/carta";
import { guardarPersonasCarta } from "@/app/actions/personasCarta";
import { openDocument } from "@/lib/pdfViewer";
import { fechaLargaSV } from "@/lib/fechasTexto";
import { revisarEntrada, AVISO_PASANTIA_SIN_SUPERVISOR, type EntradaPersonasCarta } from "@/lib/personasCarta";
import type { DatosPersonasCarta } from "@/lib/personasCartaServidor";
import {
  avisosFechasCarta, erroresFechasCarta, finDeCarta, inicioMinimoCarta, type FechasCohorteCarta, type ReglasCarta,
} from "@/lib/reglasCarta";

interface DatosCarta {
  fechaEmision?: string | null;
  fechaInicio?: string | null;
  fechaFin?: string | null;
  archivoUrl?: string | null;
  emisorFirmaUrl?: string | null;
}

interface CartaElementoProps {
  propuestaId: number;
  modalidad: "pasantia" | "proyecto" | "investigacion";
  tituloPaso: string;
  descripcionPaso?: string | null;
  initialData: DatosCarta | null;
  /** Nombre de la empresa elegida en «Datos empresariales» (o la empresa nueva en revisión); null si falta. */
  empresaNombre: string | null;
  /** Firmantes y supervisor de la empresa (E2); null si la base todavía no tiene las tablas. */
  personas: DatosPersonasCarta | null;
  reglas: ReglasCarta;
  cohorte: FechasCohorteCarta | null;
  /** Hoy en El Salvador, calculado en el servidor. */
  hoy: string;
  isLocked: boolean;
  esLider: boolean;
  pasoSiguiente: number;
  pasoAnterior: number | null;
}

const NOMBRE: Record<CartaElementoProps["modalidad"], string> = { pasantia: "la pasantía", proyecto: "el proyecto", investigacion: "la investigación" };

export default function CartaElemento({
  propuestaId, modalidad, tituloPaso, descripcionPaso, initialData, empresaNombre, personas, reglas, cohorte, hoy,
  isLocked, esLider, pasoSiguiente, pasoAnterior,
}: CartaElementoProps) {
  const router = useRouter();
  const soloLectura = isLocked || !esLider;

  const [entrada, setEntrada] = useState<EntradaPersonasCarta | null>(() =>
    personas
      ? {
          firmanteIds: personas.seleccion.firmanteIds,
          // Los nuevos de una solicitud todavía pendiente se muestran para poder corregirlos
          firmantesNuevos: personas.ultima?.estado === "pendiente" ? personas.ultima.datos.firmantesNuevos ?? [] : [],
          supervisorId: personas.seleccion.supervisorId,
          supervisorNuevo: personas.ultima?.estado === "pendiente" ? personas.ultima.datos.supervisorNuevo ?? null : null,
          sinSupervisor: personas.seleccion.sinSupervisor,
          motivoSinSupervisor: personas.seleccion.motivoSinSupervisor,
        }
      : null,
  );

  const [fechaEmision, setFechaEmision] = useState(String(initialData?.fechaEmision ?? ""));
  const [fechaInicio, setFechaInicio] = useState(String(initialData?.fechaInicio ?? ""));
  const [fechaFin, setFechaFin] = useState(String(initialData?.fechaFin ?? ""));

  const [archivoUrl, setArchivoUrl] = useState<string | null>(initialData?.archivoUrl ?? null);
  const [firmaUrl, setFirmaUrl] = useState<string | null>(initialData?.emisorFirmaUrl ?? null);
  const [reemplazandoArchivo, setReemplazandoArchivo] = useState(false);
  const [reemplazandoFirma, setReemplazandoFirma] = useState(false);
  const [subiendo, setSubiendo] = useState<"archivoPdf" | "emisorFirma" | null>(null);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  // FE2: el inicio tiene un mínimo y el fin se calcula solo con la duración de la ficha
  const minInicio = fechaEmision ? inicioMinimoCarta(fechaEmision, reglas) : undefined;
  const cambiarEmision = (v: string) => {
    setFechaEmision(v);
    if (!v) return;
    const inicio = inicioMinimoCarta(v, reglas);
    setFechaInicio(inicio);
    setFechaFin(finDeCarta(inicio, reglas));
  };
  const cambiarInicio = (v: string) => {
    setFechaInicio(v);
    setFechaFin(v ? finDeCarta(v, reglas) : "");
  };

  // FE3: avisos de la cohorte y cuándo iniciaría la ejecución si se envía hoy
  const { avisos, inicioEjecucion } = avisosFechasCarta({ inicio: fechaInicio, fin: fechaFin }, cohorte, hoy);
  const fechasCompletas = !!(fechaEmision && fechaInicio && fechaFin);
  const erroresFechas = fechasCompletas ? erroresFechasCarta({ emision: fechaEmision, inicio: fechaInicio, fin: fechaFin }, reglas, hoy, cohorte) : [];

  const subir = async (e: React.ChangeEvent<HTMLInputElement>, campo: "archivoPdf" | "emisorFirma") => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("El archivo no debe superar los 10 MB.");
      e.target.value = "";
      return;
    }
    const fd = new FormData();
    fd.append("propuestaId", String(propuestaId));
    fd.append(campo, file);
    fd.append("isPartial", "true");
    setSubiendo(campo);
    setError(null);
    const res = await saveCartaAceptacion(fd);
    setSubiendo(null);
    if (!res.success) {
      setError(res.error || "No se pudo subir el archivo.");
      e.target.value = "";
      return;
    }
    // Vista previa local mientras se refresca la página
    const url = URL.createObjectURL(file);
    if (campo === "archivoPdf") { setArchivoUrl(url); setReemplazandoArchivo(false); }
    else { setFirmaUrl(url); setReemplazandoFirma(false); }
    router.refresh();
  };

  const guardar = async (avanzar: boolean) => {
    if (soloLectura) return;
    setExito(null);
    const faltan: string[] = [];
    if (!archivoUrl || reemplazandoArchivo) faltan.push("Sube el documento de la carta de aceptación.");
    if (reglas.pedirFirma && (!firmaUrl || reemplazandoFirma)) faltan.push("Sube la imagen de la firma de quien emite la carta.");
    if (!fechasCompletas) faltan.push("Completa la emisión, el inicio y el fin de la carta.");
    else faltan.push(...erroresFechas);
    if (entrada) faltan.push(...revisarEntrada(entrada));
    if (faltan.length) {
      setError(faltan.join(" "));
      return;
    }
    setPending(true);
    setError(null);
    const fd = new FormData();
    fd.append("propuestaId", String(propuestaId));
    fd.append("fechaEmision", fechaEmision);
    fd.append("fechaInicio", fechaInicio);
    fd.append("fechaFin", fechaFin);
    const res = await saveCartaAceptacion(fd);
    if (!res.success) {
      setError(res.error || "No se pudo guardar la carta de aceptación.");
      setPending(false);
      return;
    }
    const resPersonas = entrada ? await guardarPersonasCarta(propuestaId, entrada) : null;
    if (resPersonas && !resPersonas.success) {
      setError(resPersonas.error || "No se pudieron guardar los firmantes y el supervisor.");
      setPending(false);
      return;
    }
    if (avanzar) {
      router.push(`?id=${propuestaId}&step=${pasoSiguiente}`);
      router.refresh();
      return;
    }
    setPending(false);
    setExito(
      resPersonas?.solicitud
        ? "Carta guardada. Los firmantes o el supervisor nuevos (o la falta de supervisor) se enviaron a la administración para validarlos."
        : "Carta guardada.",
    );
    router.refresh();
  };

  const campoFecha =
    "w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-identidad focus:ring-2 focus:ring-identidad/20 disabled:bg-slate-100";
  const sinEmpresa = !empresaNombre && !personas?.empresaPendiente;

  return (
    <TarjetaPaso titulo={tituloPaso} descripcion={descripcionPaso || "Datos de la carta emitida por la institución o empresa."}
      etiqueta={!esLider ? <Etiqueta tono="espera">Integrante del equipo: la edita el líder</Etiqueta> : undefined}>

      {sinEmpresa ? (
        <div className="space-y-6">
          <Aviso tono="atencion" titulo="Falta elegir la empresa">
            Elige la empresa o institución en el paso «Datos empresariales» antes de llenar la carta de aceptación.
          </Aviso>
          <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior} bloqueado />
        </div>
      ) : (
        <div className="space-y-6">
          <Seccion titulo="Empresa o institución">
            <p className="text-sm font-semibold text-card-dark">{empresaNombre ?? `${personas?.empresaPendiente?.nombre} (en revisión)`}</p>
          </Seccion>

          <Seccion titulo="Documento de la carta de aceptación" obligatorio ayuda="El documento escaneado, firmado y sellado por la empresa (PDF o imagen, hasta 10 MB).">
            <CampoArchivo
              nombre="archivoPdf"
              accept="application/pdf,image/*"
              url={reemplazandoArchivo ? null : archivoUrl}
              subiendo={subiendo === "archivoPdf"}
              bloqueado={soloLectura}
              textoElegir="Elegir documento"
              textoSubido="Carta subida"
              onElegir={(e) => subir(e, "archivoPdf")}
              onVer={() => archivoUrl && openDocument(archivoUrl)}
              onReemplazar={() => setReemplazandoArchivo(true)}
            />
          </Seccion>

          <Seccion
            titulo={`Fechas de ${NOMBRE[modalidad]}`}
            obligatorio
            ayuda={`El inicio es al menos ${reglas.diasAnticipacion} días después de la emisión; el fin se calcula con ${reglas.duracionDias} días${reglas.duracionDeEjecucion ? ", la duración de la ejecución" : ""}.`}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">Emisión de la carta</label>
                <input type="date" name="fechaEmision" max={hoy} value={fechaEmision} onChange={(e) => cambiarEmision(e.target.value)} disabled={soloLectura} className={campoFecha} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">Inicio</label>
                <input type="date" name="fechaInicio" min={minInicio} value={fechaInicio} onChange={(e) => cambiarInicio(e.target.value)} disabled={soloLectura} className={campoFecha} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">Fin</label>
                <input type="date" name="fechaFin" value={fechaFin} readOnly disabled={soloLectura} className={`${campoFecha} cursor-not-allowed bg-slate-50`} title="Se calcula con la duración" />
              </div>
            </div>
            {inicioEjecucion && !soloLectura && (
              <p className="mt-3 text-xs text-muted">
                Si envías la propuesta hoy, la ejecución iniciaría el <span className="font-semibold text-card-dark">{fechaLargaSV(inicioEjecucion)}</span>: la fecha más tardía entre
                el inicio de la carta, los 21 días después del envío{cohorte?.inicioMinimo ? ` y el inicio de la ejecución de la cohorte (${fechaLargaSV(cohorte.inicioMinimo)})` : ""}.
              </p>
            )}
            {erroresFechas.length > 0 && !soloLectura && (
              <div className="mt-3">
                <Aviso tono="urgente" titulo="Fechas que no se pueden guardar">
                  {erroresFechas.join(" ")}
                </Aviso>
              </div>
            )}
            {avisos.map((a) => (
              <div key={a.clave} className="mt-3">
                <Aviso tono="atencion" titulo={a.titulo}>{a.texto}</Aviso>
              </div>
            ))}
          </Seccion>

          {/* E2: firmantes y supervisor de la empresa. El emisor de la carta es el primer firmante. */}
          {entrada && personas && (
            <PersonasCarta firmantes={personas.firmantes} supervisores={personas.supervisores} valor={entrada} onChange={setEntrada}
              ultima={personas.ultima} disabled={soloLectura} empresaPendiente={personas.empresaPendiente?.nombre}
              avisoSinSupervisor={modalidad === "pasantia" ? AVISO_PASANTIA_SIN_SUPERVISOR : undefined} />
          )}

          {reglas.pedirFirma && (
            <Seccion titulo="Firma de quien emite la carta" obligatorio ayuda="Imagen de la firma del primer firmante, tal como aparece en la carta.">
              <CampoArchivo
                nombre="emisorFirma"
                accept="image/*"
                url={reemplazandoFirma ? null : firmaUrl}
                imagen
                subiendo={subiendo === "emisorFirma"}
                bloqueado={soloLectura}
                textoElegir="Elegir imagen"
                textoSubido="Firma subida"
                onElegir={(e) => subir(e, "emisorFirma")}
                onVer={() => firmaUrl && openDocument(firmaUrl)}
                onReemplazar={() => setReemplazandoFirma(true)}
              />
            </Seccion>
          )}

          <Aviso tono="atencion" titulo="Los datos deben coincidir con la carta">
            Las fechas, los firmantes y el supervisor deben ser idénticos a los de la carta adjunta; si no, la propuesta será rechazada.
          </Aviso>

          {error && <Aviso tono="urgente" titulo={error} />}
          {exito && <Aviso tono="hecho" titulo={exito} />}

          <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior} bloqueado={isLocked}>
            {esLider && (
              <>
                <button type="button" disabled={pending} onClick={() => guardar(false)} className={BOTON_PASO.secundario}>
                  Guardar borrador
                </button>
                <button type="button" disabled={pending} onClick={() => guardar(true)} className={BOTON_PASO.principal}>
                  {pending ? "Guardando..." : "Guardar y continuar"}
                </button>
              </>
            )}
          </PieRedaccion>
        </div>
      )}
    </TarjetaPaso>
  );
}

/** RP2: archivo que se sube al elegirlo. Subido: etiqueta, «Ver» y «Reemplazar»; si no, un botón para elegirlo. */
function CampoArchivo({
  nombre, accept, url, imagen, subiendo, bloqueado, textoElegir, textoSubido, onElegir, onVer, onReemplazar,
}: {
  nombre: string; accept: string; url: string | null; imagen?: boolean; subiendo: boolean; bloqueado: boolean;
  textoElegir: string; textoSubido: string;
  onElegir: (e: React.ChangeEvent<HTMLInputElement>) => void; onVer: () => void; onReemplazar: () => void;
}) {
  if (url) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {imagen && <img src={url} alt={textoSubido} className="h-12 rounded border border-gray-200 bg-white object-contain p-1" />}
        <Etiqueta tono="hecho">{textoSubido}</Etiqueta>
        <button type="button" onClick={onVer} className={BOTON_PASO.chico}>
          Ver
        </button>
        {!bloqueado && (
          <button type="button" onClick={onReemplazar} className={BOTON_PASO.chico}>
            Reemplazar
          </button>
        )}
      </div>
    );
  }
  if (subiendo) return <p className="text-sm font-semibold text-muted">Subiendo...</p>;
  if (bloqueado) return <Etiqueta tono="espera">Sin subir</Etiqueta>;
  return (
    <label className={`${BOTON_PASO.chico} cursor-pointer`}>
      {textoElegir}
      <input type="file" name={nombre} accept={accept} onChange={onElegir} className="hidden" />
    </label>
  );
}
