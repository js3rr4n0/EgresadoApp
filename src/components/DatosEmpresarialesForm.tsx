"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { updateEmpresa, solicitarRevisionEmpresa } from "@/app/actions/propuestas";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { CLASES_TONO, type Tono } from "@/lib/tonos";

// EL3 (specs/REDACTAR_FECHAS_ELEMENTOS.md): el mismo formulario en las tres modalidades, con el sistema de diseño
// (granate solo para identidad y selección, mensajes con Aviso, un solo botón principal) y el pie común.

function InputLock() {
  return (
    <div className="absolute right-3 top-3 text-slate-400">
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    </div>
  );
}

const MapSelector = dynamic(() => import("./MapSelector"), { ssr: false });

interface Empresa {
  id: number;
  nombre: string;
  area: string | null;
  descripcion: string | null;
  antecedentes: string | null;
  direccion: string | null;
  organigramaUrl: string | null;
  mapaUrl: string | null;
  habilitada: boolean;
  /** CR8: la universidad como actor (propuesta institucional). */
  esUniversidad?: boolean;
}

interface Sucursal {
  id: number;
  empresaId: number;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  mapaUrl: string | null;
  descripcion?: string | null;
  antecedentes?: string | null;
}

interface DatosEmpresarialesFormProps {
  propuestaId: number;
  initialEmpresaId: number | null;
  initialSucursalId?: number | null;
  empresas: Empresa[];
  sucursales?: Sucursal[];
  /** Paso al que se continúa (pasantía: 3; en proyecto e investigación, el que sigue en la ficha). */
  pasoSiguiente?: number;
  /** EL3: paso anterior para el pie común; null en el primer paso. */
  pasoAnterior?: number | null;
  /** EL3: propuesta en solo lectura. */
  isLocked?: boolean;
}

