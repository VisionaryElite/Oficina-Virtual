import { PrismaClient } from "@prisma/client";
import { seedInitial } from "../src/lib/initial-data";
import { DEMO_ACCOUNTS } from "../src/lib/constants";

const prisma = new PrismaClient();

seedInitial(prisma)
  .then((result) => {
    if (result.created) {
      console.log("Oficina lista para la primera prueba.");
      console.log(`Administrador: ${DEMO_ACCOUNTS.admin.email} / ${DEMO_ACCOUNTS.admin.password}`);
      console.log(`Agente de prueba: ${DEMO_ACCOUNTS.agent.email} / ${DEMO_ACCOUNTS.agent.password}`);
    } else {
      console.log("Ya había cuentas. No se borró ni se duplicó nada.");
    }
  })
  .catch(async (error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
