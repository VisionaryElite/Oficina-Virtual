/**
 * Equipo de ejemplo OPCIONAL. No forma parte del arranque.
 * No lo corras si ya cargaste agentes reales: agrega personas y actividad ficticia.
 * Uso: npm run db:seed:demo
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import type { RoomId } from "../src/lib/office-layout";

const prisma = new PrismaClient();

const EXTRA: { name: string; email: string; departmentId: RoomId; staffRooms: RoomId[] }[] = [
  { name: "Ana Reyes", email: "ana.reyes@visionaryelite.com", departmentId: "ventas", staffRooms: ["ventas", "sala"] },
  { name: "Carlos Mendoza", email: "carlos.mendoza@visionaryelite.com", departmentId: "contrataciones", staffRooms: ["contrataciones"] },
  { name: "Lucía Fernández", email: "lucia.fernandez@visionaryelite.com", departmentId: "universidad", staffRooms: ["universidad"] },
  { name: "Miguel Torres", email: "miguel.torres@visionaryelite.com", departmentId: "finanzas", staffRooms: ["finanzas"] },
  { name: "Sofía Navarro", email: "sofia.navarro@visionaryelite.com", departmentId: "marketing", staffRooms: ["marketing"] },
  { name: "Diego Ramírez", email: "diego.ramirez@visionaryelite.com", departmentId: "ve-tech", staffRooms: ["ve-tech"] },
  { name: "Elena Vargas", email: "elena.vargas@visionaryelite.com", departmentId: "posventa", staffRooms: ["posventa"] },
];

function at(daysAgo: number, hour: number, minute = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  date.setUTCHours(hour, minute, 0, 0);
  return date;
}

async function main() {
  const rooms = await prisma.department.count();
  if (rooms === 0) {
    throw new Error("Primero arranca la oficina (npm run setup) para crear las salas.");
  }

  const passwordHash = await bcrypt.hash("Agente1234!", 10);
  for (const person of EXTRA) {
    const user = await prisma.user.upsert({
      where: { email: person.email },
      update: { name: person.name, departmentId: person.departmentId, active: true, role: "agente" },
      create: {
        name: person.name,
        email: person.email,
        passwordHash,
        role: "agente",
        departmentId: person.departmentId,
      },
    });
    for (const roomId of person.staffRooms) {
      await prisma.department.update({
        where: { id: roomId },
        data: { staffUserId: user.id, staffName: person.name },
      });
    }

    const already = await prisma.onlineSession.count({ where: { userId: user.id } });
    if (already > 0) continue;

    for (const day of [1, 3]) {
      const start = at(day, 15, 0);
      const end = new Date(start.getTime() + 70 * 60 * 1000);
      const mid = new Date(start.getTime() + 15 * 60 * 1000);
      await prisma.onlineSession.create({
        data: { userId: user.id, startedAt: start, endedAt: end, lastBeat: end },
      });
      await prisma.roomVisit.create({
        data: { userId: user.id, roomId: "sala", enteredAt: start, leftAt: mid },
      });
      await prisma.roomVisit.create({
        data: { userId: user.id, roomId: person.departmentId, enteredAt: mid, leftAt: end },
      });
      await prisma.activity.create({
        data: { userId: user.id, type: "entrada", roomId: "sala", detail: "Entró a la oficina.", createdAt: start },
      });
    }
  }

  const ana = await prisma.user.findUnique({ where: { email: "ana.reyes@visionaryelite.com" } });
  const diego = await prisma.user.findUnique({ where: { email: "diego.ramirez@visionaryelite.com" } });
  if (ana) {
    const sales = await prisma.sale.count({ where: { userId: ana.id } });
    if (sales === 0) {
      await prisma.sale.create({
        data: {
          userId: ana.id,
          clientName: "Familia demo Rivera",
          carrier: "National Life",
          product: "Vida a término",
          note: "Ejemplo. Sin cifras.",
          createdAt: at(1, 18, 10),
        },
      });
    }
  }
  if (diego) {
    const pending = await prisma.question.count({ where: { userId: diego.id, status: "escalated" } });
    if (pending === 0) {
      await prisma.question.create({
        data: {
          userId: diego.id,
          text: "¿El recordatorio automático de citas ya está disponible para todo el equipo?",
          answer:
            "No tengo esa información en la base de conocimiento. Escalé tu pregunta al equipo: quedará en Preguntas pendientes y verás la respuesta aquí cuando dirección la escriba.",
          status: "escalated",
          roomId: "ve-tech",
          topic: "VE Tech",
          source: "escalada",
          createdAt: at(0, 13, 20),
        },
      });
    }
  }

  await prisma.department.updateMany({
    where: { id: "aseguradores", staffName: "" },
    data: { staffName: "Mesa de carriers" },
  });

  console.log("Equipo de ejemplo agregado. Contraseña de esas cuentas: Agente1234!");
  console.log("La cuenta de prueba original no se modificó.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
