// CR9 (specs/CIERRE_DECANO_ASISTENCIA.md): demostración del cierre con el Decano y Asistencia Académica.
// Solo base de desarrollo. Se corre sobre el cierre de CF6 (scripts/fichas/demo_cierre_fichas.ts), que deja la 76
// (proyecto) con todos los capítulos del informe final aprobados y ratificados por el equipo.
//
// Qué hace:
//   - 76: sube un cronograma firmado de demostración (por verificar) y entrega la versión final, como lo haría el líder.
//     Queda en la revisión final del asesor: con su aprobación arranca el flujo nuevo (presentación de revisión con el
//     Decano, evidencias, dictamen, pública, finalización académica y entrega del expediente).
//   - Para la demostración en vivo hacen falta: el asesor (asesor.demo@demo.test), el Decano de Ingeniería y
//     Arquitectura y Asistencia Académica; el líder de la 76 (pro.lider.demo) confirma asistencia y registra la pública.
//     Guía paso a paso en specs/fichas/DEMO_CIERRE_DECANO.md.
//   - 75 (investigación) y 117 (pasantía) no se tocan: ya están en «Finalización académica» con el flujo anterior y
//     aparecen en Asistencia Académica como «Pendientes de entrega» (respuesta 14).
//
// Uso:
//   npx tsx --conditions=react-server --env-file=.env.local scripts/fichas/demo_cierre_decano.ts
//   npx tsx --conditions=react-server --env-file=.env.local scripts/fichas/demo_cierre_decano.ts --restaurar
// El respaldo queda en scripts/respaldos/cierre_decano_76.json. --restaurar deja la 76 como estaba antes (capítulos
// aprobados y ratificados, sin entregar) y borra lo hecho en la demostración en 75, 76 y 117: presentación de revisión
// y convocatorias, revisión institucional, entrega del expediente y constancia, recordatorios, línea de tiempo,
// historial y avisos.
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import {
  bitacoraEventos, entregasExpediente, historialEstados, informesFinalesFicha, integrantesProyecto, notificaciones, presentacionesRevision,
  propuestas, ratificacionesInformeFinal, recordatoriosSeguimiento, revisionesPasantia, usuarios,
} from "../../src/lib/schema";
import { leerDocumentosCierre } from "../../src/lib/documentosCierre";
import { exigirBaseDesarrollo } from "./guardia";

const PRO = 76;
const PROPS = [75, 76, 117];
const RESPALDO = path.join("scripts", "respaldos", "cierre_decano_76.json");
const TABLAS = ["bitacora_eventos", "historial_estados", "notificaciones", "recordatorios_seguimiento", "entregas_expediente", "presentaciones_revision", "revisiones_pasantia"];
/** Roles que reciben avisos del cierre sin ser parte del equipo. */
const ROLES_CIERRE = ["decano", "asistencia_academica", "admin", "decanato"];
/** Eventos que el sistema registra solo al abrir la bandeja del Decano, en propuestas fuera de la demostración. */
const TIPOS_AUTOMATICOS = ["presentacion_revision_solicitada", "revision_pasantia_solicitada", "preaprobacion_solicitada"];

interface Respaldo {
  creado: string;
  maximos: Record<string, number>;
  usuarios: number[];
  informeFinal: Record<string, unknown>;
  propuestas: { id: number; estado: string; impresionAutorizadaEn: string | null; impresionAutorizadaPor: number | null; impresionDictamen: string | null }[];
}

async function maxId(tabla: string) {
  const r = await db.execute(sql.raw(`SELECT COALESCE(MAX(id), 0) AS m FROM ${tabla}`));
  return Number((r.rows as { m: number }[])[0].m);
}

/** Egresados, asesor y coordinación de las propuestas dadas. */
async function equipos(ids: number[]) {
  if (!ids.length) return [];
  const props = await db.select({ e: propuestas.egresadoId, a: propuestas.asesorId, c: propuestas.coordinadorId }).from(propuestas).where(inArray(propuestas.id, ids));
  const ints = await db.select({ e: integrantesProyecto.egresadoId }).from(integrantesProyecto).where(inArray(integrantesProyecto.propuestaId, ids));
  return [...new Set([...props.flatMap((p) => [p.e, p.a, p.c]), ...ints.map((i) => i.e)].filter((x): x is number => typeof x === "number"))];
}

async function usuariosDelDemo() {
  const cierre = await db.select({ id: usuarios.id }).from(usuarios).where(inArray(usuarios.rol, ROLES_CIERRE));
  return [...new Set([...(await equipos(PROPS)), ...cierre.map((u) => u.id)])];
}

