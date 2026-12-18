// CR9 (specs/CIERRE_DECANO_ASISTENCIA.md): corre en orden los scripts de CR1–CR8 que crean las tablas, columnas y
// roles del cierre con el Decano y Asistencia Académica. Cada script es idempotente: se puede volver a correr.
//
// Uso:
//   npx tsx --env-file=.env.local scripts/migrar_cierre_decano.ts                              (base de desarrollo)
//   npx tsx --env-file=.env.local scripts/migrar_cierre_decano.ts --confirmo-base-principal    (base principal)
// En la base principal no se crean usuarios de prueba: los Decanos y Asistencia Académica se crean desde «Usuarios».
import { spawnSync } from "child_process";
import { exigirBaseDesarrollo } from "./fichas/guardia";

const PASOS: { script: string; que: string }[] = [
  { script: "scripts/crear_roles_cierre.ts", que: "CR1: roles decano y asistencia_academica" },
  { script: "scripts/crear_presentaciones_revision.ts", que: "CR2–CR4: presentación de revisión, convocatorias y evidencias" },
  { script: "scripts/crear_revisiones_pasantia.ts", que: "CR5: revisión institucional de pasantía" },
  { script: "scripts/crear_entregas_expediente.ts", que: "CR6: entrega del expediente físico y constancias" },
  { script: "scripts/crear_preaprobaciones_institucionales.ts", que: "CR8: la universidad como beneficiaria y su preaprobación" },
];

function main() {
  exigirBaseDesarrollo("migrar_cierre_decano");
  const confirmo = process.argv.includes("--confirmo-base-principal") ? ["--confirmo-base-principal"] : [];
  for (const [i, p] of PASOS.entries()) {
    console.log(`\n[${i + 1}/${PASOS.length}] ${p.que} (${p.script})`);
    const r = spawnSync(["npx tsx --env-file=.env.local", p.script, ...confirmo].join(" "), { stdio: ["inherit", "inherit", "pipe"], shell: true, encoding: "utf8" });
    // 0xC0000409: en Windows, Node a veces termina con un «Assertion failed» de libuv después de que el script ya
    // terminó su trabajo (con la conexión de Neon abierta). Solo se acepta si el script no escribió un error.
    const cierreWindows = r.status === 3221226505 && !/Error/.test(r.stderr ?? "");
    const errores = (r.stderr ?? "").split("\n").filter((l) => l.trim() && !/Assertion failed|uv_|src\\win/.test(l)).join("\n");
    if (errores) console.error(errores);
    if (r.status !== 0 && !cierreWindows) {
      console.error(`\nSe detuvo en ${p.script} (código ${r.status}). Corrige y vuelve a correr: los pasos ya hechos no se repiten.`);
      process.exit(r.status ?? 1);
    }
  }
  console.log("\nListo: el cierre con el Decano y Asistencia Académica tiene sus tablas y roles.");
}

main();
