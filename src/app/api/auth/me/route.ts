import { getCurrentUser, publicUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  return Response.json({ user: publicUser(user) });
}