/** Hoja del cronograma firmado (imagen PNG generada; solo para la demostración). */
async function hojaCronograma(titulo: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const filas = Array.from({ length: 8 }, (_, i) => `<rect x="60" y="${230 + i * 52}" width="1120" height="52" fill="none" stroke="#999"/>` +
    Array.from({ length: 20 }, (_, j) => (j >= i * 2 && j <= i * 2 + 4 ? `<rect x="${420 + j * 38}" y="${240 + i * 52}" width="36" height="32" fill="#6b7280"/>` : "")).join(""));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="900">
    <rect width="100%" height="100%" fill="#fff"/>
    <text x="620" y="70" font-family="Arial" font-size="30" font-weight="bold" text-anchor="middle">Cronograma de actividades realizado</text>
    <text x="620" y="115" font-family="Arial" font-size="22" text-anchor="middle">${esc(titulo)}</text>
    <text x="620" y="160" font-family="Arial" font-size="18" fill="#b91c1c" text-anchor="middle">Documento de demostración (CR9)</text>
    ${filas.join("")}
    <line x1="140" y1="780" x2="480" y2="780" stroke="#111"/><text x="310" y="810" font-family="Arial" font-size="18" text-anchor="middle">Firma del docente asesor</text>
    <line x1="760" y1="780" x2="1100" y2="780" stroke="#111"/><text x="930" y="810" font-family="Arial" font-size="18" text-anchor="middle">Firma del equipo</text>
    <path d="M180 770 q40 -40 80 0 t80 0 t60 -10" stroke="#1e3a8a" stroke-width="3" fill="none"/>
    <path d="M800 770 q30 -30 60 0 t70 -5 t80 5" stroke="#1e3a8a" stroke-width="3" fill="none"/>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

async function preparar() {
  if (fs.existsSync(RESPALDO)) throw new Error(`Ya existe ${RESPALDO}: corre primero --restaurar.`);
  const [p] = await db.select().from(propuestas).where(eq(propuestas.id, PRO));
  const [inf] = await db.select().from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, PRO));
  if (!p || p.estado !== "en_ejecucion" || !inf || inf.estado !== "redactando")
    throw new Error("La 76 debe estar en ejecución con el informe final en redacción: corre antes demo_cierre_fichas.ts.");
  const ratificaciones = await db.select().from(ratificacionesInformeFinal).where(eq(ratificacionesInformeFinal.propuestaId, PRO));
  const huella = ratificaciones[0]?.huellaFirmada;
  if (!huella || ratificaciones.some((r) => r.huellaFirmada !== huella)) throw new Error("El equipo de la 76 no ratificó la misma versión final.");

  const maximos: Record<string, number> = {};
  for (const t of TABLAS) maximos[t] = await maxId(t);
  const props = await db
    .select({ id: propuestas.id, estado: propuestas.estado, impresionAutorizadaEn: propuestas.impresionAutorizadaEn, impresionAutorizadaPor: propuestas.impresionAutorizadaPor, impresionDictamen: propuestas.impresionDictamen })
    .from(propuestas)
    .where(inArray(propuestas.id, PROPS));
  const r: Respaldo = {
    creado: new Date().toISOString(),
    maximos,
    usuarios: await usuariosDelDemo(),
    informeFinal: inf as unknown as Record<string, unknown>,
    propuestas: props.map((x) => ({ ...x, estado: x.estado ?? "", impresionAutorizadaEn: x.impresionAutorizadaEn?.toISOString() ?? null })),
  };
  fs.mkdirSync(path.dirname(RESPALDO), { recursive: true });
  fs.writeFileSync(RESPALDO, JSON.stringify(r, null, 1));

  // Lo que haría el líder: subir el cronograma firmado y entregar la versión ratificada.
  const ahora = new Date();
  const docs = leerDocumentosCierre(inf.documentosCierre);
  docs.cronograma = {
    paginas: [{ url: await hojaCronograma(p.titulo ?? `Propuesta #${PRO}`), nombre: "cronograma-firmado.png" }],
    subidoEn: ahora.toISOString(),
    subidoPor: p.egresadoId,
    verificadoEn: null,
    verificadoPor: null,
  };
  await db.update(informesFinalesFicha)
    .set({ documentosCierre: docs, estado: "entregado", huellaFinal: huella, entregadoEn: ahora, actualizadoEn: ahora })
    .where(eq(informesFinalesFicha.propuestaId, PRO));
  await db.insert(bitacoraEventos).values({
    propuestaId: PRO,
    actorId: p.egresadoId,
    actorRol: "egresado",
    tipo: "informe_final_entregado",
    descripcion: "Entregó la versión final del informe final, ratificada por el equipo.",
    referencia: "informe_final",
  });
  if (p.asesorId) {
    await db.insert(notificaciones).values({
      usuarioId: p.asesorId,
      tipo: "informe_final",
      mensaje: `El equipo de la propuesta #${PRO} entregó la versión final del informe final.`,
    });
  }
  console.log("Listo: la 76 entregó el informe final (con el cronograma firmado por verificar). Sigue el asesor: verificar el cronograma y aprobar.");
}

