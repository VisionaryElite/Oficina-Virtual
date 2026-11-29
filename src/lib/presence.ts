import { CELEBRATE_MS, ONLINE_MS, SESSION_GAP_MS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { GEOMETRY, isRoomId, travelMs, type RoomId } from "@/lib/office-layout";

type BannerDraft = { title: string; message: string; kind: string };

function caminoCopy(name: string, roomName: string): BannerDraft {
  return { title: "En camino", message: `${name} se dirige a ${roomName}.`, kind: "camino" };
}

function llegadaCopy(name: string, roomName: string, reason: string, detail: string): BannerDraft {
  const extra = detail.trim();
  if (reason === "venta") {
    return {
      title: "¡Venta registrada!",
      message: extra
        ? `${name} celebró una venta en ${roomName}. ${extra}`
        : `${name} celebró una venta en ${roomName}.`,
      kind: "venta",
    };
  }
  if (reason === "consulta" && /escalad/.test(extra.toLowerCase())) {
    return {
      title: "Consulta escalada",
      message: `${name} llegó a ${roomName}. ${extra}`,
      kind: "alerta",
    };
  }
  return {
    title: "Llegó",
    message: extra ? `${name} llegó a ${roomName}. ${extra}` : `${name} llegó a ${roomName}.`,
    kind: "llegada",
  };
}

async function roomLabel(roomId: string) {
  const department = await prisma.department.findUnique({ where: { id: roomId } });
  if (department) return department.name;
  if (isRoomId(roomId)) return GEOMETRY[roomId].name;
  return roomId;
}

async function pushBanner(draft: BannerDraft, userId: string, roomId: string) {
  await prisma.bannerEvent.create({
    data: { ...draft, userId, roomId },
  });
  const stale = await prisma.bannerEvent.findMany({
    orderBy: { createdAt: "desc" },
    skip: 40,
    select: { id: true },
  });
  if (stale.length) {
    await prisma.bannerEvent.deleteMany({ where: { id: { in: stale.map((row) => row.id) } } });
  }
}

async function finishArrival(userId: string, silent: boolean) {
  const snapshot = await prisma.$transaction(async (tx) => {
    const current = await tx.presence.findUnique({
      where: { userId },
      include: { user: true },
    });
    if (!current || current.arrivalAnnounced) return null;
    const now = new Date();
    await tx.presence.update({
      where: { userId },
      data: {
        roomId: current.targetRoomId,
        arrivalAnnounced: true,
        moveStartedAt: null,
      },
    });
    await tx.roomVisit.updateMany({
      where: { userId, leftAt: null },
      data: { leftAt: now },
    });
    await tx.roomVisit.create({
      data: { userId, roomId: current.targetRoomId, enteredAt: now },
    });
    await tx.activity.create({
      data: {
        userId,
        type: "llegada",
        roomId: current.targetRoomId,
        detail: current.moveDetail,
      },
    });
    return current;
  });

  if (!snapshot || silent) return;
  const label = await roomLabel(snapshot.targetRoomId);
  const copy = llegadaCopy(snapshot.user.name, label, snapshot.moveReason, snapshot.moveDetail);
  await pushBanner(copy, userId, snapshot.targetRoomId);
}

export async function announceDueArrivals() {
  const pending = await prisma.presence.findMany({ where: { arrivalAnnounced: false } });
  const now = Date.now();
  for (const presence of pending) {
    if (!presence.moveStartedAt) continue;
    if (now - presence.moveStartedAt.getTime() < presence.moveDurationMs) continue;
    await finishArrival(presence.userId, false);
  }
}

export async function heartbeat(userId: string) {
  await announceDueArrivals();
  const now = new Date();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.active) return null;

  const existing = await prisma.presence.findUnique({ where: { userId } });
  if (!existing) {
    await prisma.presence.create({
      data: {
        userId,
        roomId: "sala",
        targetRoomId: "sala",
        lastSeen: now,
        onlineSince: now,
        arrivalAnnounced: true,
        moveReason: "entrada",
      },
    });
    await prisma.roomVisit.create({
      data: { userId, roomId: "sala", enteredAt: now },
    });
    await prisma.activity.create({
      data: { userId, type: "entrada", roomId: "sala", detail: "Entró a la oficina." },
    });
    await pushBanner(
      {
        title: "Llegó",
        message: `${user.name} entró a la Sala de vendedores.`,
        kind: "llegada",
      },
      userId,
      "sala",
    );
  } else {
    await prisma.presence.update({ where: { userId }, data: { lastSeen: now } });
  }

  const open = await prisma.onlineSession.findFirst({
    where: { userId, endedAt: null },
    orderBy: { startedAt: "desc" },
  });
  if (!open) {
    await prisma.onlineSession.create({
      data: { userId, startedAt: now, lastBeat: now },
    });
  } else if (now.getTime() - open.lastBeat.getTime() > SESSION_GAP_MS) {
    await prisma.onlineSession.update({
      where: { id: open.id },
      data: { endedAt: open.lastBeat },
    });
    await prisma.onlineSession.create({
      data: { userId, startedAt: now, lastBeat: now },
    });
  } else {
    await prisma.onlineSession.update({
      where: { id: open.id },
      data: { lastBeat: now },
    });
  }

  return true;
}

