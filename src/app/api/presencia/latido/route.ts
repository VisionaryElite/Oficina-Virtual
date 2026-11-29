import { getCurrentUser } from "@/lib/auth";
import { getOfficeState, heartbeat } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  await heartbeat(user.id);
  return Response.json(await getOfficeState(user.id));
}
