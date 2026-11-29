import { prisma } from "@/lib/db";
import { seedInitial } from "@/lib/initial-data";

let pending: Promise<void> | null = null;

/** Crea admin, agente de prueba, salas y la base de Visionario solo si la oficina está vacía. */
export function ensureInitialData() {
  if (!pending) {
    pending = seedInitial(prisma)
      .then(() => undefined)
      .catch((error) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}
