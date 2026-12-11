// Objetivos específicos como tabla (11-dic-2026): los apartados «Objetivos» del protocolo y del informe final guardaban
// los específicos como una lista de títulos (uno por línea). Desde el 11-dic-2026 son una tabla [título, descripción],
// como en la propuesta. La app lee la lista de antes como tabla con la descripción vacía; este script la convierte y
// completa la descripción con la de la propuesta (detalles_proyecto) cuando el título coincide.
//
// Revisa las respuestas del protocolo (respuestas_espacios) y las versiones de los capítulos del informe final
// (versiones_capitulo). Las versiones se cambian en su lugar solo si el informe final está en redacción; las de un
// informe entregado o aprobado no se tocan, porque su huella quedó firmada.
//
// Si el informe en redacción ya tiene firmas de ratificación vigentes, la versión se convierte solo con
// --mantener-firmas: se recalcula la huella y las firmas que eran vigentes pasan a la huella nueva (conversión de formato
// de datos de prueba; en la base principal, mejor dejar que el equipo vuelva a ratificar).
//
// Uso: npx tsx --conditions=react-server --env-file=.env.local scripts/convertir_objetivos_tabla.ts [--aplicar] [--mantener-firmas]
import crypto from "crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../src/lib/db";
import { detallesProyecto, informesFinalesFicha, ratificacionesInformeFinal, respuestasEspacios, versionesCapitulo } from "../src/lib/schema";
import { esEtapaInformeFinal } from "../src/lib/fichas/tipos";
import { fichaDePropuesta } from "../src/lib/fichas/fichaDePropuesta";
import { leerApartado, guardarComoTexto, lineas, TIPOS_APARTADO } from "../src/lib/fichas/apartadosAcademicos";
import type { Espacio } from "../src/lib/fichas/tipos";

const APLICAR = process.argv.includes("--aplicar");
const MANTENER_FIRMAS = process.argv.includes("--mantener-firmas");

/** Huella del informe final como la calcula la app (informeFinalFicha.ts): última versión de cada capítulo de la ficha. */
async function huellaInforme(propuestaId: number, ids: string[]): Promise<string> {
  const versiones = await db.select().from(versionesCapitulo).where(eq(versionesCapitulo.propuestaId, propuestaId));
  const ultima = new Map<string, (typeof versiones)[number]>();
  for (const v of versiones) if ((ultima.get(v.espacioId)?.numero ?? 0) < v.numero) ultima.set(v.espacioId, v);
  const partes = ids.map((id) => [id, ultima.get(id)?.numero ?? null, ultima.get(id)?.contenido ?? ""]);
  return crypto.createHash("sha256").update(JSON.stringify(partes)).digest("hex");
}
const PARTES = ["especificos", "especificos_finales"];

const esLista = (v: string | undefined) => {
  if (!v?.trim()) return false;
  try {
    return !Array.isArray(JSON.parse(v));
  } catch {
    return true;
  }
};

/** Convierte las partes en lista a tabla; devuelve el contenido nuevo o null si no había nada que convertir. */
function convertir(contenido: string, tipo: string, descripciones: Map<string, string>): string | null {
  const t = TIPOS_APARTADO[tipo];
  if (!t) return null;
  const c = leerApartado(t, contenido);
  let cambio = false;
  for (const id of PARTES) {
    if (!esLista(c.partes[id])) continue;
    const filas = lineas(c.partes[id]).map((l) => {
      const clave = l.toLowerCase().replace(/^[\d.)\-•\s]+/, "").trim();
      return [l, descripciones.get(clave) ?? ""];
    });
    c.partes[id] = JSON.stringify(filas);
    cambio = true;
  }
  return cambio ? guardarComoTexto(c) : null;
}

