import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, readToken, type SessionPayload } from "@/lib/session";

export async function readSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return readToken(token);
}

export async function getCurrentUser() {
  const session = await readSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.sub } });
  if (!user?.active) return null;
  return user;
}

export function publicUser(user: { id: string; name: string; email: string; role: string; departmentId: string | null }) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    departmentId: user.departmentId,
  };
}
