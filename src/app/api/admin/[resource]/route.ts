import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { buildDashboard } from "@/lib/dashboard";
import { prisma } from "@/lib/db";
import { isKnowledgeCategory, parseKnowledgeImport } from "@/lib/kb-categories";
import { isRoomId } from "@/lib/office-layout";

export const dynamic = "force-dynamic";

const RESOURCES = new Set(["resumen", "agentes", "departamentos", "conocimiento", "reglas", "preguntas"]);

async function admin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request, context: { params: Promise<{ resource: string }> }) {
  const user = await admin();
  if (!user) return bad("Solo dirección puede entrar aquí.", 403);
  const { resource } = await context.params;
  if (!RESOURCES.has(resource)) return bad("No existe esa sección.", 404);
  const url = new URL(request.url);

  if (resource === "resumen") {
    return Response.json(await buildDashboard(url.searchParams.get("desde"), url.searchParams.get("hasta")));
  }
  if (resource === "agentes") {
    const agents = await prisma.user.findMany({
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        departmentId: true,
        createdAt: true,
      },
    });
    return Response.json({
      agents: agents.map((agent) => ({ ...agent, createdAt: agent.createdAt.toISOString() })),
    });
  }
  if (resource === "departamentos") {
    const departments = await prisma.department.findMany({ orderBy: { sortOrder: "asc" } });
    return Response.json({ departments });
  }
  if (resource === "conocimiento") {
    const entries = await prisma.knowledgeEntry.findMany({ orderBy: { updatedAt: "desc" } });
    return Response.json({
      entries: entries.map((entry) => ({
        ...entry,
        createdAt: entry.createdAt.toISOString(),
        updatedAt: entry.updatedAt.toISOString(),
      })),
    });
  }
  if (resource === "reglas") {
    const rules = await prisma.assistantRule.findMany({ orderBy: { createdAt: "asc" } });
    return Response.json({
      rules: rules.map((rule) => ({ ...rule, createdAt: rule.createdAt.toISOString() })),
    });
  }
  const estado = url.searchParams.get("estado") || "escalated";
  const questions = await prisma.question.findMany({
    where: estado === "all" ? {} : { status: estado },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { name: true, email: true } } },
  });
  return Response.json({
    questions: questions.map((question) => ({
      id: question.id,
      text: question.text,
      answer: question.answer,
      adminReply: question.adminReply,
      status: question.status,
      topic: question.topic,
      roomId: question.roomId,
      source: question.source,
      createdAt: question.createdAt.toISOString(),
      answeredAt: question.answeredAt?.toISOString() ?? null,
      userName: question.user.name,
      userEmail: question.user.email,
    })),
  });
}

export async function POST(request: Request, context: { params: Promise<{ resource: string }> }) {
  const user = await admin();
  if (!user) return bad("Solo dirección puede entrar aquí.", 403);
  const { resource } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad("Faltan los datos.");

  try {
    if (resource === "agentes") return await createAgent(body);
    if (resource === "conocimiento") {
      if (typeof body.importText === "string") return importEntries(body.importText);
      return await createEntry(body);
    }
    if (resource === "reglas") return await createRule(body);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return bad("Ese correo ya tiene una cuenta.");
    }
    throw error;
  }
  return bad("No se puede crear eso aquí.", 404);
}

function cleanName(value: unknown, label: string, min = 2, max = 80) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (name.length < min || name.length > max) return { error: `${label} debe tener entre ${min} y ${max} caracteres.` };
  return { value: name };
}

async function createAgent(body: Record<string, unknown>) {
  const name = cleanName(body.name, "El nombre");
  if ("error" in name && name.error) return bad(name.error);
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return bad("Escribe un correo válido.");
  }
  const password = String(body.password ?? "");
  if (password.length < 8 || password.length > 80) {
    return bad("La contraseña temporal necesita al menos 8 caracteres.");
  }
  const role = body.role === "admin" ? "admin" : "agente";
  const departmentId = String(body.departmentId ?? "");
  if (departmentId && !isRoomId(departmentId)) return bad("Ese departamento no existe.");
  const agent = await prisma.user.create({
    data: {
      name: name.value!,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role,
      departmentId: departmentId || null,
    },
    select: { id: true, name: true, email: true, role: true, active: true, departmentId: true },
  });
  return Response.json({ agent });
}

async function createEntry(body: Record<string, unknown>) {
  const title = cleanName(body.title, "El título", 3, 120);
  if ("error" in title && title.error) return bad(title.error);
  const content = String(body.content ?? "").trim();
  if (content.length < 10 || content.length > 4000) return bad("El texto de la guía es demasiado corto.");
  const category = String(body.category ?? "general");
  if (!isKnowledgeCategory(category) && category !== "general" && !isRoomId(category)) {
    return bad("Elige una categoría de Visionario.");
  }
  const keywords = String(body.keywords ?? "").trim().slice(0, 300);
  const links = String(body.links ?? "").trim().slice(0, 1000);
  const entry = await prisma.knowledgeEntry.create({
    data: { title: title.value!, content, category, keywords, links },
  });
  return Response.json({ entry });
}

async function importEntries(importText: string) {
  const parsed = parseKnowledgeImport(importText);
  if (!parsed.entries.length) {
    return bad(parsed.errors[0] || "No encontré guías para importar.");
  }
  await prisma.knowledgeEntry.createMany({ data: parsed.entries });
  return Response.json({ created: parsed.entries.length, errors: parsed.errors });
}

async function createRule(body: Record<string, unknown>) {
  const kind = body.kind === "prohibido" ? "prohibido" : body.kind === "permitido" ? "permitido" : "";
  if (!kind) return bad("Elige si la regla es permitida o prohibida.");
  const text = String(body.text ?? "").trim();
  if (text.length < 5 || text.length > 400) return bad("Escribe la regla con un poco más de detalle.");
  const patterns = String(body.patterns ?? "").trim().slice(0, 300);
  const rule = await prisma.assistantRule.create({
    data: { kind, text, patterns, active: body.active !== false },
  });
  return Response.json({ rule });
}
