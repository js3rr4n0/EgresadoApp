import { getFacultades, getCarreras } from "@/app/actions/facultades";
import FacultadesManager from "@/components/FacultadesManager";

export const metadata = { title: "Facultad y Carreras | Admin" };

export default async function FacultadesPage() {
  const [resFacultades, resCarreras] = await Promise.all([getFacultades(), getCarreras()]);

  const facultades = resFacultades.success && resFacultades.data ? resFacultades.data : [];
  const carreras = resCarreras.success && resCarreras.data ? resCarreras.data : [];

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-card-dark">Facultad y Carreras</h1>
        <p className="text-sm text-muted">La estructura académica: facultades, sedes y las carreras que ofrece cada una.</p>
      </header>

      <FacultadesManager initialFacultades={facultades} initialCarreras={carreras} />
    </div>
  );
}
