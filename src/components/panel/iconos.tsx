// Íconos de las secciones de los paneles del Decano y de Asistencia Académica (mismo trazo que los de AdminSidebar).
const icono = (d: string) => (
  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={d} />
  </svg>
);

export const ICONOS_PANEL = {
  /** Presentación ante un público (pantalla con gráfico). */
  presentacion: icono("M3 4h18M4 4v10a2 2 0 002 2h12a2 2 0 002-2V4M12 16v4m-4 0h8M8 12l3-3 2 2 3-3"),
  /** Informe (documento con líneas). */
  informe: icono("M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"),
  /** Baja (círculo con signo menos). */
  baja: icono("M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"),
  /** Institución (edificio con columnas). */
  institucion: icono("M3 21h18M5 21V10m4 11V10m6 11V10m4 11V10M2 10l10-6 10 6"),
  /** Dictamen (documento con sello de visto bueno). */
  dictamen: icono("M9 12l2 2 4-4m-7 9H6a2 2 0 01-2-2V5a2 2 0 012-2h7l5 5v4"),
  /** Expediente pendiente (bandeja de entrada). */
  pendiente: icono("M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"),
  /** Próximo a vencer (reloj). */
  reloj: icono("M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"),
  /** Entregado (archivo con visto bueno). */
  entregado: icono("M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 5l2 2 4-4"),
};
