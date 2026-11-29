"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OfficeMap } from "@/components/office/OfficeMap";
import type { Messenger, OfficeState } from "@/components/office/types";
import { CARRIERS, PRODUCTS, QUICK_ACTIONS } from "@/lib/constants";
import { GEOMETRY, TOUR_ROOMS, isRoomId, travelMs, type RoomId } from "@/lib/office-layout";

type AnswerCard = {
  resumen: string;
  pasos: string[];
  enlaces: { etiqueta: string; url: string }[];
  sala: string;
  responsable: string;
};

type ChatItem = {
  id: string;
  text: string;
  answer: string;
  card: AnswerCard | null;
  adminReply: string;
  status: string;
  topic: string;
  roomId?: string | null;
  createdAt: string;
};

type LocalBanner = { title: string; message: string; kind: string };

const POLL_MS = Number(process.env.NEXT_PUBLIC_PRESENCE_POLL_MS || 2000);

export function OfficeExperience({
  name,
  role,
}: {
  name: string;
  role: string;
}) {
  const [state, setState] = useState<OfficeState | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [saleOpen, setSaleOpen] = useState(false);
  const [error, setError] = useState("");
  const [questions, setQuestions] = useState<ChatItem[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [burst, setBurst] = useState(0);
  const [tour, setTour] = useState<null | { index: number; phase: "walk" | "hold"; startedAt: number; durationMs: number }>(
    null,
  );
  const [localBanner, setLocalBanner] = useState<LocalBanner | null>(null);
  const seenBanner = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const returnToken = useRef(0);

  const roomName = useCallback(
    (id: string) => state?.rooms.find((room) => room.id === id)?.name ?? (isRoomId(id) ? GEOMETRY[id].name : id),
    [state?.rooms],
  );

  async function readState(response: Response) {
    const data = (await response.json().catch(() => null)) as (OfficeState & { error?: string }) | null;
    if (!response.ok || !data || !("agents" in data)) {
      setError(data?.error || "No se pudo actualizar la oficina.");
      return null;
    }
    setError("");
    setState(data);
    return data;
  }

  useEffect(() => {
    let stop = false;
    async function beat() {
      const response = await fetch("/api/presencia/latido", { method: "POST" });
      if (!stop) await readState(response);
    }
    void beat();
    const heartbeat = window.setInterval(() => void beat(), 5000);
    const poll = window.setInterval(async () => {
      const response = await fetch("/api/oficina/estado", { cache: "no-store" });
      if (!stop) await readState(response);
    }, POLL_MS);
    return () => {
      stop = true;
      window.clearInterval(heartbeat);
      window.clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    const id = state?.banner?.id;
    if (!id) return;
    if (seenBanner.current && seenBanner.current !== id && state?.banner?.kind === "venta") {
      setBurst((value) => value + 1);
    }
    seenBanner.current = id;
  }, [state?.banner?.id, state?.banner?.kind]);

  useEffect(() => {
    if (!tour) return;
    const destination = TOUR_ROOMS[tour.index + 1];
    const label = roomName(destination);
    if (tour.phase === "walk") {
      setLocalBanner({ title: "En camino", message: `El mensajero VE se dirige a ${label}.`, kind: "camino" });
    } else {
      setLocalBanner({
        title: "Llegó",
        message: `El mensajero VE llegó a ${label}. Aviso listo para ${label}.`,
        kind: "llegada",
      });
    }
  }, [tour, roomName]);

  useEffect(() => {
    if (!tour) return;
    const timer = window.setInterval(() => {
      setTour((current) => {
        if (!current) return null;
        const elapsed = Date.now() - current.startedAt;
        if (current.phase === "walk" && elapsed >= current.durationMs) {
          return { ...current, phase: "hold", startedAt: Date.now() };
        }
        if (current.phase === "hold" && elapsed >= 1500) {
          const next = current.index + 1;
          if (next >= TOUR_ROOMS.length - 1) return null;
          return {
            index: next,
            phase: "walk",
            startedAt: Date.now(),
            durationMs: travelMs(TOUR_ROOMS[next], TOUR_ROOMS[next + 1]),
          };
        }
        return current;
      });
    }, 200);
    return () => window.clearInterval(timer);
  }, [Boolean(tour)]);

  const loadChat = useCallback(async () => {
    const response = await fetch("/api/chat", { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as { questions: ChatItem[] };
    setQuestions(data.questions);
  }, []);

  useEffect(() => {
    if (!chatOpen) return;
    void loadChat();
    const timer = window.setInterval(() => void loadChat(), 4000);
    return () => window.clearInterval(timer);
  }, [chatOpen, loadChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [questions, sending]);

  const messenger: Messenger | null = useMemo(() => {
    if (!tour) return null;
    return {
      fromRoom: TOUR_ROOMS[tour.index],
      toRoom: TOUR_ROOMS[tour.index + 1],
      startedAt: tour.startedAt,
      durationMs: tour.durationMs,
      holding: tour.phase === "hold",
    };
  }, [tour]);

  function cancelReturn() {
    returnToken.current += 1;
  }

  function scheduleReturn(roomId: string) {
    if (!roomId || roomId === "sala") return;
    cancelReturn();
    const token = returnToken.current;
    window.setTimeout(() => {
      if (token !== returnToken.current) return;
      void goTo("sala", "escritorio");
    }, 20000);
  }

  async function goTo(roomId: string, motivo = "caminar") {
    if (motivo !== "escritorio") cancelReturn();
    setActionsOpen(false);
    const response = await fetch("/api/presencia/mover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, motivo }),
    });
    await readState(response);
  }

  async function runAction(tipo: string) {
    cancelReturn();
    setActionsOpen(false);
    const response = await fetch("/api/actividades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo }),
    });
    await readState(response);
  }

  const onSelfArrived = useCallback((moveStartedAt: string) => {
    void fetch("/api/presencia/llegada", { method: "POST" })
      .then(async (response) => {
        if (response.ok) {
          const data = (await response.json()) as OfficeState;
          setState(data);
        }
      })
      .catch(() => undefined);
    void moveStartedAt;
  }, []);

  function toggleTour() {
    if (tour) {
      setTour(null);
      setLocalBanner(null);
      return;
    }
    setTour({
      index: 0,
      phase: "walk",
      startedAt: Date.now(),
      durationMs: travelMs(TOUR_ROOMS[0], TOUR_ROOMS[1]),
    });
  }

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (text.length < 2) return;
    const started = Date.now();
    setSending(true);
    setDraft("");
    setError("");
    const camino = await fetch("/api/chat/camino", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const caminoData = (await camino.json().catch(() => null)) as { error?: string; state?: OfficeState; roomId?: string | null } | null;
    if (!camino.ok || !caminoData?.state) {
      setSending(false);
      setError(caminoData?.error || "No se pudo salir hacia la sala.");
      setDraft(text);
      return;
    }
    setState(caminoData.state);
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, skipMove: true }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string; state?: OfficeState } | null;
    const waited = Date.now() - started;
    if (waited < 2800) await new Promise((resolve) => window.setTimeout(resolve, 2800 - waited));
    setSending(false);
    if (!response.ok || !data) {
      setError(data?.error || "Visionario no pudo responder.");
      return;
    }
    if (data.state) setState(data.state);
    if (caminoData.roomId) scheduleReturn(caminoData.roomId);
    await loadChat();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const banner = localBanner ?? (state?.banner
    ? { title: state.banner.title, message: state.banner.message, kind: state.banner.kind }
    : { title: "Oficina abierta", message: "Elige una sala o habla con Visionario.", kind: "info" });

  return (
    <div className="min-h-screen bg-[#05060a] text-[#e7f2ff]">
      <header className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-4">
        <div className="flex items-center gap-3">
              <img src="/visionario.png" alt="" className="h-12 w-9 object-contain drop-shadow-[0_0_8px_rgba(62,198,255,0.65)]" />
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#3ec6ff]">Visionary Elite</p>
            <p className="text-sm font-medium">Oficina virtual</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="hidden text-[#9fb4c9] sm:inline">{name}</span>
          {role === "admin" ? (
            <a href="/admin" className="rounded-full border border-[#3ec6ff]/40 px-3 py-1.5 font-medium">
              Tablero
            </a>
          ) : null}
          <button type="button" onClick={() => void logout()} className="rounded-full px-3 py-1.5 text-[#9fb4c9]">
            Salir
          </button>
        </div>
      </header>

      <main className={`mx-auto max-w-[1180px] px-5 pb-10 ${chatOpen ? "lg:pr-[400px]" : ""}`}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={toggleTour} className="rounded-full border border-[#3ec6ff]/50 bg-[#071018] px-4 py-2 text-sm font-medium text-white">
            {tour ? "Detener recorrido" : "Ver recorrido"}
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setActionsOpen((open) => !open)}
              className="rounded-full border border-[#3ec6ff]/35 bg-black/40 px-4 py-2 text-sm font-medium"
            >
              Registrar actividad
            </button>
            {actionsOpen ? (
              <div className="absolute left-0 z-30 mt-2 w-72 rounded-2xl border border-[#3ec6ff]/30 bg-[#070b12]/95 p-2 text-white shadow-[0_0_24px_rgba(62,198,255,0.15)] backdrop-blur">
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    setSaleOpen(true);
                  }}
                  className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-white/5"
                >
                  <span className="font-medium">Registrar una venta</span>
                  <span className="block text-xs text-[#8eb0c8]">Celebración en la sala</span>
                </button>
                {QUICK_ACTIONS.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => void runAction(action.id)}
                    className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-white/5"
                  >
                    <span className="font-medium">{action.label}</span>
                    <span className="block text-xs text-[#8eb0c8]">{action.hint}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setChatOpen((open) => !open)}
            className="rounded-full border border-[#3ec6ff]/35 bg-black/40 px-4 py-2 text-sm font-medium"
          >
            Visionario
          </button>
        </div>

        {state && state.agents.length < 2 && (state.roster?.length ?? 0) < 4 ? (
          <p className="mb-3 max-w-xl text-sm text-neutral-500">
            Para ver dos avatares, deja esta sesión abierta y entra con la otra cuenta en una ventana de incógnito.
          </p>
        ) : null}

        <div className="relative">
          {state ? (
            <OfficeMap
              rooms={state.rooms}
              roster={state.roster ?? []}
              hud={state.hud ?? { enLinea: state.agents.length, trabajando: 0, enSala: 0, ventasHoy: 0, pendientes: 0 }}
              agents={state.agents}
              serverNow={state.serverNow}
              messenger={messenger}
              celebrationKey={burst}
              onRoomClick={(roomId) => {
                if (isRoomId(roomId)) void goTo(roomId);
              }}
              onSelfArrived={onSelfArrived}
            />
          ) : (
            <div className="grid h-80 place-items-center rounded-[28px] bg-[#f3f4f6] text-sm text-neutral-500">
              Abriendo la oficina…
            </div>
          )}
          {burst > 0 ? <Confetti burst={burst} /> : null}
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#3ec6ff]/30 bg-[#071018]/85 px-5 py-4 text-[#d7f4ff] backdrop-blur" aria-live="polite">
          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[#3ec6ff] text-xs text-[#3ec6ff]">
            {banner.kind === "venta" ? "★" : "✓"}
          </span>
          <div>
            <p className="font-semibold">{banner.title}</p>
            <p className="text-[15px] leading-6">{banner.message}</p>
          </div>
          {state?.agents.some((agent) => agent.isSelf && (agent.roomId !== "sala" || agent.targetRoomId !== "sala")) ? (
            <button
              type="button"
              onClick={() => {
                cancelReturn();
                void goTo("sala", "escritorio");
              }}
              className="ml-auto shrink-0 rounded-full border border-[#3ec6ff] bg-[#3ec6ff] px-3 py-1.5 text-sm font-medium text-black"
            >
              Volver a mi escritorio
            </button>
          ) : null}
        </div>
        {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      </main>

      {chatOpen ? (
        <aside className="fixed inset-x-3 bottom-3 top-20 z-30 flex flex-col rounded-3xl border border-[#3ec6ff]/35 bg-[#070b12]/92 text-white shadow-[0_0_32px_rgba(62,198,255,0.16)] backdrop-blur-md lg:inset-y-4 lg:left-auto lg:right-4 lg:w-[380px]">
          <div className="flex items-start justify-between gap-3 border-b border-[#3ec6ff]/20 px-4 py-3">
            <div className="flex items-center gap-3">
              <img src="/visionario.png" alt="Visionario" className="h-16 w-12 object-contain drop-shadow-[0_0_10px_rgba(62,198,255,0.75)]" />
              <div>
                <p className="text-sm font-semibold">Visionario</p>
                <p className="text-xs text-[#8eb0c8]">Pregunta lo que necesites. Si no está en la base, se escala.</p>
              </div>
            </div>
            <button type="button" onClick={() => setChatOpen(false)} className="text-sm text-[#8eb0c8]">
              Cerrar
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {questions.length === 0 ? (
              <p className="text-sm leading-6 text-[#b7c9d8]">
                Puedes preguntar por licencias, academia, contratos, visa, bonos o tareas. Si preguntas un porcentaje de comisión, lo ve dirección y te responde en persona.
              </p>
            ) : null}
            {questions.map((question) => (
              <article key={question.id} className="space-y-2">
                <p className="ml-8 rounded-2xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white">{question.text}</p>
                {question.card ? (
                  <div className="flex items-start gap-2">
                    <img src="/visionario.png" alt="" className="mt-1 h-10 w-7 shrink-0 object-contain" />
                    <AnswerCardView card={question.card} status={question.status} />
                  </div>
                ) : (
                  <div className="mr-6 flex items-start gap-2 rounded-2xl border border-[#3ec6ff]/20 px-3 py-2 text-sm leading-6">
                    <img src="/visionario.png" alt="" className="mt-0.5 h-10 w-7 shrink-0 object-contain" />
                    <div>
                    <p className="whitespace-pre-wrap">{question.answer}</p>
                    <p className="mt-2 text-[11px] uppercase tracking-wide text-[#8eb0c8]">
                      {statusLabel(question.status)}
                      {question.topic ? ` · ${question.topic}` : ""}
                    </p>
                    </div>
                  </div>
                )}
                {question.adminReply ? (
                  <div className="mr-6 rounded-2xl bg-[#f7f1e4] px-3 py-2 text-sm leading-6">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8a6a2f]">Dirección</p>
                    <p className="whitespace-pre-wrap">{question.adminReply}</p>
                  </div>
                ) : null}
              </article>
            ))}
            {sending ? (
              <p className="mr-6 rounded-2xl border border-dashed border-[#3ec6ff]/40 px-3 py-2 text-sm text-[#8eb0c8]">
                Visionario está escribiendo…
              </p>
            ) : null}
            <div ref={bottomRef} />
          </div>
          <form onSubmit={(event) => void ask(event)} className="border-t border-black/5 p-3">
            <label className="sr-only" htmlFor="pregunta">
              Pregunta para Visionario
            </label>
            <textarea
              id="pregunta"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={2}
              placeholder="Escribe tu pregunta…"
              className="w-full resize-none rounded-2xl border border-[#3ec6ff]/30 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-[#3ec6ff]"
            />
            <button
              type="submit"
              disabled={sending || draft.trim().length < 2}
              className="mt-2 rounded-full bg-[#3ec6ff] px-4 py-2 text-sm font-medium text-black disabled:opacity-40"
            >
              Enviar
            </button>
          </form>
        </aside>
      ) : null}

      {saleOpen ? <SaleModal onClose={() => setSaleOpen(false)} onDone={(next) => { setState(next); setSaleOpen(false); }} /> : null}
    </div>
  );
}

function AnswerCardView({ card, status }: { card: AnswerCard; status: string }) {
  return (
    <div className="mr-6 rounded-2xl border border-[#3ec6ff]/30 bg-[#0c1522]/80 px-3 py-3 text-sm leading-6">
      <p>{card.resumen}</p>
      {card.pasos.length ? (
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          {card.pasos.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}
      {card.enlaces.length ? (
        <ul className="mt-3 space-y-1">
          {card.enlaces.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noreferrer" className="font-medium underline">
                {link.etiqueta}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-3 text-xs text-neutral-500">
        {statusLabel(status)} · {card.sala} · {card.responsable}
      </p>
    </div>
  );
}

function statusLabel(status: string) {
  if (status === "escalated") return "Escalada";
  if (status === "blocked") return "Fuera de las reglas";
  if (status === "resolved") return "Respondida por dirección";
  return "Respondida";
}

function Confetti({ burst }: { burst: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: 28 }, (_, index) => ({
        id: `${burst}-${index}`,
        left: 34 + ((index * 17) % 28),
        delay: (index % 8) * 0.04,
        dx: ((index % 9) - 4) * 28,
        color: ["#c6a15b", "#111111", "#4c8dff", "#ffffff", "#146c43"][index % 5],
      })),
    [burst],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {bits.map((bit) => (
        <span
          key={bit.id}
          className="confetti-bit"
          style={{
            left: `${bit.left}%`,
            background: bit.color,
            animationDelay: `${bit.delay}s`,
            ["--dx" as string]: `${bit.dx}px`,
          }}
        />
      ))}
    </div>
  );
}

function SaleModal({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (state: OfficeState) => void;
}) {
  const [clientName, setClientName] = useState("");
  const [carrier, setCarrier] = useState<string>(CARRIERS[0]);
  const [product, setProduct] = useState<string>(PRODUCTS[0]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch("/api/ventas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientName, carrier, product, note }),
    });
    const data = (await response.json().catch(() => null)) as (OfficeState & { error?: string }) | null;
    setPending(false);
    if (!response.ok || !data || !("agents" in data)) {
      setError(data?.error || "No se pudo registrar la venta.");
      return;
    }
    onDone(data);
  }

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 px-4" role="dialog" aria-modal="true" aria-labelledby="venta-titulo">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-card">
        <h2 id="venta-titulo" className="text-lg font-semibold">
          Registrar una venta
        </h2>
        <p className="mt-1 text-sm text-neutral-600">Tu avatar celebra en la Sala de vendedores. No hace falta anotar primas.</p>
        <label className="mt-4 block text-sm">
          Nombre del cliente
          <input
            required
            value={clientName}
            onChange={(event) => setClientName(event.target.value)}
            className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 outline-none focus:border-black"
          />
        </label>
        <label className="mt-3 block text-sm">
          Carrier
          <select
            value={carrier}
            onChange={(event) => setCarrier(event.target.value)}
            className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 outline-none focus:border-black"
          >
            {CARRIERS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm">
          Producto
          <select
            value={product}
            onChange={(event) => setProduct(event.target.value)}
            className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 outline-none focus:border-black"
          >
            {PRODUCTS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm">
          Nota, si hace falta
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 outline-none focus:border-black"
          />
        </label>
        {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-sm">
            Cancelar
          </button>
          <button type="submit" disabled={pending} className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
            {pending ? "Guardando…" : "Celebrar venta"}
          </button>
        </div>
      </form>
    </div>
  );
}
