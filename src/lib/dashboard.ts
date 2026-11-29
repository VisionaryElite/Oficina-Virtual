import { ONLINE_MS, SESSION_GAP_MS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { parseDateRange } from "@/lib/format";

export async function buildDashboard(desde?: string | null, hasta?: string | null) {
  const { start, end } = parseDateRange(desde, hasta);
  const now = new Date();
  const onlineSince = new Date(now.getTime() - ONLINE_MS);

  const [users, departments, sessions, visits, activities, questions, sales, online] = await Promise.all([
    prisma.user.findMany({ orderBy: { name: "asc" }, include: { department: true } }),
    prisma.department.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.onlineSession.findMany({
      where: {
        startedAt: { lte: end },
        OR: [{ endedAt: null }, { endedAt: { gte: start } }],
      },
    }),
    prisma.roomVisit.findMany({ where: { enteredAt: { gte: start, lte: end } } }),
    prisma.activity.findMany({ where: { createdAt: { gte: start, lte: end } } }),
    prisma.question.findMany({ where: { createdAt: { gte: start, lte: end } } }),
    prisma.sale.findMany({ where: { createdAt: { gte: start, lte: end } } }),
    prisma.presence.findMany({
      where: { lastSeen: { gte: onlineSince } },
      select: { userId: true },
    }),
  ]);

  const onlineSet = new Set(online.map((row) => row.userId));
  const deptName = new Map(departments.map((department) => [department.id, department.name]));

  function minutesFor(userId: string) {
    let ms = 0;
    for (const session of sessions) {
      if (session.userId !== userId) continue;
      const stale = now.getTime() - session.lastBeat.getTime() > SESSION_GAP_MS;
      const effectiveEnd = session.endedAt ?? (stale ? session.lastBeat : now);
      const from = Math.max(session.startedAt.getTime(), start.getTime());
      const to = Math.min(effectiveEnd.getTime(), end.getTime());
      if (to > from) ms += to - from;
    }
    return ms / 60000;
  }

  const agentes = users.map((user) => {
    const userVisits = visits.filter((visit) => visit.userId === user.id);
    const userQuestions = questions.filter((question) => question.userId === user.id);
    const userSales = sales.filter((sale) => sale.userId === user.id);
    const userActivities = activities
      .filter((activity) => activity.userId === user.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
      departmentId: user.departmentId,
      departmentName: user.department?.name ?? "Sin departamento",
      enLinea: onlineSet.has(user.id),
      minutos: Math.round(minutesFor(user.id)),
      salas: Array.from(new Set(userVisits.map((visit) => deptName.get(visit.roomId) ?? visit.roomId))),
      tiempos: roomMinutes(user.id, userVisits, deptName, start, end, now),
      preguntas: userQuestions.length,
      temas: Array.from(new Set(userQuestions.map((question) => question.topic).filter(Boolean))),
      ventas: userSales.length,
      ultimaActividad: userActivities[0]?.createdAt.toISOString() ?? null,
    };
  });

  const departamentos = departments.map((department) => {
    const visitas = visits.filter((visit) => visit.roomId === department.id).length;
    const preguntas = questions.filter((question) => question.roomId === department.id).length;
    const actividades = activities.filter((activity) => activity.roomId === department.id).length;
    return {
      id: department.id,
      name: department.name,
      subtitle: department.subtitle,
      staffName: department.staffName,
      visitas,
      preguntas,
      actividades,
      carga: visitas + preguntas + actividades,
    };
  });

  return {
    desde: start.toISOString().slice(0, 10),
    hasta: end.toISOString().slice(0, 10),
    totales: {
      agentes: users.filter((user) => user.role === "agente" && user.active).length,
      enLinea: agentes.filter((agent) => agent.enLinea).length,
      ventas: sales.length,
      preguntas: questions.length,
      escaladas: questions.filter((question) => question.status === "escalated").length,
      minutosEnLinea: Math.round(agentes.reduce((sum, agent) => sum + agent.minutos, 0)),
    },
    departamentos,
    agentes,
    linea: [...activities]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 40)
      .map((activity) => ({
        id: activity.id,
        userId: activity.userId,
        nombre: users.find((user) => user.id === activity.userId)?.name ?? "Agente",
        tipo: activity.type,
        detalle: activity.detail,
        sala: activity.roomId ? deptName.get(activity.roomId) ?? activity.roomId : "—",
        cuando: activity.createdAt.toISOString(),
      })),
  };
}

function roomMinutes(
  userId: string,
  visits: { userId: string; roomId: string; enteredAt: Date; leftAt: Date | null }[],
  deptName: Map<string, string>,
  start: Date,
  end: Date,
  now: Date,
) {
  const totals = new Map<string, number>();
  for (const visit of visits) {
    if (visit.userId !== userId) continue;
    const from = Math.max(visit.enteredAt.getTime(), start.getTime());
    const to = Math.min((visit.leftAt ?? now).getTime(), end.getTime());
    if (to <= from) continue;
    const name = deptName.get(visit.roomId) ?? visit.roomId;
    totals.set(name, (totals.get(name) ?? 0) + (to - from) / 60000);
  }
  return [...totals.entries()].map(([sala, minutos]) => ({ sala, minutos: Math.round(minutos) }));
}
