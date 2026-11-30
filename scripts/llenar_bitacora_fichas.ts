// G4 (specs/SEGUIMIENTO_COORDINADOR.md): la bitácora de proyecto e investigación empezó a registrarse el 30-nov-2026.
// Este script agrega a la bitácora lo que ya había antes, con las fechas guardadas en cada entrega: el envío y la última
// revisión del plan, de cada registro de actividad, de cada informe del período, de los productos de cada objetivo y de
// cada capítulo del informe final, y la entrega y aprobación de la versión final. De cada entrega solo se conoce su último
// envío y su última revisión (las vueltas anteriores no se guardaron).
// Se puede ejecutar más de una vez: no repite un evento que ya existe (mismo proceso, tipo y referencia).
// Uso: npx tsx --conditions=react-server --env-file=.env.local scripts/llenar_bitacora_fichas.ts
import { inArray } from "drizzle-orm";
import { db } from "../src/lib/db";
import {
  bitacoraEventos,
  entregasObjetivo,
  informesFinalesFicha,
  informesPlan,
  planesTrabajo,
  propuestas,
  registrosPlan,
} from "../src/lib/schema";
import { aplanar, type NodoPlan } from "../src/lib/fichas/planTrabajo";
import { fichaDePropuesta } from "../src/lib/fichas/fichaDePropuesta";
import { esEtapaInformeFinal } from "../src/lib/fichas/tipos";
import type { EstadoDeCapitulo } from "../src/lib/fichas/informeFinalFicha";
import { exigirBaseDesarrollo } from "./fichas/guardia";

type Evento = typeof bitacoraEventos.$inferInsert;

