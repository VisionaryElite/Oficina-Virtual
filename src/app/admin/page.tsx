"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readJson } from "@/components/admin/AdminShell";
import { daysAgoInputValue, formatMinutes, formatWhen, todayInputValue } from "@/lib/format";

type Summary = {
  desde: string;
  hasta: string;
  totales: {
    agentes: number;
    enLinea: number;
    ventas: number;
    preguntas: number;
    escaladas: number;
    minutosEnLinea: number;
  };
  departamentos: { id: string; name: string; carga: number; visitas: number; preguntas: number }[];
  linea: { id: string; nombre: string; tipo: string; detalle: string; sala: string; cuando: string }[];
  agentes: {
    id: string;
    name: string;
    email: string;
    role: string;
    active: boolean;
    departmentName: string;
    enLinea: boolean;
    minutos: number;
    salas: string[];
    tiempos: { sala: string; minutos: number }[];
    preguntas: number;
    temas: string[];
    ventas: number;
    ultimaActividad: string | null;
  }[];
};

export default function AdminHomePage() {
  const [desde, setDesde] = useState(daysAgoInputValue(6));
  const [hasta, setHasta] = useState(todayInputValue());
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const summary = await readJson<Summary>(
          await fetch(`/api/admin/resumen?desde=${desde}&hasta=${hasta}`, { cache: "no-store" }),
        );
        if (!stop) setData(summary);
      } catch (cause) {
        if (!stop) setError(cause instanceof Error ? cause.message : "No se pudo cargar el resumen.");
      }
    }
    void load();
    return () => {
      stop = true;
    };
  }, [desde, hasta]);

  const maxLoad = Math.max(1, ...(data?.departamentos.map((item) => item.carga) ?? [1]));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Actividad del equipo</h1>
          <p className="mt-1 text-sm text-neutral-600">Quién estuvo en línea, qué salas visitó y qué preguntó.</p>
        </div>
        <Link href="/admin/agentes" className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white">
          Agregar agente
        </Link>
      </div>

      <form className="mt-5 flex flex-wrap items-end gap-3 text-sm">
        <label>
          Desde
          <input type="date" value={desde} onChange={(event) => setDesde(event.target.value)} className="mt-1 block rounded-xl border border-black/10 bg-white px-3 py-2" />
        </label>
        <label>
          Hasta
          <input type="date" value={hasta} onChange={(event) => setHasta(event.target.value)} className="mt-1 block rounded-xl border border-black/10 bg-white px-3 py-2" />
        </label>
      </form>

      {data && data.totales.agentes <= 1 ? (
        <div className="mt-5 rounded-2xl border border-[#c6a15b]/40 bg-[#fbf7ef] px-4 py-3 text-sm">
          <p className="font-medium">Primera prueba</p>
          <p className="mt-1 text-neutral-700">
            Ahora mismo solo está el agente de prueba. Cuando el recorrido te convenza, agrega al equipo. Cada persona entra con su correo y aparece en el mapa.
          </p>
        </div>
      ) : null}

      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}

      {data ? (
        <>
          <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="En línea ahora" value={String(data.totales.enLinea)} />
            <Stat label="Ventas en el período" value={String(data.totales.ventas)} />
            <Stat label="Preguntas" value={String(data.totales.preguntas)} hint={`${data.totales.escaladas} escaladas`} />
            <Stat label="Tiempo en línea" value={formatMinutes(data.totales.minutosEnLinea)} />
          </section>

          <section className="mt-6 rounded-3xl bg-white p-5">
            <h2 className="font-semibold">Carga por sala</h2>
            <ul className="mt-4 space-y-3">
              {data.departamentos.map((department) => (
                <li key={department.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{department.name}</span>
                    <span className="text-neutral-500">{department.carga}</span>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-100">
                    <div className="h-2 rounded-full bg-black" style={{ width: `${(department.carga / maxLoad) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-6 overflow-x-auto rounded-3xl bg-white">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Persona</th>
                  <th className="px-4 py-3 font-medium">En línea</th>
                  <th className="px-4 py-3 font-medium">Tiempo</th>
                  <th className="px-4 py-3 font-medium">Salas</th>
                  <th className="px-4 py-3 font-medium">Preguntas</th>
                  <th className="px-4 py-3 font-medium">Ventas</th>
                  <th className="px-4 py-3 font-medium">Última actividad</th>
                </tr>
              </thead>
              <tbody>
                {data.agentes.map((agent) => (
                  <tr key={agent.id} className="border-t border-black/5">
                    <td className="px-4 py-3">
                      <p className="font-medium">{agent.name}</p>
                      <p className="text-xs text-neutral-500">
                        {agent.role === "admin" ? "Administración" : "Agente"} · {agent.departmentName}
                        {agent.active ? "" : " · inactivo"}
                      </p>
                    </td>
                    <td className="px-4 py-3">{agent.enLinea ? "Sí" : "No"}</td>
                    <td className="px-4 py-3">{formatMinutes(agent.minutos)}</td>
                    <td className="px-4 py-3">
                      {agent.salas.length ? agent.salas.join(", ") : "—"}
                      {agent.tiempos?.length ? (
                        <span className="block text-xs text-neutral-500">
                          {agent.tiempos.map((item) => `${item.sala} ${item.minutos} min`).join(" · ")}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {agent.preguntas}
                      {agent.temas.length ? <span className="block text-xs text-neutral-500">{agent.temas.join(", ")}</span> : null}
                    </td>
                    <td className="px-4 py-3">{agent.ventas}</td>
                    <td className="px-4 py-3">{formatWhen(agent.ultimaActividad)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h2 className="px-4 pt-2 text-sm font-semibold">Línea de actividad</h2>
            <ul className="divide-y divide-black/5">
              {(data.linea ?? []).length === 0 ? <li className="px-4 py-3 text-sm text-neutral-500">Todavía no hay movimientos en estas fechas.</li> : null}
              {(data.linea ?? []).map((item) => (
                <li key={item.id} className="px-4 py-3 text-sm">
                  <p className="font-medium">{item.nombre} · {activityLabel(item.tipo)}</p>
                  <p className="text-neutral-600">{item.sala}{item.detalle ? ` · ${item.detalle}` : ""}</p>
                  <p className="text-xs text-neutral-400">{formatWhen(item.cuando)}</p>
                </li>
              ))}
            </ul>
            {data.agentes.every((agent) => agent.minutos === 0 && agent.preguntas === 0 && agent.ventas === 0) ? (
              <p className="px-4 py-4 text-sm text-neutral-600">
                Todavía no hay actividad en estas fechas. Entra a la oficina, registra una venta o pregunta a Visionario, y vuelve aquí.
              </p>
            ) : null}
          </section>
        </>
      ) : (
        <p className="mt-8 text-sm text-neutral-500">Cargando el resumen…</p>
      )}
    </div>
  );
}

function activityLabel(type: string) {
  const labels: Record<string, string> = {
    pregunta: "Preguntó",
    consulta: "Salió a consultar",
    llegada: "Llegó",
    escritorio: "Volvió al escritorio",
    caminar: "Cambió de sala",
    venta: "Registró una venta",
    entrada: "Entró",
    capacitacion: "Pidió capacitación",
    contratos: "Fue a contratos",
    soporte: "Pidió soporte",
    carrier: "Consultó un carrier",
    retencion: "Llevó una retención",
    comisiones: "Consultó comisiones",
    auditoria: "Pidió revisión",
    marketing: "Pidió material",
    proceso: "Revisó un cierre",
  };
  return labels[type] ?? type;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="rounded-3xl bg-[#111] px-4 py-4 text-white">
      <p className="text-xs uppercase tracking-[0.16em] text-[#c6a15b]">{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
      {hint ? <p className="mt-1 text-xs text-neutral-400">{hint}</p> : null}
    </article>
  );
}
