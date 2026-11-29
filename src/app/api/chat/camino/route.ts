import { getCurrentUser } from "@/lib/auth";
import { getOfficeState, heartbeat } from "@/lib/presence";
import { beginQuestionWalk } from "@/lib/visionario";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { text?: string } | null;
  const text = String(body?.text ?? "").trim();
  if (text.length < 2) return Response.json({ error: "Escribe una pregunta." }, { status: 400 });
  if (text.length > 2000) return Response.json({ error: "La pregunta es demasiado larga." }, { status: 400 });

  await heartbeat(user.id);
  const { roomId } = await beginQuestionWalk(user.id, text);
  return Response.json({ roomId, state: await getOfficeState(user.id) });
}
