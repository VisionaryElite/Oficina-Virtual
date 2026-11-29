"use client";

import { useEffect, useState } from "react";
import { readJson } from "@/components/admin/AdminShell";
import { formatWhen } from "@/lib/format";

type Question = {
  id: string;
  text: string;
  answer: string;
  adminReply: string;
  status: string;
  topic: string;
  userName: string;
  userEmail: string;
  createdAt: string;
};

const FILTERS = [
  { id: "escalated", label: "Pendientes" },
  { id: "resolved", label: "Respondidas" },
  { id: "blocked", label: "Bloqueadas" },
  { id: "all", label: "Todas" },
];

export default function QuestionsPage() {
  const [estado, setEstado] = useState("escalated");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [saveKb, setSaveKb] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load(next = estado) {
    const data = await readJson<{ questions: Question[] }>(
      await fetch(`/api/admin/preguntas?estado=${next}`, { cache: "no-store" }),
    );
    setQuestions(data.questions);
  }

  useEffect(() => {
    void load(estado).catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo cargar."));
  }, [estado]);

  async function reply(question: Question) {
    setError("");
    setNotice("");
    try {
      await readJson(
        await fetch(`/api/admin/preguntas/${question.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            adminReply: replies[question.id] || "",
            saveToKb: Boolean(saveKb[question.id]),
          }),
        }),
      );
      setNotice(`Respuesta enviada a ${question.userName}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo responder.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Preguntas pendientes</h1>
      <p className="mt-1 max-w-2xl text-sm text-neutral-600">
        Si Visionario no sabe, la pregunta llega aquí. Tu respuesta le aparece al agente en el chat. Puedes guardarla para la próxima vez.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => setEstado(filter.id)}
            className={`rounded-full px-3 py-1.5 text-sm ${estado === filter.id ? "bg-black text-white" : "bg-white"}`}
          >
            {filter.label}
          </button>
        ))}
      </div>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-4 text-sm text-[#146c43]">{notice}</p> : null}
      <ul className="mt-5 space-y-4">
        {questions.length === 0 ? <li className="text-sm text-neutral-600">No hay preguntas en esta bandeja.</li> : null}
        {questions.map((question) => (
          <li key={question.id} className="rounded-3xl bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-neutral-500">
              {question.userName} · {question.topic || "General"} · {formatWhen(question.createdAt)}
            </p>
            <p className="mt-2 font-medium">{question.text}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-700">{question.answer}</p>
            {question.adminReply ? (
              <p className="mt-3 rounded-2xl bg-[#f7f1e4] px-3 py-2 text-sm">Tu respuesta: {question.adminReply}</p>
            ) : (
              <div className="mt-3">
                <label className="block text-sm">
                  Respuesta para {question.userName}
                  <textarea
                    rows={3}
                    value={replies[question.id] ?? ""}
                    onChange={(event) => setReplies({ ...replies, [question.id]: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
                  />
                </label>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={Boolean(saveKb[question.id])}
                    onChange={(event) => setSaveKb({ ...saveKb, [question.id]: event.target.checked })}
                  />
                  Guardar en la base de conocimiento
                </label>
                <button type="button" onClick={() => void reply(question)} className="mt-3 rounded-full bg-black px-4 py-2 text-sm font-medium text-white">
                  Enviar respuesta
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
