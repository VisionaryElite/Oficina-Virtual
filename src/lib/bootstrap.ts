import { prisma } from "@/lib/db";
import { ensureVisionarioPack, seedInitial } from "@/lib/initial-data";

let pending: Promise<void> | null = null;

/** Crea la oficina vacía si hace falta y asegura las guías de ejemplo de Visionario. */
export function ensureInitialData() {
  if (!pending) {
    pending = seedInitial(prisma)
      .then(() => ensureVisionarioPack(prisma))
      .then(() => undefined)
      .catch((error) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}
