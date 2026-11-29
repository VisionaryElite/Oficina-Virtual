import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
      <p className="text-xs uppercase tracking-[0.22em] text-neutral-500">Visionary Elite</p>
      <h1 className="mt-3 text-3xl font-semibold">Esa página no está en la oficina.</h1>
      <Link href="/oficina" className="mt-6 text-sm font-medium underline">
        Volver a la oficina
      </Link>
    </main>
  );
}
