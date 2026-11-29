"use client";

import { useEffect, useState } from "react";
import { readJson } from "@/components/admin/AdminShell";
import { ROOM_IDS, GEOMETRY } from "@/lib/office-layout";

type Agent = {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  departmentId: string | null;
};

const empty = { name: "", email: "", password: "", role: "agente", departmentId: "sala" };

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function load() {
    const data = await readJson<{ agents: Agent[] }>(await fetch("/api/admin/agentes", { cache: "no-store" }));
    setAgents(data.agents);
  }

  useEffect(() => {
    void load().catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo cargar."));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(editing ? `/api/admin/agentes/${editing}` : "/api/admin/agentes", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      await readJson(response);
      setMessage(
        editing
          ? "Cambios guardados."
          : `Cuenta creada. Dale a ${form.name} este correo y la contraseña temporal. No se vuelve a mostrar.`,
      );
      setForm(empty);
      setEditing(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    } finally {
      setPending(false);
    }
  }

  function edit(agent: Agent) {
    setEditing(agent.id);
    setForm({
      name: agent.name,
      email: agent.email,
      password: "",
      role: agent.role,
      departmentId: agent.departmentId ?? "",
    });
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggle(agent: Agent) {
    setError("");
    try {
      await readJson(
        await fetch(`/api/admin/agentes/${agent.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: !agent.active }),
        }),
      );
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cambiar el acceso.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">{editing ? "Editar cuenta" : "Agregar agente"}</h1>
      <p className="mt-1 max-w-2xl text-sm text-neutral-600">
        Cuando quieras abrir la oficina al equipo, crea una cuenta por persona. Empieza con una contraseña temporal y pídale que la cambie contigo si hace falta.
      </p>

      <form onSubmit={(event) => void submit(event)} className="mt-5 grid gap-3 rounded-3xl bg-white p-5 sm:grid-cols-2">
        <label className="text-sm">
          Nombre
          <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" />
        </label>
        <label className="text-sm">
          Correo
          <input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" />
        </label>
        <label className="text-sm">
          {editing ? "Contraseña nueva (opcional)" : "Contraseña temporal"}
          <input type="text" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" autoComplete="off" />
        </label>
        <label className="text-sm">
          Rol
          <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2">
            <option value="agente">Agente</option>
            <option value="admin">Administración</option>
          </select>
        </label>
        <label className="text-sm sm:col-span-2">
          Departamento de origen
          <select value={form.departmentId} onChange={(event) => setForm({ ...form, departmentId: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2">
            <option value="">Sin departamento</option>
            {ROOM_IDS.map((id) => (
              <option key={id} value={id}>
                {GEOMETRY[id].name}
              </option>
            ))}
          </select>
        </label>
        {error ? <p className="text-sm text-red-700 sm:col-span-2">{error}</p> : null}
        {message ? <p className="text-sm text-[#146c43] sm:col-span-2">{message}</p> : null}
        <div className="flex gap-2 sm:col-span-2">
          <button disabled={pending} className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
            {pending ? "Guardando…" : editing ? "Guardar cambios" : "Crear cuenta"}
          </button>
          {editing ? (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm(empty);
              }}
              className="rounded-full border border-black/15 px-4 py-2 text-sm"
            >
              Cancelar
            </button>
          ) : null}
        </div>
      </form>

      <ul className="mt-6 divide-y divide-black/5 overflow-hidden rounded-3xl bg-white">
        {agents.map((agent) => (
          <li key={agent.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
            <div>
              <p className="font-medium">
                {agent.name}{" "}
                <span className="font-normal text-neutral-500">{agent.role === "admin" ? "· Administración" : "· Agente"}</span>
              </p>
              <p className="text-neutral-600">
                {agent.email}
                {agent.departmentId && isKnown(agent.departmentId) ? ` · ${GEOMETRY[agent.departmentId].name}` : ""}
                {agent.active ? "" : " · inactivo"}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => edit(agent)} className="rounded-full border border-black/15 px-3 py-1.5">
                Editar
              </button>
              <button type="button" onClick={() => void toggle(agent)} className="rounded-full px-3 py-1.5 text-neutral-600">
                {agent.active ? "Desactivar" : "Activar"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function isKnown(id: string): id is keyof typeof GEOMETRY {
  return id in GEOMETRY && id !== "elite";
}
