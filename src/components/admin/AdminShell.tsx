"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/admin", label: "Resumen" },
  { href: "/admin/agentes", label: "Agentes" },
  { href: "/admin/departamentos", label: "Departamentos" },
  { href: "/admin/conocimiento", label: "Conocimiento" },
  { href: "/admin/reglas", label: "Reglas" },
  { href: "/admin/preguntas", label: "Preguntas" },
];

export function AdminShell({ name, children }: { name: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let stop = false;
    async function load() {
      const response = await fetch("/api/admin/preguntas?estado=escalated", { cache: "no-store" });
      if (!response.ok || stop) return;
      const data = (await response.json()) as { questions: unknown[] };
      setPending(data.questions.length);
    }
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <div className="min-h-screen bg-[#05060a] text-[#e7f2ff]">
      <header className="border-b border-[#3ec6ff]/20 bg-[#070b12]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#3ec6ff]">Visionary Elite</p>
            <p className="font-medium">Tablero de la oficina</p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden text-neutral-600 sm:inline">{name}</span>
            <Link href="/oficina" className="rounded-full border border-black/15 px-3 py-1.5">
              Ver oficina
            </Link>
            <button type="button" onClick={() => void logout()} className="px-3 py-1.5 text-neutral-600">
              Salir
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-3">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${active ? "bg-[#3ec6ff] text-black" : "text-[#c5d7e6] hover:bg-white/5"}`}
              >
                {link.label}
                {link.href === "/admin/preguntas" && pending > 0 ? ` (${pending})` : ""}
              </Link>
            );
          })}
        </nav>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-8">{children}</div>
    </div>
  );
}

export async function readJson<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "No se pudo completar.");
  return data;
}
