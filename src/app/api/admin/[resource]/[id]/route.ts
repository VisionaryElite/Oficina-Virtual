import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isKnowledgeCategory } from "@/lib/kb-categories";
import { isRoomId } from "@/lib/office-layout";
import { resolveQuestion } from "@/lib/visionario";

export const dynamic = "force-dynamic";

async function admin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function PATCH(request: Request, context: { params: Promise<{ resource: string; id: string }> }) {
  const user = await admin();
  if (!user) return bad("Solo dirección puede entrar aquí.", 403);
  const { resource, id } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad("Faltan los datos.");

  try {
    if (resource === "agentes") return await updateAgent(user.id, id, body);
    if (resource === "departamentos") return await updateDepartment(id, body);
    if (resource === "conocimiento") return await updateEntry(id, body);
    if (resource === "reglas") return await updateRule(id, body);
    if (resource === "preguntas") return await replyQuestion(user.id, id, body);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return bad("Ese correo ya tiene una cuenta.");
    }
    throw error;
  }
  return bad("No se puede editar eso.", 404);
}

export async function DELETE(_request: Request, context: { params: Promise<{ resource: string; id: string }> }) {
  const user = await admin();
  if (!user) return bad("Solo dirección puede entrar aquí.", 403);
  const { resource, id } = await context.params;
  if (resource === "conocimiento") {
    await prisma.knowledgeEntry.deleteMany({ where: { id } });
    return Response.json({ ok: true });
  }
  if (resource === "reglas") {
    await prisma.assistantRule.deleteMany({ where: { id } });
    return Response.json({ ok: true });
  }
  return bad("Eso no se borra desde aquí. Puedes desactivar una cuenta.", 404);
}

async function updateAgent(selfId: string, id: string, body: Record<string, unknown>) {
  const current = await prisma.user.findUnique({ where: { id } });
  if (!current) return bad("No encontramos a esa persona.", 404);
  const name = String(body.name ?? current.name).trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) return bad("Revisa el nombre.");
  const email = String(body.email ?? current.email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Escribe un correo válido.");
  const role = body.role === "admin" || body.role === "agente" ? body.role : current.role;
  const active = typeof body.active === "boolean" ? body.active : current.active;
  const departmentId =
    body.departmentId === undefined ? current.departmentId : String(body.departmentId || "") || null;
  if (departmentId && !isRoomId(departmentId)) return bad("Ese departamento no existe.");
  if (selfId === id && (!active || role !== "admin")) {
    return bad("No puedes quitarte el acceso de administración a ti mismo.");
  }
  if (current.role === "admin" && (role !== "admin" || !active)) {
    const others = await prisma.user.count({ where: { role: "admin", active: true, id: { not: id } } });
    if (others === 0) return bad("Tiene que quedar al menos una administración activa.");
  }
  const password = String(body.password ?? "");
  if (password && (password.length < 8 || password.length > 80)) {
    return bad("La contraseña nueva necesita al menos 8 caracteres.");
  }
  const agent = await prisma.user.update({
    where: { id },
    data: {
      name,
      email,
      role,
      active,
      departmentId,
      ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
    },
    select: { id: true, name: true, email: true, role: true, active: true, departmentId: true },
  });
  return Response.json({ agent });
}

async function updateDepartment(id: string, body: Record<string, unknown>) {
  if (!isRoomId(id)) return bad("Esa sala no existe.", 404);
  const subtitle = String(body.subtitle ?? "").trim();
  const staffName = String(body.staffName ?? "").trim();
  if (subtitle.length > 140 || staffName.length > 80) return bad("El texto es demasiado largo.");
  const staffUserId = String(body.staffUserId ?? "") || null;
  if (staffUserId) {
    const staff = await prisma.user.findUnique({ where: { id: staffUserId } });
    if (!staff?.active) return bad("Esa persona no está activa.");
  }
  const department = await prisma.department.update({
    where: { id },
    data: { subtitle, staffName, staffUserId },
  });
  return Response.json({ department });
}

async function updateEntry(id: string, body: Record<string, unknown>) {
  const title = String(body.title ?? "").trim();
  const content = String(body.content ?? "").trim();
  const category = String(body.category ?? "general");
  const keywords = String(body.keywords ?? "").trim().slice(0, 300);
  const links = String(body.links ?? "").trim().slice(0, 1000);
  if (title.length < 3 || content.length < 10) return bad("Falta título o texto.");
  if (!isKnowledgeCategory(category) && category !== "general" && !isRoomId(category)) {
    return bad("Elige una categoría de Visionario.");
  }
  const entry = await prisma.knowledgeEntry.update({
    where: { id },
    data: { title, content, category, keywords, links },
  });
  return Response.json({ entry });
}

async function updateRule(id: string, body: Record<string, unknown>) {
  const kind = body.kind === "prohibido" ? "prohibido" : "permitido";
  const text = String(body.text ?? "").trim();
  const patterns = String(body.patterns ?? "").trim().slice(0, 300);
  const active = body.active !== false;
  if (text.length < 5) return bad("Escribe la regla.");
  const rule = await prisma.assistantRule.update({
    where: { id },
    data: { kind, text, patterns, active },
  });
  return Response.json({ rule });
}

async function replyQuestion(adminId: string, id: string, body: Record<string, unknown>) {
  const reply = String(body.adminReply ?? "").trim();
  if (reply.length < 2 || reply.length > 4000) return bad("Escribe la respuesta para el agente.");
  const updated = await resolveQuestion(adminId, id, reply, Boolean(body.saveToKb));
  if (!updated) return bad("No encontramos esa pregunta.", 404);
  return Response.json({
    question: {
      id: updated.id,
      adminReply: updated.adminReply,
      status: updated.status,
    },
  });
}