async function restaurar() {
  if (!fs.existsSync(RESPALDO)) throw new Error(`No existe ${RESPALDO}.`);
  const r = JSON.parse(fs.readFileSync(RESPALDO, "utf8")) as Respaldo;
  const m = r.maximos;
  // Las convocatorias, sus respuestas y evidencias se borran en cascada con la presentación. Se borran todas las
  // creadas después del respaldo: al abrir su bandeja, el Decano también abre las solicitudes de otras propuestas de
  // su facultad que ya estaban listas (se vuelven a abrir solas la próxima vez).
  const abiertas = [
    ...(await db.select({ p: presentacionesRevision.propuestaId }).from(presentacionesRevision).where(gt(presentacionesRevision.id, m.presentaciones_revision))),
    ...(await db.select({ p: revisionesPasantia.propuestaId }).from(revisionesPasantia).where(gt(revisionesPasantia.id, m.revisiones_pasantia))),
  ].map((x) => x.p);
  const otros = await equipos(abiertas.filter((p) => !PROPS.includes(p)));
  await db.delete(presentacionesRevision).where(gt(presentacionesRevision.id, m.presentaciones_revision));
  await db.delete(revisionesPasantia).where(gt(revisionesPasantia.id, m.revisiones_pasantia));
  await db.delete(bitacoraEventos).where(and(gt(bitacoraEventos.id, m.bitacora_eventos), inArray(bitacoraEventos.tipo, TIPOS_AUTOMATICOS)));
  await db.delete(entregasExpediente).where(and(inArray(entregasExpediente.propuestaId, PROPS), gt(entregasExpediente.id, m.entregas_expediente)));
  await db.delete(recordatoriosSeguimiento).where(and(inArray(recordatoriosSeguimiento.propuestaId, PROPS), gt(recordatoriosSeguimiento.id, m.recordatorios_seguimiento)));
  await db.delete(bitacoraEventos).where(and(inArray(bitacoraEventos.propuestaId, PROPS), gt(bitacoraEventos.id, m.bitacora_eventos)));
  await db.delete(historialEstados).where(and(inArray(historialEstados.propuestaId, PROPS), gt(historialEstados.id, m.historial_estados)));
  // Avisos del equipo, el asesor, la coordinación y los roles del cierre (incluye los de quien entre después al demo).
  const cierre = await db.select({ id: usuarios.id }).from(usuarios).where(inArray(usuarios.rol, ROLES_CIERRE));
  const ids = [...new Set([...r.usuarios, ...cierre.map((u) => u.id), ...otros])];
  await db.delete(notificaciones).where(and(gt(notificaciones.id, m.notificaciones), inArray(notificaciones.usuarioId, ids)));

  const fecha = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v) : v);
  const inf = Object.fromEntries(Object.entries(r.informeFinal).map(([k, v]) => [k, fecha(v)]));
  await db.update(informesFinalesFicha).set(inf as typeof informesFinalesFicha.$inferInsert).where(eq(informesFinalesFicha.id, r.informeFinal.id as number));
  for (const p of r.propuestas) {
    await db.update(propuestas).set({
      estado: p.estado,
      impresionAutorizadaEn: p.impresionAutorizadaEn ? new Date(p.impresionAutorizadaEn) : null,
      impresionAutorizadaPor: p.impresionAutorizadaPor,
      impresionDictamen: p.impresionDictamen,
    }).where(eq(propuestas.id, p.id));
  }
  fs.renameSync(RESPALDO, RESPALDO.replace(".json", `.restaurado-${Date.now()}.json`));
  console.log("Restaurado: la 76 vuelve al informe final sin entregar; 75 y 117 sin entrega del expediente.");
}

async function main() {
  exigirBaseDesarrollo("demo_cierre_decano");
  if (process.argv.includes("--restaurar")) await restaurar();
  else await preparar();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
