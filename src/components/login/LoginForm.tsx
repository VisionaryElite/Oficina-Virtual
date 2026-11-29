"use client";

import { useState } from "react";
import { DEMO_ACCOUNTS } from "@/lib/constants";

export function LoginForm({ hints }: { hints: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error || "No se pudo entrar.");
      return;
    }
    window.location.href = "/oficina";
  }

  function fill(account: { email: string; password: string }) {
    setEmail(account.email);
    setPassword(account.password);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium">Correo</span>
        <input
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-xl border border-[#3ec6ff]/30 bg-black/40 px-3 py-2.5 text-white outline-none focus:border-[#3ec6ff]"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block font-medium">Contraseña</span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-[#3ec6ff]/30 bg-black/40 px-3 py-2.5 text-white outline-none focus:border-[#3ec6ff]"
        />
      </label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-[#3ec6ff] px-4 py-2.5 text-sm font-medium text-black disabled:opacity-50"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
      {hints ? (
        <div className="rounded-2xl bg-neutral-50 p-4 text-sm text-neutral-700">
          <p className="font-medium text-neutral-900">Primera prueba</p>
          <p className="mt-1">Solo existen estas dos cuentas. El equipo se agrega después, desde el tablero.</p>
          <div className="mt-3 space-y-2">
            <button type="button" onClick={() => fill(DEMO_ACCOUNTS.admin)} className="block text-left underline">
              Administración · {DEMO_ACCOUNTS.admin.email}
            </button>
            <button type="button" onClick={() => fill(DEMO_ACCOUNTS.agent)} className="block text-left underline">
              Agente de prueba · {DEMO_ACCOUNTS.agent.email}
            </button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
