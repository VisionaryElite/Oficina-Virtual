"use client";

import { useEffect, useState } from "react";
import { readJson } from "@/components/admin/AdminShell";

type Rule = {
  id: string;
  kind: string;
  text: string;
  patterns: string;
  active: boolean;
};

const blank = { kind: "prohibido", text: "", patterns: "", active: true };

export default function RulesPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");

  async function load() {
    const data = await readJson<{ rules: Rule[] }>(await fetch("/api/admin/reglas", { cache: "no-store" }));
    setRules(data.rules);
  }

  useEffect(() => {
    void load().catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudieron cargar las reglas."));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await readJson(
        await fetch("/api/admin/reglas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }),
      );
      setForm(blank);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    }
  }

  async function toggle(rule: Rule) {
    await readJson(
      await fetch(`/api/admin/reglas/${rule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...rule, active: !rule.active }),
      }),
    );
    await load();
  }

  async function remove(id: string) {
    if (!window.confirm("¿Quitar esta regla?")) return;
    await readJson(await fetch(`/api/admin/reglas/${id}`, { method: "DELETE" }));
    await load();
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Reglas de Visionario</h1>
      <p className="mt-1 max-w-2xl text-sm text-neutral-600">
        Lo permitido entra en la instrucción del asistente. Lo prohibido se bloquea si la pregunta contiene las palabras que indiques. Los porcentajes de comisión no se bloquean: se escalan a Preguntas pendientes para que dirección responda en persona.
      </p>
      <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-3 rounded-3xl bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Tipo
            <select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2">
              <option value="permitido">Tema permitido</option>
              <option value="prohibido">Tema prohibido</option>
            </select>
          </label>
          <label className="text-sm">
            Palabras que lo activan, separadas por coma
            <input value={form.patterns} onChange={(event) => setForm({ ...form, patterns: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" placeholder="porcentaje de comision, cuanto gano" />
          </label>
        </div>
        <label className="block text-sm">
          Regla
          <textarea required rows={3} value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white">Agregar regla</button>
      </form>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {(["permitido", "prohibido"] as const).map((kind) => (
          <section key={kind} className="rounded-3xl bg-white p-4">
            <h2 className="font-semibold">{kind === "permitido" ? "Puede decir" : "No puede decir"}</h2>
            <ul className="mt-3 space-y-3">
              {rules.filter((rule) => rule.kind === kind).map((rule) => (
                <li key={rule.id} className={`rounded-2xl border border-black/5 p-3 text-sm ${rule.active ? "" : "opacity-50"}`}>
                  <p>{rule.text}</p>
                  {rule.patterns ? <p className="mt-1 text-xs text-neutral-500">Filtro: {rule.patterns}</p> : null}
                  <div className="mt-2 flex gap-3 text-xs">
                    <button type="button" onClick={() => void toggle(rule)} className="underline">
                      {rule.active ? "Pausar" : "Activar"}
                    </button>
                    <button type="button" onClick={() => void remove(rule.id)} className="text-neutral-500 underline">
                      Quitar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
