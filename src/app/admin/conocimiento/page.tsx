"use client";

import { useEffect, useState } from "react";
import { readJson } from "@/components/admin/AdminShell";
import { GEOMETRY, ROOM_IDS } from "@/lib/office-layout";

type Entry = {
  id: string;
  title: string;
  category: string;
  content: string;
  keywords: string;
};

const blank = { title: "", category: "general", content: "", keywords: "" };

export default function KnowledgePage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const data = await readJson<{ entries: Entry[] }>(await fetch("/api/admin/conocimiento", { cache: "no-store" }));
    setEntries(data.entries);
  }

  useEffect(() => {
    void load().catch((cause) => setError(cause instanceof Error ? cause.message : "No se pudo cargar."));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await readJson(
        await fetch(editing ? `/api/admin/conocimiento/${editing}` : "/api/admin/conocimiento", {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }),
      );
      setForm(blank);
      setEditing(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    }
  }

  async function remove(id: string) {
    if (!window.confirm("¿Quitar esta guía de la base?")) return;
    await readJson(await fetch(`/api/admin/conocimiento/${id}`, { method: "DELETE" }));
    await load();
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Base de conocimiento</h1>
      <p className="mt-1 max-w-2xl text-sm text-neutral-600">
        Visionario responde con estas guías. La categoría decide a qué sala camina el avatar cuando la pregunta coincide.
      </p>
      <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-3 rounded-3xl bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Título
            <input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" />
          </label>
          <label className="text-sm">
            Sala
            <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2">
              <option value="general">General</option>
              {ROOM_IDS.map((id) => (
                <option key={id} value={id}>
                  {GEOMETRY[id].name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          Palabras clave, separadas por coma
          <input value={form.keywords} onChange={(event) => setForm({ ...form, keywords: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" />
        </label>
        <label className="block text-sm">
          Texto
          <textarea required rows={5} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2" />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white">{editing ? "Guardar guía" : "Agregar guía"}</button>
      </form>
      <ul className="mt-6 space-y-3">
        {entries.map((entry) => (
          <li key={entry.id} className="rounded-3xl bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{entry.title}</p>
                <p className="text-xs uppercase tracking-wide text-neutral-500">{labelCategory(entry.category)}</p>
              </div>
              <div className="flex gap-2 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(entry.id);
                    setForm({ title: entry.title, category: entry.category, content: entry.content, keywords: entry.keywords });
                  }}
                  className="rounded-full border border-black/15 px-3 py-1.5"
                >
                  Editar
                </button>
                <button type="button" onClick={() => void remove(entry.id)} className="px-3 py-1.5 text-neutral-500">
                  Quitar
                </button>
              </div>
            </div>
            <p className="mt-2 line-clamp-3 text-sm text-neutral-700">{entry.content}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function labelCategory(category: string) {
  if (category === "general") return "General";
  if (category in GEOMETRY) return GEOMETRY[category as keyof typeof GEOMETRY].name;
  return category;
}
