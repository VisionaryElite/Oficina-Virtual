import { cookies } from "next/headers";
import { readSession } from "@/lib/auth";
import { leaveOffice } from "@/lib/presence";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const dynamic = "force-dynamic";

async function endSession() {
  const session = await readSession();
  if (session) {
    await leaveOffice(session.sub).catch(() => undefined);
  }
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
}

export async function POST() {
  await endSession();
  return Response.json({ ok: true });
}

export async function GET(request: Request) {
  await endSession();
  return Response.redirect(new URL("/login", request.url));
}
