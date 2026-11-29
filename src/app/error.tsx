"use client";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
      <p className="text-xs uppercase tracking-[0.22em] text-neutral-500">Visionary Elite</p>
      <h1 className="mt-3 text-3xl font-semibold">La oficina no pudo abrirse.</h1>
      <p className="mt-3 text-sm leading-6 text-neutral-700">
        Si es la primera vez, cierra esta ventana y vuelve a ejecutar el arranque. Si ya estaba funcionando, revisa que la base de datos siga disponible.
      </p>
      <p className="mt-4 text-xs text-neutral-500">{error.message}</p>
    </main>
  );
}
