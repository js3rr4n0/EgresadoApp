import CsvUploader from "@/components/CsvUploader";

export const metadata = { title: "Carga Masiva | Admin" };

export default function CsvImportPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-card-dark">Carga Masiva</h1>
        <p className="text-sm text-muted">Importa facultades, carreras o usuarios desde un archivo CSV. Se revisa todo antes de guardar.</p>
      </header>

      <CsvUploader />
    </div>
  );
}
