"use client";
// Revisión del asesor en la ficha (R1, specs/fichas/REVISION_ASESOR.md): las casillas de la rúbrica que marca al revisar
// cada elemento (alimentan la rúbrica de los informes) y cuánto revisa de una vez.

import { clasesBoton } from "@/components/ui/Boton";
import { leerConfigRevision, NOMBRE_LIMITE, type ConfigRevision, type LimiteRevision, type ObservacionRubrica } from "@/lib/revision/configRevision";
import { campoCompacto, etiquetaCompacta, Tarjeta } from "./EditorPropuesta";
import { nuevoId } from "./ids";

export default function EditorRevisionAsesor({ pre, valor, modalidad, editable, onChange }: {
  pre: string;
  valor: unknown;
  modalidad: string;
  editable: boolean;
  onChange: (c: ConfigRevision) => void;
}) {
  const c = leerConfigRevision(valor, modalidad);

  return (
    <div className="space-y-3">
    <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)] gap-3">
      <Tarjeta titulo="Casillas de la rúbrica">
        <ListaCasillas pre={`${pre}-obs`} editable={editable} lista={c.observaciones} onChange={(observaciones) => onChange({ ...c, observaciones })}
          ayuda="El asesor las marca al revisar cada registro (actividad, elemento de investigación, capítulo…). Son los criterios que el sistema no puede validar solo y alimentan la rúbrica de los informes. Las mismas sirven para las tres modalidades." />
      </Tarjeta>


      <Tarjeta titulo="Cuánto revisa de una vez">
        <div className="space-y-2">
          <label htmlFor={`${pre}-limite`} className={etiquetaCompacta}>Límite de revisión</label>
          <select id={`${pre}-limite`} className={`${campoCompacto} w-full`} disabled={!editable} value={c.limite}
            onChange={(e) => onChange({ ...c, limite: e.target.value as LimiteRevision })}>
            {(Object.keys(NOMBRE_LIMITE) as LimiteRevision[]).map((l) => <option key={l} value={l}>{NOMBRE_LIMITE[l]}</option>)}
          </select>
          <p className="text-[11px] text-gray-500">
            El asesor revisa cada elemento del plan (actividad, macroactividad, objetivo y, en investigación, la metodología y los demás elementos), y
            aprueba o devuelve de una vez lo enviado en este lapso.
          </p>
        </div>
      </Tarjeta>
    </div>
      <Tarjeta titulo="Casillas para los productos de cada objetivo">
        <ListaCasillas pre={`${pre}-prod`} editable={editable} lista={c.observacionesProductos} onChange={(observacionesProductos) => onChange({ ...c, observacionesProductos })}
          ayuda="El asesor las marca al revisar los productos y la conclusión de cada objetivo específico (por ejemplo, «El producto no corresponde al objetivo»)." />
      </Tarjeta>
      {modalidad !== "pasantia" && (
        <Tarjeta titulo="Casillas del informe de período">
          <ListaCasillas pre={`${pre}-inf`} editable={editable} lista={c.observacionesInforme} onChange={(observacionesInforme) => onChange({ ...c, observacionesInforme })}
            ayuda="El asesor las marca al revisar el informe de cada período: lo que el sistema no puede comprobar (secuencia lógica, metodología e instrumentos, uso del apartado de modificaciones, claridad de los gráficos, contenido sin citar). Con una casilla marcada el informe no se aprueba." />
        </Tarjeta>
      )}
      <Tarjeta titulo="Casillas del informe final">
        <ListaCasillas pre={`${pre}-final`} editable={editable} lista={c.observacionesFinal} onChange={(observacionesFinal) => onChange({ ...c, observacionesFinal })}
          ayuda="El asesor las marca al revisar el informe final: lo que el sistema no puede comprobar (tono de los agradecimientos, finalidad de la introducción, gramática, dicción, resultados o conclusiones, cronograma firmado). Las casillas que agregue aparecen al final de la rúbrica. Con una casilla marcada el informe final no se aprueba." />
      </Tarjeta>
    </div>
  );
}

/** Casillas de la rúbrica: lo que marca el asesor, lo que lee el egresado y el criterio en la rúbrica del informe. */
function ListaCasillas({ pre, lista, editable, ayuda, onChange }: {
  pre: string;
  lista: ObservacionRubrica[];
  editable: boolean;
  ayuda: string;
  onChange: (l: ObservacionRubrica[]) => void;
}) {
  const setObs = (i: number, cambios: Partial<ObservacionRubrica>) => onChange(lista.map((o, k) => (k === i ? { ...o, ...cambios } : o)));
  return (
        <div className="space-y-2">
          <p className="text-[11px] text-gray-500">{ayuda}</p>
          <ol className="space-y-2">
            {lista.map((o, i) => (
              <li key={o.id} className="border border-gray-200 rounded-md p-2 space-y-1.5">
                <div className="flex items-start gap-2">
                  <span className="w-5 text-[11px] font-bold text-gray-400 text-right pt-1.5">{i + 1}</span>
                  <div className="flex-1 space-y-1.5">
                    <div>
                      <label htmlFor={`${pre}-${i}-label`} className={etiquetaCompacta}>Lo que marca el asesor</label>
                      <input id={`${pre}-${i}-label`} className={`${campoCompacto} w-full font-bold`} disabled={!editable} value={o.label} onChange={(e) => setObs(i, { label: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor={`${pre}-${i}-detalle`} className={etiquetaCompacta}>Lo que lee el egresado</label>
                      <input id={`${pre}-${i}-detalle`} className={`${campoCompacto} w-full`} disabled={!editable} value={o.detalle} onChange={(e) => setObs(i, { detalle: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor={`${pre}-${i}-criterio`} className={etiquetaCompacta}>Criterio en la rúbrica del informe</label>
                      <input id={`${pre}-${i}-criterio`} className={`${campoCompacto} w-full`} disabled={!editable} value={o.criterio} onChange={(e) => setObs(i, { criterio: e.target.value })} />
                    </div>
                  </div>
                  {editable && (
                    <button type="button" onClick={() => onChange(lista.filter((_, k) => k !== i))}
                      className="text-xs font-bold text-gray-500 hover:text-gray-900 hover:underline pt-1.5">Quitar</button>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {editable && (
            <button type="button" onClick={() => onChange([...lista, { id: nuevoId("obs"), label: "Nueva casilla", detalle: "", criterio: "" }])}
              className={clasesBoton("enlace")}>+ Casilla de la rúbrica</button>
          )}
        </div>
  );
}
