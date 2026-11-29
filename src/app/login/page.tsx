import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login/LoginForm";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/oficina");
  const hints =
    process.env.DEMO_HINTS === "true" ||
    (process.env.DEMO_HINTS !== "false" && process.env.NODE_ENV !== "production");

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col justify-between bg-[#111] px-8 py-10 text-white lg:px-12">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-[#3ec6ff]">Family First Life · IMO</p>
          <h1 className="mt-6 max-w-sm text-4xl font-semibold tracking-tight">Oficina virtual</h1>
          <p className="mt-4 max-w-sm text-sm leading-6 text-neutral-300">
            Visionary Elite. Entra, aparece tu avatar y el equipo puede ver en qué sala estás.
          </p>
        </div>
        <p className="mt-10 text-xs text-neutral-500">Herramienta interna. No es un portal del carrier.</p>
      </section>
      <section className="flex items-center bg-[#05060a] px-6 py-12 text-[#e7f2ff] lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <h2 className="text-2xl font-semibold">Iniciar sesión</h2>
          <p className="mt-2 text-sm text-neutral-600">Usa el correo que te dio dirección.</p>
          <div className="mt-8">
            <LoginForm hints={hints} />
          </div>
        </div>
      </section>
    </main>
  );
}
