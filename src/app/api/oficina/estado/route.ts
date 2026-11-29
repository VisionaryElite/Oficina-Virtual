import { getCurrentUser } from "@/lib/auth";
import { getOfficeState } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  const state = await getOfficeState(user.id);
  return Response.json(state);
}
