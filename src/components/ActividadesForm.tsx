"use client";

import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import { useState, useEffect } from "react";
import { saveActividades } from "@/app/actions/actividades";
import { useRouter } from "next/navigation";
import ReenviarPropuestaAjustadaButton from "@/components/ReenviarPropuestaAjustadaButton";
import { generarPeriodosPasantia, fechaLocalDesdeISO, sumarDiasISO } from "@/lib/periodosPasantia";
import { REGLAS_FASE1, type ReglasPasantia } from "@/lib/reglasPasantia";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import Seccion from "@/components/redaccion/Seccion";
import { CLASES_TONO } from "@/lib/tonos";

interface Actividad {
  id: string; // internal id for UI
  /** Código con el que llegó del servidor (el que comentó el asesor); las nuevas no tienen. */
  codigoInicial?: string;
  periodo: number;
  semana: number;
  titulo: string;
  descripcion: string;
}

interface PeriodoDisplay {
  num: number;
  name: string;
  nameConAnio: string;
  range: string;
  weeks: number;
}

interface ActividadesFormProps {
  /** Pasos siguiente y anterior (por defecto, los de la fase 1; con ficha, los de la ficha). */
  pasoSiguiente?: number;
  pasoAnterior?: number;
  /** RP1: propuesta en solo lectura. */
  isLocked?: boolean;
  /** Duración, días por período y semanas (fase 1: 150, 30 y 4; con ficha, los de su ejecución; W2). */
  reglas?: Pick<ReglasPasantia, "duracionDias" | "diasPorPeriodo" | "semanasPorPeriodo">;
  propuestaId: number;
  initialFechas: { fechaInicio: string; fechaFin: string };
  initialActividades: any[];
  observaciones?: string | null;
  /** Correcciones del asesor por actividad (código → texto) y su comentario general (notas del 3-dic-2026). */
  revision?: { general: string | null; porActividad: Record<string, string> } | null;
}