async function main() {
  let cambios = 0;
  const espaciosObjetivos = async (propuestaId: number) => {
    const ficha = await fichaDePropuesta(propuestaId);
    const todos: Espacio[] = (ficha?.definicion.etapas ?? []).flatMap((e) => ("espacios" in e ? (e.espacios as Espacio[]) : []));
    return new Map(todos.filter((e) => e.elemento === "apartado" && ["objetivos", "objetivos_informe"].includes(String(e.parametros.tipo))).map((e) => [e.id, String(e.parametros.tipo)]));
  };
  const descripcionesDe = async (propuestaId: number) => {
    const [det] = await db.select({ o: detallesProyecto.objetivosEspecificos }).from(detallesProyecto).where(eq(detallesProyecto.propuestaId, propuestaId));
    const lista = (Array.isArray(det?.o) ? det.o : []) as { titulo?: string; descripcion?: string }[];
    return new Map(lista.map((o) => [String(o?.titulo ?? "").trim().toLowerCase(), String(o?.descripcion ?? "").trim()]));
  };

  // Protocolo.
  const respuestas = await db.select().from(respuestasEspacios);
  const porPropuesta = new Map<number, typeof respuestas>();
  for (const r of respuestas) porPropuesta.set(r.propuestaId, [...(porPropuesta.get(r.propuestaId) ?? []), r]);
  for (const [propuestaId, filas] of porPropuesta) {
    const tipos = await espaciosObjetivos(propuestaId);
    const desc = await descripcionesDe(propuestaId);
    for (const r of filas) {
      const tipo = tipos.get(r.espacioId);
      if (!tipo || !r.contenido) continue;
      const nuevo = convertir(r.contenido, tipo, desc);
      if (!nuevo) continue;
      cambios++;
      console.log(`Protocolo de la propuesta ${propuestaId}, «${r.espacioId}»: lista a tabla${APLICAR ? " (aplicado)" : ""}.`);
      if (APLICAR) await db.update(respuestasEspacios).set({ contenido: nuevo }).where(and(eq(respuestasEspacios.propuestaId, propuestaId), eq(respuestasEspacios.espacioId, r.espacioId)));
    }
  }

  // Informe final: solo los que siguen en redacción.
  const informes = await db.select({ propuestaId: informesFinalesFicha.propuestaId, estado: informesFinalesFicha.estado }).from(informesFinalesFicha);
  for (const inf of informes) {
    const tipos = await espaciosObjetivos(inf.propuestaId);
    if (tipos.size === 0) continue;
    const versiones = await db.select().from(versionesCapitulo).where(and(eq(versionesCapitulo.propuestaId, inf.propuestaId), inArray(versionesCapitulo.espacioId, [...tipos.keys()])));
    const desc = await descripcionesDe(inf.propuestaId);
    const ficha = await fichaDePropuesta(inf.propuestaId);
    const ids = (ficha?.definicion.etapas.find(esEtapaInformeFinal)?.espacios ?? []).map((e) => e.id);
    const antes = await huellaInforme(inf.propuestaId, ids);
    const firmas = await db.select().from(ratificacionesInformeFinal).where(eq(ratificacionesInformeFinal.propuestaId, inf.propuestaId));
    const vigentes = firmas.filter((f) => f.huellaFirmada === antes);
    let convertidas = 0;
    for (const v of versiones) {
      const nuevo = convertir(v.contenido, tipos.get(v.espacioId)!, desc);
      if (!nuevo) continue;
      if (inf.estado === "redactando" && vigentes.length && !MANTENER_FIRMAS) {
        console.log(`Informe final de la propuesta ${inf.propuestaId}, «${v.espacioId}» v${v.numero}: se deja como está porque tiene ${vigentes.length} firma(s) de ratificación vigentes (use --mantener-firmas).`);
        continue;
      }
      if (inf.estado !== "redactando") {
        console.log(`Informe final de la propuesta ${inf.propuestaId} (${inf.estado}), «${v.espacioId}» v${v.numero}: se deja como está (la app la muestra como tabla sin descripción).`);
        continue;
      }
      cambios++;
      console.log(`Informe final de la propuesta ${inf.propuestaId}, «${v.espacioId}» v${v.numero}: lista a tabla${APLICAR ? " (aplicado)" : ""}.`);
      if (APLICAR) await db.update(versionesCapitulo).set({ contenido: nuevo }).where(eq(versionesCapitulo.id, v.id));
      convertidas++;
    }
    if (APLICAR && convertidas && vigentes.length) {
      const despues = await huellaInforme(inf.propuestaId, ids);
      await db.update(ratificacionesInformeFinal).set({ huellaFirmada: despues })
        .where(and(eq(ratificacionesInformeFinal.propuestaId, inf.propuestaId), eq(ratificacionesInformeFinal.huellaFirmada, antes)));
      console.log(`  ${vigentes.length} firma(s) de ratificación pasan a la huella nueva.`);
    }
  }
  console.log(cambios ? `\n${cambios} cambio(s)${APLICAR ? " aplicados" : "; córralo con --aplicar para guardarlos"}.` : "No hay objetivos en lista por convertir.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
