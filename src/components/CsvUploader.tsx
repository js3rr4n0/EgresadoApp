"use client";

// Carga Masiva (specs/SUPERADMIN_AJUSTES.md, U1): sistema de diseño (SISTEMA_DISENO.md §7); la validación y el guardado no cambian.

import { useState } from "react";
import Papa from "papaparse";
import { validateAndInsertCsv } from "@/app/actions/csv";
import { clasesBoton } from "@/components/ui/Boton";

type ImportType = "facultades" | "carreras" | "usuarios";

const NOMBRE_TIPO: Record<ImportType, string> = { facultades: "Facultades", carreras: "Carreras", usuarios: "Usuarios" };

const EXPECTED_HEADERS = {
  facultades: ["nombre", "codigo", "activa"],
  carreras: ["nombre", "codigo", "facultad_codigo", "activa"],
  usuarios: ["nombre_completo", "correo", "rol", "carnet", "cohorte", "carrera_codigo", "facultad_codigo", "activo", "carreras_asignadas"],
};

export default function CsvUploader() {
  const [selectedType, setSelectedType] = useState<ImportType>("facultades");
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<Record<string, string>[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [isPending, setIsPending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [isValidating, setIsValidating] = useState(false);

  const resetState = () => {
    setFileName(null);
    setParsedData(null);
    setErrors([]);
    setIsSuccess(false);
    setIsValidating(false);
  };

  const handleTypeChange = (type: ImportType) => {
    setSelectedType(type);
    resetState();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsSuccess(false);
    setErrors([]);
    setParsedData(null);
    setIsValidating(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: async (results) => {
        if (results.errors.length > 0) {
          setErrors(results.errors.map(err => `Error CSV Fila ${err.row}: ${err.message}`));
          setIsValidating(false);
          return;
        }

        const data = results.data as Record<string, string>[];
        // Basic column validation
        const expected = EXPECTED_HEADERS[selectedType];
        const actual = Object.keys(data[0] || {});
        
        const missing = expected.filter(h => !actual.includes(h));
        if (missing.length > 0) {
          setErrors([`El archivo no tiene el formato correcto. Faltan las columnas: ${missing.join(", ")}`]);
          setIsValidating(false);
          return;
        }

        setParsedData(data);
        
        // Immediate Validation against DB
        const result = await validateAndInsertCsv(selectedType, data, true); // dryRun = true
        if (!result.success && result.errors) {
          setErrors(result.errors);
        }
        setIsValidating(false);
      },
      error: (error: Error) => {
        setErrors([`Error al leer el archivo: ${error.message}`]);
        setIsValidating(false);
      }
    });
  };

  const handleConfirmAndUpload = async () => {
    if (!parsedData || parsedData.length === 0) return;
    setIsPending(true);
    setErrors([]);

    const result = await validateAndInsertCsv(selectedType, parsedData);
    
    if (result.success) {
      setIsSuccess(true);
      setParsedData(null); // Clear preview to show success message clearly
    } else {
      setErrors(result.errors || ["Ocurrió un error desconocido."]);
    }
    
    setIsPending(false);
  };

  const titulo = (paso: number, texto: React.ReactNode) => (
    <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gray-900 text-[11px] text-white" aria-hidden="true">{paso}</span>
      {texto}
    </h2>
  );

  const listaErrores = (
    <div role="alert" className="overflow-hidden rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo">
      <p className="border-b border-estado-urgente-borde px-4 py-2 text-xs font-bold text-estado-urgente">
        {errors.length === 1 ? "Se encontró 1 error en el archivo" : `Se encontraron ${errors.length} errores en el archivo`}
      </p>
      <ul className="max-h-48 space-y-1.5 overflow-y-auto px-4 py-3">
        {errors.map((err, idx) => {
          const match = err.match(/^Fila (\d+): (.*)/);
          return (
            <li key={idx} className="flex items-start gap-2 text-xs text-gray-800">
              {match && <span className="shrink-0 rounded border border-estado-urgente-borde bg-white px-1.5 py-0.5 text-[11px] font-bold text-estado-urgente">Fila {match[1]}</span>}
              <span>{match ? match[2] : err}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      {/* 1. Formato */}
      <section aria-labelledby="paso-formato" className="w-full shrink-0 space-y-3 lg:w-64">
        <div id="paso-formato">{titulo(1, "Elige qué vas a cargar")}</div>
        <div className="space-y-2" role="radiogroup" aria-label="Formato del archivo">
          {(Object.keys(EXPECTED_HEADERS) as ImportType[]).map((type) => {
            const activo = selectedType === type;
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={activo}
                onClick={() => handleTypeChange(type)}
                className={`w-full rounded-lg border bg-white px-4 py-3 text-left transition-colors ${activo ? "border-identidad ring-1 ring-identidad" : "border-border hover:bg-gray-50"}`}
              >
                <span className={`block text-sm font-bold ${activo ? "text-identidad" : "text-gray-900"}`}>{NOMBRE_TIPO[type]}</span>
                <span className="block font-mono text-[11px] text-gray-500">{type}.csv</span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Archivo" className="min-h-[360px] w-full min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        {/* 2. Subir */}
        {!parsedData && !isSuccess && (
          <div className="space-y-4 px-5 py-4">
            {titulo(2, <>Sube el archivo <span className="font-mono">{selectedType}.csv</span></>)}

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-gray-50 px-6 py-10 text-center hover:bg-gray-100">
              <svg className="mb-3 h-8 w-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
              <span className="text-sm font-semibold text-gray-900">{isValidating ? "Revisando el archivo..." : "Haz clic para elegir el archivo"}</span>
              <span className="mt-0.5 text-xs text-gray-600">Formato .csv, con la primera fila de encabezados.</span>
              <span className={`mt-4 ${clasesBoton("principal")}`}>Seleccionar archivo</span>
              <input type="file" accept=".csv" className="sr-only" onChange={handleFileUpload} />
            </label>

            {errors.length > 0 && listaErrores}

            <div className="rounded-lg border border-border px-4 py-3">
              <p className="mb-2 text-xs font-semibold text-gray-700">Columnas que debe tener {selectedType}.csv</p>
              <div className="flex flex-wrap gap-1.5">
                {EXPECTED_HEADERS[selectedType].map((col) => (
                  <code key={col} className="rounded border border-border bg-gray-50 px-2 py-0.5 text-[11px] text-gray-800">{col}</code>
                ))}
              </div>
              {selectedType === "usuarios" && (
                <p className="mt-3 text-xs text-gray-600">
                  La cohorte de cada egresado es el nombre de un ciclo de Configuración de cohortes (por ejemplo, C1-2026). Los usuarios
                  importados entran con la contraseña inicial <strong>Egresado123!</strong>; compártela por un medio seguro.
                </p>
              )}
            </div>
          </div>
        )}

        {/* 3. Revisar y confirmar */}
        {parsedData && (
          <div className="flex h-full flex-col">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="space-y-1">
                {titulo(3, "Revisa los datos antes de guardarlos")}
                <p className="text-xs text-gray-600">
                  <span className="font-semibold text-gray-800">{fileName}</span> · {parsedData.length} {parsedData.length === 1 ? "registro" : "registros"}
                </p>
              </div>
              <button type="button" onClick={resetState} className={clasesBoton("secundario")}>
                Cancelar y subir otro
              </button>
            </header>

            <div className="space-y-4 px-5 py-4">
              {errors.length > 0 && listaErrores}

              <div className="overflow-hidden rounded-lg border border-border">
                <div className="max-h-[300px] overflow-auto">
                  <table className="w-full whitespace-nowrap text-left text-sm">
                    <thead className="sticky top-0 z-10 border-b border-border bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-gray-500">#</th>
                        {EXPECTED_HEADERS[selectedType].map((col) => (
                          <th key={col} className="px-3 py-2 font-mono text-[11px] font-bold text-gray-500">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {parsedData.slice(0, 100).map((row, idx) => (
                        <tr key={idx} className="hover:bg-gray-50">
                          <td className="px-3 py-2 text-xs font-bold text-gray-500">{idx + 1}</td>
                          {EXPECTED_HEADERS[selectedType].map((col) => (
                            <td key={col} className="max-w-[200px] truncate px-3 py-2 text-gray-800">{row[col]}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {parsedData.length > 100 && (
                  <p className="border-t border-border bg-gray-50 px-3 py-2 text-center text-[11px] text-gray-600">Se muestran los primeros 100 de {parsedData.length} registros.</p>
                )}
              </div>
            </div>

            <footer className="mt-auto flex flex-col items-start justify-between gap-3 border-t border-border bg-gray-50 px-5 py-3 sm:flex-row sm:items-center">
              <p className="text-xs text-gray-700">
                {isValidating
                  ? "Revisando los datos contra la base..."
                  : errors.length > 0
                    ? "Corrige los errores en el archivo y vuelve a subirlo: no se guarda nada mientras tenga errores."
                    : "Sin errores. Revisa que las columnas coincidan antes de guardar."}
              </p>
              <button
                type="button"
                onClick={handleConfirmAndUpload}
                disabled={errors.length > 0 || isPending || isValidating}
                className={`${clasesBoton("principal")} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {isPending ? "Guardando..." : `Guardar ${parsedData.length} ${parsedData.length === 1 ? "registro" : "registros"}`}
              </button>
            </footer>
          </div>
        )}

        {/* Listo */}
        {isSuccess && (
          <div className="space-y-4 px-5 py-8 text-center">
            <div className="mx-auto max-w-md rounded-lg border border-estado-hecho-borde bg-estado-hecho-fondo px-4 py-4">
              <p className="text-sm font-bold text-estado-hecho">Importación terminada</p>
              <p className="mt-1 text-xs text-gray-700">Todos los registros de {fileName} se revisaron y se guardaron.</p>
            </div>
            <button type="button" onClick={resetState} className={clasesBoton("secundario")}>
              Subir otro archivo
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
