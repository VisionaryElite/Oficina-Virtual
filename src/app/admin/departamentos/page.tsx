"use client";

import { useEffect, useState } from "react";
import { readJson } from "@/components/admin/AdminShell";

type Department = {
  id: string;
  name: string;
  subtitle: string;
  staffName: string;
  staffUserId: string | null;
};

type Agent = { id: string; name: string; active: boolean };

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const [rooms, people] = await Promise.all([
          readJson<{ departments: Department[] }>(await fetch("/api/admin/departamentos", { cache: "no-store" })),
          readJson<{ agents: Agent[] }>(await fetch("/api/admin/agentes", { cache: "no-store" })),
        ]);
        setDepartments(rooms.departments);
        setAgents(people.agents.filter((agent) => agent.active));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "No se pudieron cargar las salas.");
      }
    })();
  }, []);

  function update(id: string, patch: Partial<Department>) {
    setDepartments((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function save(department: Department) {
    setError("");
    setSaved("");
    try {
      await readJson(
        await fetch(`/api/admin/departamentos/${department.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subtitle: department.subtitle,
            staffName: department.staffName,
            staffUserId: department.staffUserId ?? "",
          }),
        }),
      );
      setSaved(`Se guardó ${department.name}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Departamentos</h1>
      <p className="mt-1 max-w-2xl text-sm text-neutral-600">
        Cada sala puede tener una persona responsable. Visionario usa ese nombre cuando alguien pregunta quién se encarga.
      </p>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="mt-4 text-sm text-[#146c43]">{saved}</p> : null}
      <div className="mt-5 grid gap-4">
        {departments.map((department) => (
          <form
            key={department.id}
            onSubmit={(event) => {
              event.preventDefault();
              void save(department);
            }}
            className="grid gap-3 rounded-3xl bg-white p-4 md:grid-cols-[1.1fr_1fr_1fr_auto] md:items-end"
          >
            <div>
              <p className="font-medium">{department.name}</p>
              <label className="mt-2 block text-sm">
                Texto de la sala
                <input
                  value={department.subtitle}
                  onChange={(event) => update(department.id, { subtitle: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
                />
              </label>
            </div>
            <label className="text-sm">
              Nombre visible
              <input
                value={department.staffName}
                placeholder="Por asignar"
                onChange={(event) => update(department.id, { staffName: event.target.value })}
                className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
              />
            </label>
            <label className="text-sm">
              Cuenta responsable
              <select
                value={department.staffUserId ?? ""}
                onChange={(event) => {
                  const staffUserId = event.target.value || null;
                  const person = agents.find((agent) => agent.id === staffUserId);
                  update(department.id, {
                    staffUserId,
                    staffName: person?.name ?? department.staffName,
                  });
                }}
                className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
              >
                <option value="">Sin asignar</option>
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white">Guardar</button>
          </form>
        ))}
      </div>
    </div>
  );
}
