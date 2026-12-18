// CR5 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-19): el Decano revisa el informe final de una pasantía de su facultad y lo
// aprueba o lo rechaza con justificación. Ve también las revisiones anteriores y, al final, el dictamen del asesor.
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { encabezadoProceso, esDecanoDe } from "@/lib/presentacionRevisionServidor";
import { asegurarRevisionPasantia, vistaRevisionPasantia } from "@/lib/revisionPasantiaServidor";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { clasesBoton } from "@/components/ui/Boton";
import RevisionPasantia from "@/components/cierre/RevisionPasantia";

export default async function RevisionPasantiaDecanoPage({ params }: { params: Promise<{ propuestaId: string }> }) {
  const { propuestaId: crudo } = await params;
  const propuestaId = Number(crudo);
  const session = await getSession();
  if (!session || !Number.isInteger(propuestaId) || !(await esDecanoDe(session.userId, propuestaId))) redirect("/decano");

  await asegurarRevisionPasantia(propuestaId);
  const [enc, vista] = await Promise.all([encabezadoProceso(propuestaId), vistaRevisionPasantia(propuestaId)]);
  if (!enc || enc.modalidad !== "pasantia") redirect("/decano");

  return (
    <div className="space-y-6">
      <div>
        <Link href="/decano/pasantias" className={clasesBoton("enlace")}>← Volver a la revisión de pasantías</Link>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Revisión del informe final de pasantía</h1>
        <p className="mt-1 text-sm text-gray-700">{enc.titulo}</p>
        <p className="text-xs text-gray-600">
          {NOMBRE_MODALIDAD[enc.modalidad] ?? enc.modalidad} · Propuesta {propuestaId} · {enc.carrera ?? "—"} · Asesor: {enc.asesor ?? "sin asignar"}
        </p>
        <p className="text-xs text-gray-600">Egresado: {enc.integrantes.map((i) => `${i.nombre}${i.carnet ? ` (${i.carnet})` : ""}`).join(", ")}</p>
      </div>
      {vista.actual ? (
        <RevisionPasantia vista={vista} propuestaId={propuestaId} />
      ) : (
        <p className="rounded-xl border border-dashed border-border bg-white py-8 text-center text-sm text-gray-600">
          {vista.finalizada ? "Esta pasantía terminó antes de la revisión institucional." : "El asesor todavía no aprueba el informe final de esta pasantía."}
        </p>
      )}
    </div>
  );
}