export default function DatosEmpresarialesForm({
  propuestaId,
  initialEmpresaId,
  initialSucursalId,
  empresas,
  sucursales = [],
  pasoSiguiente = 3,
  pasoAnterior = null,
  isLocked = false,
}: DatosEmpresarialesFormProps) {
  const router = useRouter();
  // EL3: mensajes en la página en lugar de alert()
  const [mensaje, setMensaje] = useState<{ tono: Tono; texto: string } | null>(null);
  
  const [selectedEmpresaId, setSelectedEmpresaId] = useState<number | null>(initialEmpresaId || null);
  const [selectedSucursalId, setSelectedSucursalId] = useState<number | null>(initialSucursalId || null);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  
  const [isSaving, setIsSaving] = useState(false);

  // Modals state
  const [problemMode, setProblemMode] = useState<"edit_existing" | "create_new" | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [isSubmittingRevision, setIsSubmittingRevision] = useState(false);

  const handleViewOrganigrama = (url: string) => {
    try {
      if (url.startsWith('data:')) {
        const parts = url.split(',');
        const contentType = parts[0].split(':')[1].split(';')[0];
        const raw = window.atob(parts[1]);
        const rawLength = raw.length;
        const uInt8Array = new Uint8Array(rawLength);
        for (let i = 0; i < rawLength; ++i) {
          uInt8Array[i] = raw.charCodeAt(i);
        }
        const blob = new Blob([uInt8Array], { type: contentType });
        const objectUrl = URL.createObjectURL(blob);
        window.open(objectUrl, '_blank');
      } else {
        window.open(url, '_blank');
      }
    } catch (e) {
      window.open(url, '_blank');
    }
  };

  const handleViewMap = (val: string) => {
    const url = val.startsWith('http') ? val : `https://www.google.com/maps?q=${val}`;
    window.open(url, '_blank');
  };

  // Revision Form state
  const [revData, setRevData] = useState({
    empresa: {
      nombre: "",
      area: "",
      descripcion: "",
      antecedentes: "",
      direccion: "",
      organigramaUrl: "",
      mapaUrl: "",
    },
    supervisor: {
      titulo: "",
      nombres: "",
      apellidos: "",
      cargo: "",
      especialidad: "",
      telefono: "",
      correo: "",
    }
  });

  const selectedEmpresa = empresas.find((e) => e.id === selectedEmpresaId);
  const selectedSucursal = sucursales.find((s) => s.id === selectedSucursalId);

  // Initialize search query if there's a selection
  useState(() => {
    if (selectedEmpresa) {
      if (selectedSucursal) {
        setSearchQuery(`${selectedSucursal.nombre} (Sucursal - ${selectedEmpresa.nombre})`);
      } else {
        setSearchQuery(`${selectedEmpresa.nombre} (Matriz)`);
      }
    }
  });

  const removeAccents = (str: string) => {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  };

  // CR8 (specs/CIERRE_DECANO_ASISTENCIA.md): la universidad se elige aparte, como actor, no en el buscador
  const universidad = empresas.find((e) => e.esUniversidad && e.habilitada) ?? null;
  const esInstitucional = !!selectedEmpresa?.esUniversidad;
  const elegirUniversidad = () => {
    if (!universidad || isLocked) return;
    setSelectedEmpresaId(universidad.id);
    setSelectedSucursalId(null);
    setSearchQuery(universidad.nombre);
    setIsDropdownOpen(false);
  };

  const options: any[] = [];
  empresas.filter((emp) => !emp.esUniversidad).forEach(emp => {
    const searchMatriz = removeAccents(emp.nombre.toLowerCase());
    options.push({ type: 'matriz', id: emp.id, empresaId: emp.id, nombre: emp.nombre, label: `${emp.nombre} (Matriz)`, search: searchMatriz, habilitada: emp.habilitada });
    const empSucursales = sucursales.filter(s => s.empresaId === emp.id);
    empSucursales.forEach(suc => {
      const searchSuc = removeAccents(`${suc.nombre.toLowerCase()} ${emp.nombre.toLowerCase()}`);
      options.push({
        type: 'sucursal',
        id: suc.id,
        empresaId: emp.id,
        nombre: suc.nombre,
        label: `${suc.nombre} (Sucursal - ${emp.nombre})`,
        search: searchSuc,
        habilitada: emp.habilitada
      });
    });
  });

  const normalizedQuery = removeAccents(searchQuery.toLowerCase());
  const filteredOptions = options.filter(opt => opt.search.includes(normalizedQuery));

  const handleSelectOption = (opt: any) => {
    setSelectedEmpresaId(opt.empresaId);
    if (opt.type === 'sucursal') {
      setSelectedSucursalId(opt.id);
      setSearchQuery(opt.label);
    } else {
      setSelectedSucursalId(null);
      setSearchQuery(opt.label);
    }
    setIsDropdownOpen(false);
  };

  const handleSave = async (isContinue: boolean = false) => {
    if (isLocked) return;
    if (isContinue && !selectedEmpresaId) {
      setMensaje({ tono: "urgente", texto: "Elige una empresa antes de continuar." });
      return;
    }
    setIsSaving(true);
    setMensaje(null);
    const res = await updateEmpresa(propuestaId, selectedEmpresaId, selectedSucursalId);
    setIsSaving(false);
    if (!res.success) {
      setMensaje({ tono: "urgente", texto: res.error || "No se pudo guardar la empresa." });
      return;
    }
    if (isContinue) router.push(`?id=${propuestaId}&step=${pasoSiguiente}`);
    else {
      setMensaje({ tono: "hecho", texto: "Borrador guardado." });
      router.refresh();
    }
  };

  const handleOrganigramaFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setMensaje({ tono: "urgente", texto: "El organigrama no debe superar los 10 MB." });
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setRevData(p => ({
        ...p,
        empresa: {
          ...p.empresa,
          organigramaUrl: event.target?.result as string
        }
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleProblemSelection = (mode: "edit_existing" | "create_new") => {
    setProblemMode(mode);
    
    // Reset form data
    setRevData({
      empresa: { nombre: "", area: "", descripcion: "", antecedentes: "", direccion: "", organigramaUrl: "", mapaUrl: "" },
      supervisor: { titulo: "", nombres: "", apellidos: "", cargo: "", especialidad: "", telefono: "", correo: "" }
    });
    
    setFormModalOpen(true);
  };

  // R2 (specs/REDACTAR_PROPUESTA_AJUSTES.md): la corrección se pide desde la empresa seleccionada, con sus datos ya
  // cargados; el formulario «¿Empresa no encontrada?» queda solo para registrar una empresa nueva.
  const abrirCorreccion = () => {
    if (!selectedEmpresaId) return;
    setProblemMode("edit_existing");
    prefillEmpresa(selectedSucursalId ? `sucursal-${selectedSucursalId}` : `matriz-${selectedEmpresaId}`, true);
    setFormModalOpen(true);
  };

  const abrirRegistroNueva = () => handleProblemSelection("create_new");

  const cambiarEmpresa = () => {
    setSelectedEmpresaId(null);
    setSelectedSucursalId(null);
    setSearchQuery("");
    setIsDropdownOpen(true);
    setTimeout(() => document.getElementById("buscador-empresa")?.focus(), 0);
  };

  const destinoCorreccion = revData.empresa as { targetEmpresaId?: number; targetSucursalId?: number };
  const valorCorreccion = destinoCorreccion.targetSucursalId
    ? `sucursal-${destinoCorreccion.targetSucursalId}`
    : destinoCorreccion.targetEmpresaId
      ? `matriz-${destinoCorreccion.targetEmpresaId}`
      : "";

  const handleExistingCompanySelect = (e: React.ChangeEvent<HTMLSelectElement>) => prefillEmpresa(e.target.value);

  const prefillEmpresa = (val: string, reiniciarSupervisor = false) => {
    if (reiniciarSupervisor) {
      setRevData({
        empresa: { nombre: "", area: "", descripcion: "", antecedentes: "", direccion: "", organigramaUrl: "", mapaUrl: "" },
        supervisor: { titulo: "", nombres: "", apellidos: "", cargo: "", especialidad: "", telefono: "", correo: "" },
      });
    }
    if (!val) {
      setRevData(prev => ({ 
        ...prev, 
        empresa: { ...prev.empresa, nombre: "", targetEmpresaId: undefined, targetSucursalId: undefined }
      }));
      return;
    }
    
    const [type, idStr] = val.split('-');
    const id = Number(idStr);
    const opt = options.find(o => o.type === type && o.id === id);
    
    if (opt) {
      const emp = empresas.find(x => x.id === opt.empresaId);
      const suc = type === 'sucursal' ? sucursales.find(x => x.id === id) : null;
      
      setRevData(prev => ({
        ...prev,
        empresa: {
          nombre: emp?.nombre ? emp.nombre.replace(/(\s*\((Matriz|Sucursal[^)]*)\))+$/gi, "").trim() : "",
          area: emp?.area || "",
          descripcion: emp?.descripcion || "",
          antecedentes: emp?.antecedentes || "",
          direccion: suc?.direccion || emp?.direccion || "",
          organigramaUrl: "",
          mapaUrl: suc?.mapaUrl || emp?.mapaUrl || "",
          targetEmpresaId: opt.empresaId,
          targetSucursalId: type === 'sucursal' ? id : undefined,
        }
      }));
    }
  };

  const handleSubmitRevision = async () => {
    setIsSubmittingRevision(true);
    const res = await solicitarRevisionEmpresa(propuestaId, revData, problemMode!);
    setIsSubmittingRevision(false);

    if (res.success) {
      setConfirmModalOpen(false);
      setFormModalOpen(false);
      setMensaje({ tono: "hecho", texto: "Solicitud enviada a la administración." });
      router.refresh();
    } else {
      setConfirmModalOpen(false);
      setMensaje({ tono: "urgente", texto: res.error || "No se pudo enviar la solicitud." });
    }
  };


  return (
    <div className="space-y-6">
      <div className="space-y-5">
        {universidad && (
          <fieldset className="space-y-2">
            <legend className="mb-1.5 block text-sm font-bold text-foreground">¿Quién es el beneficiario del trabajo?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { id: "externa", titulo: "Una empresa o institución", detalle: "Busca la empresa en el catálogo o solicita su registro.", activo: !esInstitucional },
                { id: "universidad", titulo: "La universidad", detalle: "Proyecto institucional: antes de la administración, lo preaprueba el Decano.", activo: esInstitucional },
              ].map((o) => (
                <label key={o.id} className={`flex cursor-pointer gap-2 rounded-lg border p-3 text-sm ${o.activo ? "border-identidad bg-identidad-suave" : "border-border bg-white hover:bg-gray-50"} ${isLocked ? "cursor-not-allowed opacity-70" : ""}`}>
                  <input type="radio" name="beneficiario" className="mt-0.5 accent-[var(--identidad)]" checked={o.activo} disabled={isLocked}
                    onChange={() => (o.id === "universidad" ? elegirUniversidad() : cambiarEmpresa())} />
                  <span>
                    <span className="block font-bold text-gray-900">{o.titulo}</span>
                    <span className="block text-xs text-gray-600">{o.detalle}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {esInstitucional && (
          <Aviso tono="espera" titulo={`Beneficiario: ${selectedEmpresa?.nombre}`}>
            Su propuesta será institucional. Al enviarla, el Decano de su facultad la preaprueba, la rechaza o la remite al Consejo
            Directivo; después sigue la revisión de la administración como cualquier otra propuesta.
          </Aviso>
        )}

        <div className={esInstitucional ? "hidden" : ""}>
          <label className="block text-sm font-bold text-foreground mb-1.5">
            Nombre de la empresa o institución <span className="text-identidad">*</span>
          </label>
          <div className="relative">
            <input
              id="buscador-empresa"
              type="text"
              disabled={isLocked}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsDropdownOpen(true);
                if (e.target.value === "") {
                  setSelectedEmpresaId(null);
                  setSelectedSucursalId(null);
                }
              }}
              onFocus={() => setIsDropdownOpen(true)}
              onBlur={() => setTimeout(() => setIsDropdownOpen(false), 200)}
              placeholder="Escribe para buscar empresa o sucursal..."
              className="w-full pl-4 pr-10 py-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad transition-colors"
            />
            {isDropdownOpen && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                {filteredOptions.length > 0 ? (
                  filteredOptions.map((opt, idx) => (
                    <div
                      key={idx}
                      onMouseDown={(e) => {
                        if (!opt.habilitada) {
                          e.preventDefault();
                          return;
                        }
                        handleSelectOption(opt);
                      }}
                      className={`px-4 py-2 ${opt.habilitada ? 'cursor-pointer hover:bg-identidad-suave hover:text-identidad transition-colors' : 'cursor-not-allowed opacity-50 line-through bg-gray-50 text-gray-500'} ${
                        opt.habilitada && ((opt.type === 'matriz' && opt.id === selectedEmpresaId && !selectedSucursalId) ||
                        (opt.type === 'sucursal' && opt.id === selectedSucursalId))
                          ? "bg-identidad-suave text-identidad font-bold"
                          : (!opt.habilitada ? "" : "text-slate-700")
                      }`}
                    >
                      {opt.label} {!opt.habilitada && <span className="text-xs ml-2 font-normal">(Deshabilitada)</span>}
                    </div>
                  ))
                ) : (
                  <div className="px-4 py-3 text-sm text-muted">No se encontraron empresas ni sucursales.</div>
                )}
              </div>
            )}
            {searchQuery && !isLocked ? (
              <button
                type="button"
                onClick={cambiarEmpresa}
                title="Quitar la selección y buscar otra empresa"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-identidad hover:bg-identidad-suave transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            ) : (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </div>
            )}
          </div>
        </div>

        {selectedEmpresa && (
          <div className="animate-in fade-in slide-in-from-top-4 duration-300 space-y-5">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-gray-50 px-4 py-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Empresa seleccionada</p>
                <p className="font-bold text-gray-800 truncate">{selectedSucursal ? `${selectedSucursal.nombre} (sucursal de ${selectedEmpresa.nombre})` : selectedEmpresa.nombre}</p>
              </div>
              <button
                type="button"
                onClick={cambiarEmpresa}
                disabled={isLocked}
                className={`shrink-0 ${BOTON_PASO.chico}`}
              >
                Cambiar empresa
              </button>
            </div>
            <div>
              <div className="md:w-1/2 mb-5">
                <label className="block text-sm font-bold text-foreground mb-1.5">
                  Área de la empresa <span className="text-identidad">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    readOnly
                    value={selectedEmpresa.area || "No definida"}
                    className="w-full px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 cursor-not-allowed focus:outline-none"
                  />
                  <InputLock />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground mb-1.5">
                  Descripción de la empresa <span className="text-identidad">*</span>
                </label>
                <div className="relative">
                  <textarea
                    readOnly
                    value={selectedSucursal?.descripcion || selectedEmpresa.descripcion || "Sin descripción"}
                    rows={6}
                    className="w-full px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 cursor-not-allowed focus:outline-none resize-y min-h-[150px]"
                  />
                  <InputLock />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-foreground mb-1.5">
                Antecedentes de la institución o empresa <span className="text-identidad">*</span>
              </label>
              <div className="relative">
                <textarea
                  readOnly
                  value={selectedSucursal?.antecedentes || selectedEmpresa.antecedentes || "Sin antecedentes"}
                  rows={6}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 cursor-not-allowed focus:outline-none resize-y min-h-[150px]"
                />
                <InputLock />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-foreground mb-1.5">
                Dirección de la empresa o sucursal <span className="text-identidad">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly
                  value={selectedSucursal ? (selectedSucursal.direccion || "Sin dirección") : (selectedEmpresa.direccion || "Sin dirección")}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 cursor-not-allowed focus:outline-none"
                />
                <InputLock />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              <div>
                <label className="block text-sm font-bold text-foreground mb-1.5">
                  Organigrama de la empresa <span className="text-identidad">*</span>
                </label>
                {selectedEmpresa.organigramaUrl ? (
                  <button
                    type="button"
                    onClick={() => handleViewOrganigrama(selectedEmpresa.organigramaUrl!)}
                    className={BOTON_PASO.chico}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                    Ver Organigrama
                  </button>
                ) : (
                  <div className="px-4 py-2 text-sm text-muted bg-slate-100 rounded-lg inline-block">No disponible</div>
                )}
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground mb-1.5">
                  Mapa de ubicación <span className="text-identidad">*</span>
                </label>
                {(() => {
                  let rawUrl = selectedSucursal?.mapaUrl || selectedEmpresa?.mapaUrl;
                  if (!rawUrl && selectedEmpresa) {
                    const firstSucursal = sucursales.find(s => s.empresaId === selectedEmpresa.id && s.mapaUrl);
                    if (firstSucursal) rawUrl = firstSucursal.mapaUrl;
                  }
                  
                  if (!rawUrl) {
                    return <div className="px-4 py-2 text-sm text-muted bg-slate-100 rounded-lg inline-block">No disponible</div>;
                  }

                  const isHttp = rawUrl.startsWith('http');
                  const embedUrl = isHttp ? rawUrl : `https://maps.google.com/maps?q=${rawUrl}&hl=es;z=14&output=embed`;

                  return (
                    <div className="flex flex-col gap-2">
                      <div className="border border-slate-200 rounded-lg overflow-hidden h-[150px] sm:h-[200px] relative bg-slate-50">
                        <iframe src={embedUrl} className="w-full h-full border-0 absolute inset-0" allowFullScreen loading="lazy"></iframe>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleViewMap(rawUrl!)}
                        className={`justify-center ${BOTON_PASO.chico}`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        Abrir en nueva pestaña
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>

            {!isLocked && (
              <Aviso
                tono="espera"
                titulo="¿Algún dato de esta empresa no es correcto?"
                accion={<button type="button" onClick={abrirCorreccion} className={`shrink-0 ${BOTON_PASO.chico}`}>Solicitar corrección de datos</button>}
              >
                Envía una solicitud de corrección; la administración la revisa antes de cambiar el catálogo.
              </Aviso>
            )}
          </div>
        )}

        {!selectedEmpresa && !isLocked && (
          <div className="mt-8 p-5 bg-gray-50 border border-border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-gray-800">¿Tu empresa no aparece en la lista?</h3>
              <p className="text-sm text-muted mt-1">Solicita que se registre. La administración revisa los datos antes de agregarla al catálogo.</p>
            </div>
            <button
              type="button"
              onClick={abrirRegistroNueva}
              className={`shrink-0 ${BOTON_PASO.secundario}`}
            >
              Registrar empresa nueva
            </button>
          </div>
        )}
      </div>

      {mensaje && <Aviso tono={mensaje.tono} titulo={mensaje.texto} />}

      {/* EL3: pie común; bloqueada, solo «Paso anterior» */}
      <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior} bloqueado={isLocked}>
        <button type="button" onClick={() => handleSave(false)} disabled={isSaving} className={BOTON_PASO.secundario}>
          {isSaving ? "Guardando..." : "Guardar borrador"}
        </button>
        <button type="button" onClick={() => handleSave(true)} disabled={isSaving || !selectedEmpresaId} className={BOTON_PASO.principal}>
          Guardar y continuar
        </button>
      </PieRedaccion>

      {/* 2. Revision Form Modal */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-border shrink-0">
              <h3 className="text-xl font-bold text-card-dark">
                {problemMode === "edit_existing" ? "Actualizar datos de empresa existente" : "Registrar nueva empresa"}
              </h3>
              <button onClick={() => setFormModalOpen(false)} className="text-muted hover:text-foreground">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-8 flex-1 bg-slate-50/50">
              {/* EMPRESA SECTION */}
              <div className="bg-white p-6 rounded-xl border border-border shadow-sm space-y-5">
                <h4 className="font-bold text-card-dark border-b border-border pb-2 mb-4">Datos de la Empresa</h4>
                
                {problemMode === "edit_existing" ? (
                  <div>
                    <label className="block text-sm font-bold text-card-dark mb-1.5">Nombre de la empresa <span className="text-identidad">*</span></label>
                    <select
                      value={valorCorreccion}
                      onChange={handleExistingCompanySelect}
                      className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-identidad/20 focus:border-identidad bg-white"
                    >
                      <option value="">Selecciona la empresa o sucursal a corregir...</option>
                      {empresas.filter(e => e.habilitada).map(emp => {
                        const empSucursales = sucursales.filter(s => s.empresaId === emp.id);
                        return (
                          <optgroup key={emp.id} label={emp.nombre}>
                            <option value={`matriz-${emp.id}`}>{emp.nombre} (Matriz)</option>
                            {empSucursales.map(suc => (
                              <option key={suc.id} value={`sucursal-${suc.id}`}>
                                {suc.nombre} (Sucursal)
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-bold text-card-dark mb-1.5">Nombre de la empresa <span className="text-identidad">*</span></label>
                    <input 
                      type="text"
                      value={revData.empresa.nombre}
                      onChange={e => setRevData(p => ({...p, empresa: {...p.empresa, nombre: e.target.value}}))}
                      className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-identidad/20 focus:border-identidad"
                      placeholder="Ej: TechSolutions S.A. de C.V."
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-card-dark mb-1.5">Área <span className="text-identidad">*</span></label>
                    <input type="text" value={revData.empresa.area} onChange={e => setRevData(p => ({...p, empresa: {...p.empresa, area: e.target.value}}))} className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-identidad/20 focus:border-identidad" />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-card-dark mb-1.5">Dirección <span className="text-identidad">*</span></label>
                    <input type="text" value={revData.empresa.direccion} onChange={e => setRevData(p => ({...p, empresa: {...p.empresa, direccion: e.target.value}}))} className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-identidad/20 focus:border-identidad" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-card-dark mb-1.5">Descripción <span className="text-identidad">*</span></label>
                  <textarea rows={10} value={revData.empresa.descripcion} onChange={e => setRevData(p => ({...p, empresa: {...p.empresa, descripcion: e.target.value}}))} className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-identidad/20 focus:border-identidad resize-y min-h-[150px]" />
                </div>

                <div>
                  <label className="block text-sm font-bold text-card-dark mb-1.5">Antecedentes <span className="text-identidad">*</span></label>
                  <textarea rows={10} value={revData.empresa.antecedentes} onChange={e => setRevData(p => ({...p, empresa: {...p.empresa, antecedentes: e.target.value}}))} className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-identidad/20 focus:border-identidad resize-y min-h-[150px]" />
                </div>

                <div className="space-y-6 pt-2 border-t border-border mt-4">
                  <div>
                    <label className="block text-sm font-bold text-card-dark mb-1.5 flex justify-between items-center">
                      <span>Ubicación GPS (Mapa)</span>
                      {revData.empresa.mapaUrl && (
                        <Etiqueta tono="hecho">Marcador asignado</Etiqueta>
                      )}
                    </label>
                    <MapSelector
                      value={revData.empresa.mapaUrl || ""}
                      onChange={(val) => setRevData(p => ({ ...p, empresa: { ...p.empresa, mapaUrl: val } }))}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-card-dark mb-1.5">Organigrama de la Empresa (Imagen o PDF)</label>
                    <input 
                      type="file" 
                      accept="image/*,application/pdf"
                      onChange={handleOrganigramaFileUpload} 
                      className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-gray-100 file:text-gray-800 hover:file:bg-gray-200 border border-border rounded-lg p-1.5 bg-white cursor-pointer"
                    />
                    <p className="text-xs text-muted mt-1">Sube un archivo de imagen o PDF de hasta 10MB.</p>

                    {revData.empresa.organigramaUrl && (
                      <div className="mt-2 flex items-center gap-3 bg-gray-50 border border-border p-2.5 rounded-lg">
                        <svg className="w-5 h-5 text-gray-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <span className="flex-1 truncate"><Etiqueta tono="hecho">Organigrama adjuntado</Etiqueta></span>
                        <button
                          type="button"
                          onClick={() => {
                            const win = window.open();
                            if (win) {
                              if (revData.empresa.organigramaUrl?.startsWith("data:image")) {
                                win.document.write(`<img src="${revData.empresa.organigramaUrl}" style="max-width:100%;height:auto;" />`);
                              } else {
                                win.document.write(`<iframe src="${revData.empresa.organigramaUrl}" width="100%" height="100%" style="border:none;"></iframe>`);
                              }
                            }
                          }}
                          className={BOTON_PASO.chico}
                        >
                          Ver Archivo
                        </button>
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>

            <div className="p-6 border-t border-border flex justify-end gap-3 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className={BOTON_PASO.secundario}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!revData.empresa.nombre}
                onClick={() => setConfirmModalOpen(true)}
                className={BOTON_PASO.principal}
              >
                {problemMode === "edit_existing" ? "Revisar empresa" : "Mandar empresa para revisión"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Confirmation Modal */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 text-center">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${CLASES_TONO.atencion.fondo} ${CLASES_TONO.atencion.texto}`}>
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
              <h3 className="text-xl font-bold text-card-dark mb-2">Antes de mandar a revisión</h3>
              <p className="text-sm text-muted">
                {problemMode === "create_new"
                  ? "La empresa nueva se manda a la administración. Puedes seguir redactando: en la carta de aceptación agrega a los firmantes y al supervisor, que se aprueban junto con la empresa. No podrás enviar la propuesta hasta que la aprueben."
                  : "La corrección se manda a la administración y la propuesta queda en espera hasta que la revisen."}<br/><br/>
                ¿Está usted de acuerdo?
              </p>
            </div>
            <div className="p-6 border-t border-border flex justify-center gap-3 bg-slate-50/50">
              <button 
                onClick={() => setConfirmModalOpen(false)}
                disabled={isSubmittingRevision}
                className={BOTON_PASO.secundario}
              >
                Cancelar
              </button>
              <button 
                onClick={handleSubmitRevision}
                disabled={isSubmittingRevision}
                className={BOTON_PASO.principal}
              >
                {isSubmittingRevision ? "Enviando..." : "Mandar para revisión"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
