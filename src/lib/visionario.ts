import {
  asksCommissionPercentage,
  categoryById,
  COMMISSION_ESCALATION_MESSAGE,
} from "@/lib/kb-categories";
import { prisma } from "@/lib/db";
import { classifyRoom, isRoomId } from "@/lib/office-layout";
import { startMove } from "@/lib/presence";
import {
  answerLooksUnsafe,
  bestEntry,
  buildSystemPrompt,
  ESCALATION_MESSAGE,
  formatKnowledgeAnswer,
  keywordsFromQuestion,
  parseLlmJson,
  prohibitedHit,
  rankEntries,
  refusalMessage,
  staffAnswer,
  topicLabel,
  type RuleLike,
} from "@/lib/visionario-core";

function llmConfig() {
  const key = process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || "";
  if (!key.trim()) return null;
  const base = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.LLM_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini";
  return { key: key.trim(), base, model, provider: process.env.LLM_API_KEY ? "compatible" : "openai" };
}

async function completeWithLlm(system: string, user: string) {
  const config = llmConfig();
  if (!config) return null;
  const response = await fetch(`${config.base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      max_tokens: 500,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail.slice(0, 280));
  }
  const json = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("El modelo no devolvió texto.");
  return content;
}

export function visionarioMode() {
  const config = llmConfig();
  return config ? `modelo (${config.provider})` : "base de conocimiento";
}

export async function answerQuestion(userId: string, text: string) {
  const trimmed = text.trim();
  const [rules, entries, departments] = await Promise.all([
    prisma.assistantRule.findMany(),
    prisma.knowledgeEntry.findMany(),
    prisma.department.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const activeRules = rules.filter((rule) => rule.active) as RuleLike[];
  if (asksCommissionPercentage(trimmed)) {
    const question = await prisma.question.create({
      data: {
        userId,
        text: trimmed,
        answer: COMMISSION_ESCALATION_MESSAGE,
        status: "escalated",
        roomId: "finanzas",
        topic: "Porcentajes de comisión",
        source: "escalada",
      },
    });
    await startMove(userId, "finanzas", "consulta", "Consulta de porcentaje escalada a dirección.");
    return { question, moved: true };
  }

  const classified = classifyRoom(trimmed);
  const roomId = classified.score > 0 ? classified.roomId : null;
  const topic = topicLabel(roomId, departments);

  const blocked = prohibitedHit(trimmed, activeRules) || answerLooksUnsafe(trimmed);
  if (blocked) {
    const question = await prisma.question.create({
      data: {
        userId,
        text: trimmed,
        answer: refusalMessage(),
        status: "blocked",
        roomId,
        topic,
        source: "filtro",
      },
    });
    await prisma.activity.create({
      data: { userId, type: "pregunta", roomId, detail: "Pregunta fuera de las reglas." },
    });
    return { question, moved: false };
  }

  const directStaff = staffAnswer(trimmed, departments);
  let answer = "";
  let status: "answered" | "escalated" = "answered";
  let source = "kb";

  if (directStaff && !answerLooksUnsafe(directStaff) && !prohibitedHit(directStaff, activeRules)) {
    answer = directStaff;
    source = "equipo";
  } else {
    const usable = entries.filter((entry) => entry.category !== "porcentajes");
    const ranked = rankEntries(trimmed, usable);
    const top = bestEntry(trimmed, usable);
    if (llmConfig()) {
      try {
        const context = ranked
          .slice(0, 4)
          .map((row) => `# ${row.entry.title} (${row.entry.category})\n${row.entry.content}`)
          .join("\n\n");
        const staff = departments
          .map((department) => `${department.name}: ${department.staffName || "por asignar"}`)
          .join("\n");
        const raw = await completeWithLlm(
          buildSystemPrompt(activeRules),
          `Pregunta:\n${trimmed}\n\nBase de conocimiento:\n${context || "(sin artículos relacionados)"}\n\nResponsables:\n${staff}`,
        );
        const parsed = raw ? parseLlmJson(raw) : null;
        if (
          parsed &&
          !parsed.escalar &&
          parsed.respuesta &&
          !prohibitedHit(parsed.respuesta, activeRules) &&
          !answerLooksUnsafe(parsed.respuesta)
        ) {
          answer = parsed.respuesta;
          source = "llm";
        }
      } catch (error) {
        console.error("Visionario no pudo usar el modelo.", error);
      }
    }

    if (
      !answer &&
      top &&
      !prohibitedHit(top.entry.content, activeRules) &&
      !answerLooksUnsafe(top.entry.content)
    ) {
      answer = formatKnowledgeAnswer(top.entry);
      source = "kb";
    }

    if (!answer) {
      answer = ESCALATION_MESSAGE;
      status = "escalated";
      source = "escalada";
    }
  }

  const question = await prisma.question.create({
    data: {
      userId,
      text: trimmed,
      answer,
      status,
      roomId,
      topic,
      source,
    },
  });

  if (roomId && isRoomId(roomId)) {
    const detail = status === "escalated" ? "Consulta escalada al equipo." : "Consultó a Visionario.";
    await startMove(userId, roomId, "consulta", detail);
  } else {
    await prisma.activity.create({
      data: { userId, type: "pregunta", detail: topic },
    });
  }

  return { question, moved: Boolean(roomId && isRoomId(roomId)) };
}

export async function resolveQuestion(adminId: string, questionId: string, reply: string, saveToKb: boolean) {
  const question = await prisma.question.findUnique({
    where: { id: questionId },
    include: { user: true },
  });
  if (!question) return null;
  const text = reply.trim();
  const updated = await prisma.question.update({
    where: { id: questionId },
    data: {
      adminReply: text,
      status: "resolved",
      answeredAt: new Date(),
      answeredById: adminId,
    },
    include: { user: true, answeredBy: true },
  });
  if (saveToKb) {
    await prisma.knowledgeEntry.create({
      data: {
        title: question.text.slice(0, 90),
        category: categoryById(question.topic)?.id ?? question.roomId ?? "general",
        content: text,
        keywords: keywordsFromQuestion(question.text),
      },
    });
  }
  await prisma.bannerEvent.create({
    data: {
      title: "Respuesta lista",
      message: `Dirección respondió la consulta de ${question.user.name}.`,
      kind: "info",
      userId: question.userId,
      roomId: question.roomId,
    },
  });
  await prisma.activity.create({
    data: {
      userId: question.userId,
      type: "respuesta",
      roomId: question.roomId,
      detail: "Dirección respondió una consulta.",
    },
  });
  return updated;
}
