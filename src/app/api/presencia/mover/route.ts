import { getCurrentUser } from "@/lib/auth";
import { isRoomId } from "@/lib/office-layout";
import { getOfficeState, heartbeat, startMove } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { roomId?: string; motivo?: string } | null;
  const roomId = String(body?.roomId ?? "");
  if (!isRoomId(roomId)) {
    return Response.json({ error: "Esa sala no está en el mapa." }, { status: 400 });
  }
  const volver = body?.motivo === "escritorio";
  await heartbeat(user.id);
  await startMove(user.id, roomId, volver ? "escritorio" : "caminar", volver ? "Volvió a su escritorio." : "");
  return Response.json(await getOfficeState(user.id));
}
