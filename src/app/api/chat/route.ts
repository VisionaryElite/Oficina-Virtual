import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOfficeState, heartbeat } from "@/lib/presence";
import { answerQuestion, beginQuestionWalk } from "@/lib/visionario";

export const dynamic = "force-dynamic";

function present(question: {
  id: string;
  text: string;
  answer: string;
  card?: string;
  adminReply: string;
  status: string;
  topic: string;
  source: string;
  roomId: string | null;
  createdAt: Date;
  answeredAt: Date | null;
}) {
  let card = null;
  if (question.card) {
    try {
      card = JSON.parse(question.card) as {
        resumen: string;
        pasos: string[];
        enlaces: { etiqueta: string; url: string }[];
        sala: string;
        responsable: string;
      };
    } catch {
      card = null;
    }
  }
  return {
    id: question.id,
    text: question.text,
    answer: question.answer,
    card,
    adminReply: question.adminReply,
    status: question.status,
    topic: question.topic,
    source: question.source,
    roomId: question.roomId,
    createdAt: question.createdAt.toISOString(),
    answeredAt: question.answeredAt?.toISOString() ?? null,
  };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  const questions = await prisma.question.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  return Response.json({ questions: questions.map(present) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { text?: string; skipMove?: boolean } | null;
  const text = String(body?.text ?? "").trim();
  if (text.length < 2) return Response.json({ error: "Escribe una pregunta." }, { status: 400 });
  if (text.length > 2000) return Response.json({ error: "La pregunta es demasiado larga." }, { status: 400 });

  await heartbeat(user.id);
  const { question } = await answerQuestion(user.id, text, { skipMove: Boolean(body?.skipMove) });
  const state = await getOfficeState(user.id);
  return Response.json({ question: present(question), state });
}