async function run() {
  exigirBaseDesarrollo("llenar_bitacora_fichas");
  const props = await db
    .select({ id: propuestas.id, egresadoId: propuestas.egresadoId, asesorId: propuestas.asesorId })
    .from(propuestas)
    .where(inArray(propuestas.tipo, ["proyecto", "investigacion"]));
  if (!props.length) return console.log("No hay propuestas de proyecto o investigación.");
  const ids = props.map((p) => p.id);
  const prop = new Map(props.map((p) => [p.id, p]));

  const existentes = await db
    .select({ propuestaId: bitacoraEventos.propuestaId, tipo: bitacoraEventos.tipo, referencia: bitacoraEventos.referencia })
    .from(bitacoraEventos)
    .where(inArray(bitacoraEventos.propuestaId, ids));
  const ya = new Set(existentes.map((e) => `${e.propuestaId}|${e.tipo}|${e.referencia}`));
  const nuevos: Evento[] = [];
  const agregar = (e: Evento) => {
    const clave = `${e.propuestaId}|${e.tipo}|${e.referencia}`;
    if (ya.has(clave)) return;
    ya.add(clave);
    nuevos.push(e);
  };
  const revision = (estado: string) => (estado === "aprobado" ? "aprobado" : estado === "observado" ? "observado" : null);
  const verbo = (estado: string) => (estado === "aprobado" ? "Aprobó" : "Hizo observaciones a");

  // Plan de trabajo
  const planes = await db.select().from(planesTrabajo).where(inArray(planesTrabajo.propuestaId, ids));
  const nodos = new Map(planes.map((pl) => [pl.propuestaId, new Map(aplanar(pl.arbol as NodoPlan).map((n) => [n.id, n]))]));
  for (const pl of planes) {
    if (pl.enviadoEn) {
      agregar({ propuestaId: pl.propuestaId, actorId: prop.get(pl.propuestaId)!.egresadoId, actorRol: "egresado", tipo: "plan_enviado", descripcion: "Envió el plan de trabajo al asesor para revisión.", referencia: "plan", creadoEn: pl.enviadoEn });
    }
    const r = revision(pl.estado);
    if (r && pl.revisadoEn) {
      agregar({ propuestaId: pl.propuestaId, actorId: pl.revisadoPor ?? prop.get(pl.propuestaId)!.asesorId, actorRol: "asesor", tipo: `plan_${r}`, descripcion: `${r === "aprobado" ? "Aprobó el" : "Hizo observaciones al"} plan de trabajo.`, detalle: pl.comentarioAsesor, referencia: "plan", creadoEn: pl.revisadoEn });
    }
  }

  // Registros de actividades
  const regs = await db.select().from(registrosPlan).where(inArray(registrosPlan.propuestaId, ids));
  for (const g of regs) {
    if (g.estado === "borrador") continue;
    const n = nodos.get(g.propuestaId)?.get(g.nodoId);
    const nombre = `${n?.codigo ?? ""} "${n?.titulo || "actividad"}" (período ${g.periodo})`;
    const ref = `registro:${g.nodoId}:${g.periodo}`;
    if (g.enviadoEn) {
      agregar({ propuestaId: g.propuestaId, actorId: g.egresadoId, actorRol: "egresado", tipo: "registro_enviado", descripcion: `Envió el registro de ${nombre.replace(/\)$/, g.avance !== null ? `, ${g.avance} %)` : ")")}.`, referencia: ref, creadoEn: g.enviadoEn });
    }
    const r = revision(g.estado);
    if (r && g.revisadoEn) {
      agregar({ propuestaId: g.propuestaId, actorId: g.revisadoPor, actorRol: "asesor", tipo: `registro_${r}`, descripcion: `${r === "aprobado" ? "Aprobó el" : "Hizo observaciones al"} registro de ${nombre}.`, detalle: g.comentarioAsesor, referencia: ref, creadoEn: g.revisadoEn });
    }
  }

  // Informes del período
  const infs = await db.select().from(informesPlan).where(inArray(informesPlan.propuestaId, ids));
  for (const i of infs) {
    const general = i.egresadoId === null;
    agregar({
      propuestaId: i.propuestaId,
      actorId: i.egresadoId ?? prop.get(i.propuestaId)!.egresadoId,
      actorRol: "egresado",
      tipo: "informe_enviado",
      descripcion: general ? `Envió el informe del período ${i.periodo} al asesor.` : `Entregó su informe individual del período ${i.periodo}.`,
      referencia: general ? `informe:${i.periodo}` : `informe:${i.periodo}:${i.egresadoId}`,
      creadoEn: i.enviadoEn,
    });
    const r = revision(i.estado);
    if (general && r && i.revisadoEn) {
      agregar({ propuestaId: i.propuestaId, actorId: i.revisadoPor, actorRol: "asesor", tipo: `informe_${r}`, descripcion: `${r === "aprobado" ? "Aprobó el" : "Hizo observaciones al"} informe del período ${i.periodo}.`, detalle: i.comentarioAsesor, referencia: `informe:${i.periodo}`, creadoEn: i.revisadoEn });
    }
  }

  // Productos por objetivo
  const ents = await db.select().from(entregasObjetivo).where(inArray(entregasObjetivo.propuestaId, ids));
  for (const e of ents) {
    if (e.estado === "borrador") continue;
    const n = nodos.get(e.propuestaId)?.get(e.nodoId);
    const nombre = `del objetivo ${n?.codigo ?? ""} "${n?.titulo ?? ""}"`;
    const ref = `objetivo:${e.nodoId}`;
    if (e.enviadoEn) {
      agregar({ propuestaId: e.propuestaId, actorId: e.egresadoId, actorRol: "egresado", tipo: "objetivo_enviado", descripcion: `Entregó los productos y la conclusión ${nombre}.`, referencia: ref, creadoEn: e.enviadoEn });
    }
    const r = revision(e.estado);
    if (r && e.revisadoEn) {
      agregar({ propuestaId: e.propuestaId, actorId: e.revisadoPor, actorRol: "asesor", tipo: `objetivo_${r}`, descripcion: `${r === "aprobado" ? "Aprobó los productos" : "Hizo observaciones a los productos"} ${nombre}.`, detalle: e.comentarioAsesor, referencia: ref, creadoEn: e.revisadoEn });
    }
  }

  // Informe final
  const finales = await db.select().from(informesFinalesFicha).where(inArray(informesFinalesFicha.propuestaId, ids));
  for (const f of finales) {
    const p = prop.get(f.propuestaId)!;
    const ficha = await fichaDePropuesta(f.propuestaId);
    const etapa = ficha?.definicion.etapas.find(esEtapaInformeFinal);
    const titulo = (id: string) => etapa?.espacios.find((x) => x.id === id)?.titulo ?? "Capítulo";
    for (const [id, c] of Object.entries((f.capitulos ?? {}) as Record<string, EstadoDeCapitulo>)) {
      if (!c) continue;
      if (c.enviadoEn) {
        agregar({ propuestaId: f.propuestaId, actorId: p.egresadoId, actorRol: "egresado", tipo: "capitulo_enviado", descripcion: `Envió el capítulo "${titulo(id)}" del informe final.`, referencia: `capitulo:${id}`, creadoEn: new Date(c.enviadoEn) });
      }
      const r = revision(c.estado);
      if (r && c.revisadoEn) {
        agregar({ propuestaId: f.propuestaId, actorId: f.revisadoPor ?? p.asesorId, actorRol: "asesor", tipo: `capitulo_${r}`, descripcion: `${verbo(c.estado)} el capítulo "${titulo(id)}" del informe final.`.replace("a el ", "al "), detalle: c.comentario, referencia: `capitulo:${id}`, creadoEn: new Date(c.revisadoEn) });
      }
    }
    if (f.entregadoEn) {
      agregar({ propuestaId: f.propuestaId, actorId: p.egresadoId, actorRol: "egresado", tipo: "informe_final_entregado", descripcion: "Entregó la versión final del informe, ratificada por el equipo.", referencia: "informe_final", creadoEn: f.entregadoEn });
    }
    if (f.estado === "aprobado" && f.aprobadoEn) {
      agregar({ propuestaId: f.propuestaId, actorId: f.revisadoPor ?? p.asesorId, actorRol: "asesor", tipo: "informe_final_aprobado", descripcion: "Aprobó el informe final.", detalle: f.comentarioFinal, referencia: "informe_final", creadoEn: f.aprobadoEn });
    }
  }

  for (let i = 0; i < nuevos.length; i += 200) await db.insert(bitacoraEventos).values(nuevos.slice(i, i + 200));
  const porProceso = new Map<number, number>();
  for (const e of nuevos) porProceso.set(e.propuestaId, (porProceso.get(e.propuestaId) ?? 0) + 1);
  console.log(`Eventos agregados: ${nuevos.length}${nuevos.length ? ` (${[...porProceso].map(([id, n]) => `propuesta ${id}: ${n}`).join(", ")})` : ""}.`);
}

run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