export async function leaveOffice(userId: string) {
  const now = new Date();
  await prisma.presence.deleteMany({ where: { userId } });
  await prisma.onlineSession.updateMany({
    where: { userId, endedAt: null },
    data: { endedAt: now, lastBeat: now },
  });
  await prisma.roomVisit.updateMany({
    where: { userId, leftAt: null },
    data: { leftAt: now },
  });
}

export async function startMove(userId: string, roomId: RoomId, reason: string, detail: string) {
  await announceDueArrivals();
  let presence = await prisma.presence.findUnique({
    where: { userId },
    include: { user: true },
  });
  if (!presence) {
    await heartbeat(userId);
    presence = await prisma.presence.findUnique({
      where: { userId },
      include: { user: true },
    });
  }
  if (!presence) return;

  if (!presence.arrivalAnnounced && presence.targetRoomId === roomId) return;

  if (!presence.arrivalAnnounced && presence.roomId !== presence.targetRoomId) {
    await finishArrival(userId, true);
    presence = await prisma.presence.findUnique({
      where: { userId },
      include: { user: true },
    });
  }
  if (!presence) return;

  const now = new Date();
  const label = await roomLabel(roomId);
  await prisma.activity.create({
    data: {
      userId,
      type: reason,
      roomId,
      detail,
    },
  });

  if (presence.roomId === roomId) {
    await prisma.presence.update({
      where: { userId },
      data: {
        targetRoomId: roomId,
        moveReason: reason,
        moveDetail: detail.slice(0, 240),
        arrivalAnnounced: true,
        moveStartedAt: null,
        moveDurationMs: 0,
        lastSeen: now,
      },
    });
    if (reason !== "caminar") {
      const copy = llegadaCopy(presence.user.name, label, reason, detail);
      await pushBanner(copy, userId, roomId);
    }
    return;
  }

  const duration = travelMs(presence.roomId as RoomId, roomId);
  await prisma.presence.update({
    where: { userId },
    data: {
      targetRoomId: roomId,
      moveStartedAt: now,
      moveDurationMs: duration,
      moveReason: reason,
      moveDetail: detail.slice(0, 240),
      arrivalAnnounced: false,
      lastSeen: now,
    },
  });
  const copy = caminoCopy(presence.user.name, label);
  await pushBanner(copy, userId, roomId);
}

export async function confirmArrival(userId: string) {
  const presence = await prisma.presence.findUnique({ where: { userId } });
  if (!presence || presence.arrivalAnnounced || !presence.moveStartedAt) return;
  const elapsed = Date.now() - presence.moveStartedAt.getTime();
  if (elapsed + 400 < presence.moveDurationMs) return;
  await finishArrival(userId, false);
}

export async function getOfficeState(selfId: string) {
  await announceDueArrivals();
  const now = new Date();
  const since = new Date(now.getTime() - ONLINE_MS);
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const [departments, presences, banner, sales, roster, ventasHoy, pendientes] = await Promise.all([
    prisma.department.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.presence.findMany({
      where: { lastSeen: { gte: since } },
      include: { user: true },
      orderBy: { onlineSince: "asc" },
    }),
    prisma.bannerEvent.findFirst({ orderBy: { createdAt: "desc" } }),
    prisma.sale.findMany({
      where: { createdAt: { gte: new Date(now.getTime() - CELEBRATE_MS) } },
      select: { userId: true },
    }),
    prisma.user.findMany({
      where: { active: true },
      select: { id: true, name: true, role: true, departmentId: true },
      orderBy: { id: "asc" },
    }),
    prisma.sale.count({ where: { createdAt: { gte: dayStart } } }),
    prisma.question.count({ where: { status: "escalated" } }),
  ]);
  const celebrating = new Set(sales.map((sale) => sale.userId));
  const online = presences.filter((presence) => presence.user.active);

  return {
    serverNow: now.toISOString(),
    rooms: departments.map((department) => ({
      id: department.id,
      name: department.name,
      subtitle: department.subtitle,
      staffName: department.staffName,
    })),
    roster,
    hud: {
      enLinea: online.length,
      trabajando: online.filter((presence) => presence.targetRoomId !== "sala" || presence.roomId !== presence.targetRoomId).length,
      enSala: online.filter((presence) => presence.roomId === "sala" && presence.targetRoomId === "sala").length,
      ventasHoy,
      pendientes,
    },
    agents: presences
      .filter((presence) => presence.user.active)
      .map((presence) => ({
        id: presence.userId,
        name: presence.user.name,
        roomId: presence.roomId,
        targetRoomId: presence.targetRoomId,
        moveStartedAt: presence.moveStartedAt?.toISOString() ?? null,
        moveDurationMs: presence.moveDurationMs,
        isSelf: presence.userId === selfId,
        celebrating: celebrating.has(presence.userId),
      })),
    banner: banner
      ? {
          id: banner.id,
          title: banner.title,
          message: banner.message,
          kind: banner.kind,
          createdAt: banner.createdAt.toISOString(),
        }
      : null,
  };
}
