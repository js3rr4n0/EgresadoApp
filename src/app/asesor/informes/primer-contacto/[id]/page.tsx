import { redirect } from "next/navigation";

// VP4 (specs/VER_PROGRESO_ASESOR.md): el informe de primer contacto se llena en la pestaña «Informe de primer contacto»
// de «Ver progreso», en las tres modalidades. Esta dirección se conserva para enlaces viejos y redirige allá.
export default async function InformePrimerContactoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/asesor/propuestas/${encodeURIComponent(id)}?pestana=primer_contacto`);
}
