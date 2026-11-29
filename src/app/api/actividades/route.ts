import { actionById } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { isRoomId } from "@/lib/office-layout";
import { getOfficeState, heartbeat, startMove } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { tipo?: string } | null;
  const action = actionById(String(body?.tipo ?? ""));
  if (!action || !isRoomId(action.roomId)) {
    return Response.json({ error: "Esa actividad no existe." }, { status: 400 });
  }
  await heartbeat(user.id);
  await startMove(user.id, action.roomId, action.id, action.detail);
  return Response.json(await getOfficeState(user.id));
}
