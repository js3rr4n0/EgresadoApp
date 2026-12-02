import "server-only";
// Configuración de la revisión del asesor de una propuesta (R1): la de su versión de ficha; sin ficha, la de la fase 1.

import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { configRevisionDe, configRevisionPorDefecto, type ConfigRevision } from "./configRevision";

export async function configRevisionDePropuesta(propuestaId: number): Promise<ConfigRevision> {
  const ficha = await fichaDePropuesta(propuestaId);
  if (!ficha) return configRevisionPorDefecto("pasantia");
  return configRevisionDe(ficha.definicion);
}
