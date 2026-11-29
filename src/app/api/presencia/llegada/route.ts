import { getCurrentUser } from "@/lib/auth";
import { confirmArrival, getOfficeState } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  await confirmArrival(user.id);
  return Response.json(await getOfficeState(user.id));
}
