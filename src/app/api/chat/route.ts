import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOfficeState, heartbeat } from "@/lib/presence";
import { answerQuestion } from "@/lib/visionario";

export const dynamic = "force-dynamic";

function present(question: {
  id: string;
  text: string;
  answer: string;
  adminReply: string;
  status: string;
  topic: string;
  source: string;
  roomId: string | null;
  createdAt: Date;
  answeredAt: Date | null;
}) {
  return {
    id: question.id,
    text: question.text,
    answer: question.answer,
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
  const body = (await request.json().catch(() => null)) as { text?: string } | null;
  const text = String(body?.text ?? "").trim();
  if (text.length < 2) return Response.json({ error: "Escribe una pregunta." }, { status: 400 });
  if (text.length > 2000) return Response.json({ error: "La pregunta es demasiado larga." }, { status: 400 });

  await heartbeat(user.id);
  const { question } = await answerQuestion(user.id, text);
  const state = await getOfficeState(user.id);
  return Response.json({ question: present(question), state });
}