export default function ActividadesForm({
  propuestaId,
  initialFechas,
  initialActividades,
  observaciones,
  revision = null,
  pasoSiguiente = 6,
  pasoAnterior = 4,
  isLocked = false,
  reglas = REGLAS_FASE1,
}: ActividadesFormProps) {
  const router = useRouter();

  const [fechaInicio, setFechaInicio] = useState(initialFechas?.fechaInicio || "");
  const [fechaFin, setFechaFin] = useState(initialFechas?.fechaFin || "");

  const [periodos, setPeriodos] = useState<PeriodoDisplay[]>([]);
  const [selectedPeriodo, setSelectedPeriodo] = useState<number>(1);

  const [actividades, setActividades] = useState<Actividad[]>([]);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showGantt, setShowGantt] = useState(true);
  // RP3: los períodos incompletos se marcan «por atender» solo después de intentar guardar
  const [intentoGuardar, setIntentoGuardar] = useState(false);

  // Parse initial activities
  useEffect(() => {
    if (initialActividades && initialActividades.length > 0) {
      const sorted = [...initialActividades].sort((a, b) => {
        if (a.periodo !== b.periodo) return a.periodo - b.periodo;
        if (a.semana !== b.semana) return a.semana - b.semana;
        return (a.numero || 0) - (b.numero || 0);
      });

      setActividades(
        sorted.map((a) => ({
          id: crypto.randomUUID(),
          codigoInicial: `${a.periodo}.${a.semana}.${a.numero}`,
          periodo: a.periodo,
          semana: a.semana,
          titulo: a.titulo || "",
          descripcion: a.descripcion || "",
        }))
      );
    }
  }, [initialActividades]);

  useEffect(() => {
    if (initialFechas?.fechaInicio) {
      setFechaInicio(initialFechas.fechaInicio);
    }
    if (initialFechas?.fechaFin) {
      setFechaFin(initialFechas.fechaFin);
    }
  }, [initialFechas?.fechaInicio, initialFechas?.fechaFin]);

  // Handle date changes and generate periods
  useEffect(() => {
    if (fechaInicio) {
      // "AAAA-MM-DD" con new Date() se lee en UTC y en El Salvador cae un día antes; se lee como fecha local.
      const start = fechaLocalDesdeISO(fechaInicio);
      setFechaFin(sumarDiasISO(fechaInicio, reglas.duracionDias));

      const generatedPeriods: PeriodoDisplay[] = generarPeriodosPasantia(start, reglas.duracionDias, reglas.diasPorPeriodo, reglas.semanasPorPeriodo).map((p) => ({
        num: p.num,
        name: p.nombre,
        nameConAnio: p.nombreConAnio,
        range: p.rango,
        weeks: p.semanas,
      }));

      setPeriodos(generatedPeriods);
      if (selectedPeriodo > generatedPeriods.length) {
        setSelectedPeriodo(1);
      }
    } else {
      setPeriodos([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fechaInicio]);

  const addRow = () => {
    if (isLocked) return;
    const periodActs = actividades.filter((a) => a.periodo === selectedPeriodo);
    const lastSemana = periodActs.length > 0 ? periodActs[periodActs.length - 1].semana : 1;

    const newAct: Actividad = {
      id: crypto.randomUUID(),
      periodo: selectedPeriodo,
      semana: lastSemana,
      titulo: "",
      descripcion: "",
    };

    setActividades((prev) => {
      const updated = [...prev, newAct];
      return updated.sort((a, b) => {
        if (a.periodo !== b.periodo) return a.periodo - b.periodo;
        return a.semana - b.semana;
      });
    });
  };

  const updateRow = (id: string, field: keyof Actividad, value: any) => {
    setActividades((prev) => {
      const updated = prev.map((a) => (a.id === id ? { ...a, [field]: value } : a));
      if (field === "semana") {
        return updated.sort((a, b) => {
          if (a.periodo !== b.periodo) return a.periodo - b.periodo;
          return a.semana - b.semana;
        });
      }
      return updated;
    });
  };

  const deleteRow = (id: string) => {
    if (isLocked) return;
    if (confirm("¿Eliminar esta actividad?")) {
      setActividades(actividades.filter((a) => a.id !== id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    setIntentoGuardar(true);
    setPending(true);
    setError(null);

    if (!fechaInicio || !fechaFin) {
      setError("Las fechas de pasantía son obligatorias.");
      setPending(false);
      return;
    }

    if (periodos.length === 0) {
      setError("No se han generado períodos válidos a partir de la fecha de inicio.");
      setPending(false);
      return;
    }

    // Validation: Minimum 4 activities per period (month), 1 per week minimum
    for (let p = 1; p <= periodos.length; p++) {
      const pDef = periodos.find((per) => per.num === p);
      const pActs = actividades.filter((a) => a.periodo === p);

      if (pActs.length < reglas.semanasPorPeriodo) {
        setError(
          `El Período ${p} (${pDef?.name || `Mes ${p}`}) debe contener un mínimo de ${reglas.semanasPorPeriodo} actividades (al menos 1 por semana). Actualmente tiene ${pActs.length}.`
        );
        setSelectedPeriodo(p);
        setPending(false);
        return;
      }

      for (const act of pActs) {
        if (!act.titulo.trim()) {
          setError(`Todas las actividades deben tener un Título (revisar Período ${p}).`);
          setSelectedPeriodo(p);
          setPending(false);
          return;
        }
        if (!act.descripcion.trim()) {
          setError(`Todas las actividades deben tener una Descripción (revisar Período ${p}).`);
          setSelectedPeriodo(p);
          setPending(false);
          return;
        }
      }

      // Check minimum 1 activity per week for weeks 1..Math.min(4, pDef.weeks)
      const weeksToCover = Math.min(4, pDef?.weeks || 4);
      for (let w = 1; w <= weeksToCover; w++) {
        const hasActInWeek = pActs.some((a) => a.semana === w);
        if (!hasActInWeek) {
          setError(
            `El Período ${p} (${pDef?.name}) debe tener al menos 1 actividad registrada en la Semana ${w}.`
          );
          setSelectedPeriodo(p);
          setPending(false);
          return;
        }
      }
    }

    // Assign sequential numbers per period
    const finalData: any[] = [];
    for (let p = 1; p <= periodos.length; p++) {
      const perActs = actividades.filter((a) => a.periodo === p);
      perActs.forEach((act, index) => {
        finalData.push({
          periodo: act.periodo,
          semana: act.semana,
          numero: index + 1,
          titulo: act.titulo.trim(),
          descripcion: act.descripcion.trim(),
        });
      });
    }

    const res = await saveActividades(propuestaId, finalData);
    if (res.success) {
      const params = new URLSearchParams(window.location.search);
      params.set("id", propuestaId.toString());
      params.set("step", String(pasoSiguiente));
      router.push(`?${params.toString()}`);
    } else {
      setError(res.error || "Error al guardar");
      setPending(false);
    }
  };

  // Correcciones del asesor: cada una sigue a su actividad aunque cambie de semana o de número.
  const correccion = (a: Actividad) => (a.codigoInicial ? revision?.porActividad[a.codigoInicial] ?? null : null);
  const observadas = actividades.filter((a) => correccion(a));
  const irAActividad = (a: Actividad) => {
    setSelectedPeriodo(a.periodo);
    setTimeout(() => document.getElementById(`actividad-${a.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  const currentPeriodActs = actividades
    .filter((a) => a.periodo === selectedPeriodo)
    .sort((a, b) => a.semana - b.semana);
  const currentPeriodDef = periodos.find((p) => p.num === selectedPeriodo);
  const maxWeeks = currentPeriodDef ? currentPeriodDef.weeks : 4;

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-8">

      {(observadas.length > 0 || !!revision?.general) && (
        <Aviso
          tono="atencion"
          titulo={observadas.length > 0 ? `${observadas.length} actividad(es) requieren ajustes` : "Observaciones del docente asesor"}
        >
          {observadas.length > 0 && (
            <p>Tu docente asesor marcó estas actividades. Haz clic en el código para ir a cada una, corrígela y, al terminar, reenvía la propuesta.</p>
          )}
          {revision?.general && (
            <p className="mt-2 whitespace-pre-wrap rounded-lg border border-border bg-white px-3 py-2 text-sm text-gray-800">
              <strong>Comentario general:</strong> {revision.general}
            </p>
          )}
          {observadas.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {observadas.map((a) => (
                <li key={a.id} className="flex items-start gap-2 text-sm text-gray-800">
                  <button type="button" onClick={() => irAActividad(a)} className={`shrink-0 rounded-md border bg-white px-2 py-0.5 font-mono text-xs font-bold hover:underline ${CLASES_TONO.atencion.borde} ${CLASES_TONO.atencion.texto}`}>
                    {a.codigoInicial}
                  </button>
                  <span><strong>{a.titulo || "Sin título"}:</strong> {correccion(a)}</span>
                </li>
              ))}
            </ul>
          )}
        </Aviso>
      )}

      {/* RP3: fechas con encabezado neutro */}
      <Seccion titulo="Fechas de ejecución" ayuda={`Vienen de la carta de aceptación; el fin se calcula con ${reglas.duracionDias} días.`}>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-foreground">Inicio de la pasantía</label>
            <input type="date" value={fechaInicio} readOnly title="Se toma de la carta de aceptación"
              className="w-full cursor-not-allowed rounded-lg border border-border bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-foreground">Fin de la pasantía</label>
            <input type="date" value={fechaFin} readOnly title="Se calcula automáticamente"
              className="w-full cursor-not-allowed rounded-lg border border-border bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none" />
          </div>
        </div>
      </Seccion>

      {periodos.length > 0 && (
        <>
          {/* Periods grid */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-base font-bold text-card-dark">Períodos del plan</h3>
                <p className="text-xs text-muted">
                  Se requieren al menos {reglas.semanasPorPeriodo} actividades por período (mínimo 1 por semana).
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowGantt(!showGantt)}
                className={BOTON_PASO.chico}
              >
                {showGantt ? "Ocultar diagrama de Gantt" : "Ver diagrama de Gantt"}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-3">
              {periodos.map((p) => {
                const isActive = selectedPeriodo === p.num;
                const pActs = actividades.filter((a) => a.periodo === p.num);
                const isComplete = pActs.length >= reglas.semanasPorPeriodo;
                const conAjustes = pActs.filter((a) => correccion(a)).length;

                return (
                  <button
                    key={p.num}
                    type="button"
                    onClick={() => setSelectedPeriodo(p.num)}
                    className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                      isActive ? "border-identidad bg-identidad-suave ring-1 ring-identidad/20" : "border-border bg-white hover:bg-gray-50"
                    }`}
                  >
                    <div className="mb-2 flex w-full items-center justify-between gap-2">
                      <span className={`flex h-7 w-7 items-center justify-center rounded-md text-xs font-black ${isActive ? "bg-identidad text-white" : "bg-gray-100 text-gray-600"}`}>
                        {p.num}
                      </span>
                      <span className="flex flex-wrap items-center justify-end gap-1">
                        {conAjustes > 0 && <Etiqueta tono="atencion">{conAjustes} por ajustar</Etiqueta>}
                        <Etiqueta tono={isComplete ? "hecho" : intentoGuardar ? "atencion" : "espera"} title={`Actividades del período (mínimo ${reglas.semanasPorPeriodo})`}>
                          {pActs.length} de {reglas.semanasPorPeriodo}
                        </Etiqueta>
                      </span>
                    </div>
                    <p className={`mb-0.5 text-base font-bold tracking-tight ${isActive ? "text-identidad" : "text-card-dark"}`}>{p.name}</p>
                    <p className="text-[11px] font-semibold text-gray-500">
                      {p.range} ({p.weeks} {p.weeks === 1 ? "sem" : "sems"})
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Activities Table */}
          <div className="mt-8 overflow-hidden rounded-xl border border-border bg-white">
            <div className="bg-slate-50 p-4 border-b border-border flex justify-between items-center flex-wrap gap-2">
              <div>
                <h4 className="text-sm font-bold text-card-dark">Actividades del período {selectedPeriodo} ({currentPeriodDef?.name})</h4>
                <p className="text-xs text-muted">
                  Este período contiene {maxWeeks} semanas. Registra el título y descripción de cada actividad en orden secuencial.
                </p>
              </div>
              {!isLocked && (
                <button type="button" onClick={addRow} className={BOTON_PASO.chico}>
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Agregar actividad
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase border-b border-border">
                  <tr>
                    <th className="px-3 py-3 w-32">Semana</th>
                    <th className="px-3 py-3 w-20 text-center">Nº</th>
                    <th className="px-3 py-3 w-24 text-center">Código</th>
                    <th className="px-3 py-3 w-1/3">Título de la actividad</th>
                    <th className="px-3 py-3">Descripción de la actividad</th>
                    {!isLocked && <th className="px-3 py-3 w-16 text-center">Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {currentPeriodActs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-muted">
                        {isLocked
                          ? "No hay actividades en este período."
                          : <>No hay actividades en este período. Usa <strong>«Agregar actividad»</strong> (se requieren al menos {reglas.semanasPorPeriodo}).</>}
                      </td>
                    </tr>
                  ) : (
                    currentPeriodActs.map((act, idx) => {
                      const minWeek = idx > 0 ? currentPeriodActs[idx - 1].semana : 1;
                      const numero = idx + 1;
                      const codigo = `${act.periodo}.${act.semana}.${numero}`;
                      const obs = correccion(act);
                      return [
                        <tr key={act.id} id={`actividad-${act.id}`} className={`border-b border-border last:border-0 ${obs ? `border-l-4 ${CLASES_TONO.atencion.fondo} ${CLASES_TONO.atencion.franja}` : "hover:bg-slate-50/50"}`}>
                          <td className="px-3 py-3">
                            <select
                              value={act.semana > maxWeeks ? maxWeeks : act.semana}
                              onChange={(e) => updateRow(act.id, "semana", parseInt(e.target.value))}
                              disabled={isLocked}
                              className="w-full rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-1 focus:ring-identidad disabled:bg-slate-50"
                            >
                              {Array.from({ length: maxWeeks }).map((_, i) => {
                                const weekNum = i + 1;
                                const isDisabled = weekNum < minWeek;
                                return (
                                  <option key={weekNum} value={weekNum} disabled={isDisabled}>
                                    Semana {weekNum} {isDisabled ? `(S${minWeek}+)` : ""}
                                  </option>
                                );
                              })}
                            </select>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <span className="inline-flex w-7 h-7 items-center justify-center bg-slate-100 text-slate-700 rounded font-bold text-xs">
                              {numero}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center">
                            <span className="rounded border border-border bg-gray-50 px-2 py-1 font-mono text-xs font-bold text-gray-700">
                              {codigo}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="text"
                              value={act.titulo}
                              onChange={(e) => updateRow(act.id, "titulo", e.target.value)}
                              placeholder="Ej. Capacitación inicial"
                              required
                              readOnly={isLocked}
                              className="w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold outline-none focus:ring-1 focus:ring-identidad read-only:bg-slate-50"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="text"
                              value={act.descripcion}
                              onChange={(e) => updateRow(act.id, "descripcion", e.target.value)}
                              placeholder="Ej. Inducción al sistema interno y herramientas..."
                              required
                              readOnly={isLocked}
                              className="w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-identidad read-only:bg-slate-50"
                            />
                          </td>
                          {!isLocked && (
                          <td className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => deleteRow(act.id)}
                              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
                              title="Borrar actividad"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </td>
                          )}
                        </tr>,
                        obs ? (
                          <tr key={`${act.id}-obs`} className={`border-b border-l-4 border-border ${CLASES_TONO.atencion.fondo} ${CLASES_TONO.atencion.franja}`}>
                            <td colSpan={6} className="px-3 pb-3 pt-0">
                              <p className="whitespace-pre-wrap rounded-lg border border-border bg-white px-3 py-2 text-xs text-gray-800">
                                <span className="mr-2"><Etiqueta tono="atencion">Requiere ajustes</Etiqueta></span>
                                <strong>Corrección del asesor ({act.codigoInicial}):</strong> {obs}
                              </p>
                            </td>
                          </tr>
                        ) : null,
                      ];
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ────────────────── DIAGRAMA DE GANTT RE-DISEÑADO ────────────────── */}
          {showGantt && actividades.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-border bg-white">
              {/* RP3: encabezado neutro, sin degradado granate */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-gray-50 px-4 py-3">
                <div>
                  <h4 className="text-sm font-bold text-card-dark">Diagrama de Gantt del plan</h4>
                  <p className="text-xs text-muted">Cada actividad en la semana de su período.</p>
                </div>
                <span className="text-xs font-semibold text-gray-600">{actividades.length} actividades</span>
              </div>

              <div className="overflow-x-auto p-4 bg-slate-50/50">
                <table className="w-full text-xs border-collapse min-w-[700px] bg-white rounded-lg overflow-hidden border border-slate-200 shadow-2xs">
                  <thead>
                    <tr className="bg-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-700">
                      <th className="w-24 border-r border-slate-200 p-2.5 text-center">Código</th>
                      <th className="w-52 border-r border-slate-200 p-2.5 text-left">Actividad</th>
                      {periodos.map((p) => {
                        return (
                          <th key={p.num} colSpan={p.weeks} className="border-r border-slate-200 p-2 text-center font-bold">
                            <div className="text-[11px] font-extrabold uppercase text-gray-800">Período {p.num}</div>
                            <div className="text-[9.5px] font-semibold uppercase tracking-normal text-gray-500">
                              ({p.nameConAnio})
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                    <tr className="bg-slate-100 text-slate-700 font-bold text-[10px] border-b border-slate-300">
                      <th className="p-2 border-r border-slate-200" colSpan={2}>
                        Semanas por Período
                      </th>
                      {periodos.flatMap((p) =>
                        Array.from({ length: p.weeks }).map((_, wIdx) => (
                          <th key={`${p.num}-${wIdx + 1}`} className="p-1.5 text-center border-r border-slate-200 w-10 font-mono bg-slate-50">
                            S{wIdx + 1}
                          </th>
                        ))
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {actividades.map((act, idx) => {
                      const isEven = idx % 2 === 0;
                      return (
                        <tr key={act.id} className={isEven ? "bg-white hover:bg-slate-50" : "bg-slate-50/60 hover:bg-slate-100/70"}>
                          <td className="py-1 px-1.5 text-center font-mono font-bold text-slate-800 border-r border-slate-200">
                            <span className="inline-block rounded border border-slate-300 bg-slate-100 px-1 text-[10px] font-black text-gray-700">
                              {act.periodo}.{act.semana}
                            </span>
                          </td>
                          <td className="py-1 px-2 font-medium text-slate-900 border-r border-slate-200 truncate max-w-[220px]" title={act.titulo || act.descripcion}>
                            <span className="font-bold text-slate-900 text-xs truncate block leading-tight">{act.titulo || act.descripcion}</span>
                          </td>
                          {periodos.flatMap((p) =>
                            Array.from({ length: p.weeks }).map((_, wIdx) => {
                              const weekNum = wIdx + 1;
                              const isActiveCell = act.periodo === p.num && act.semana === weekNum;
                              return (
                                <td
                                  key={`${act.id}-${p.num}-${weekNum}`}
                                  className="p-0 border-r border-slate-200/60 text-center align-middle h-6"
                                >
                                  {isActiveCell && (
                                    <div className="mx-0.5 my-0.5 flex items-center justify-center gap-1 rounded bg-gray-700 px-1 py-0.5 text-[9px] font-extrabold text-white">
                                      <span className="w-1 h-1 rounded-full bg-white"></span>
                                      <span>S{weekNum}</span>
                                    </div>
                                  )}
                                </td>
                              );
                            })
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="bg-slate-100 px-4 py-2 flex items-center justify-between text-xs text-slate-600 font-semibold border-t border-slate-200">
                <span>Total de actividades: {actividades.length}</span>
                <div className="flex items-center gap-4 text-[11px]">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-3 w-3 rounded bg-gray-700"></span>
                    Semana programada
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-white border border-slate-300 inline-block"></span>
                    Sin actividad
                  </span>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {error && <Aviso tono="urgente" titulo={error} />}

      {/* RP1: pie común. Con observaciones, el principal es reenviar y guardar pasa a secundario. */}
      <PieRedaccion propuestaId={propuestaId} pasoAnterior={observaciones ? null : pasoAnterior} bloqueado={isLocked}>
        <button
          type="submit"
          disabled={pending || periodos.length === 0}
          className={observaciones ? BOTON_PASO.secundario : BOTON_PASO.principal}
        >
          {pending ? "Guardando..." : observaciones ? "Guardar cambios del plan" : "Guardar y continuar"}
        </button>
        {observaciones && <ReenviarPropuestaAjustadaButton propuestaId={propuestaId} />}
      </PieRedaccion>
    </form>
  );
}
