"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { OfficeMap2D } from "@/components/office/OfficeMap2D";
import type { OfficeMapProps } from "@/components/office/types";

const OfficeMap3D = dynamic(() => import("@/components/office/OfficeMap3D").then((mod) => mod.OfficeMap3D), {
  ssr: false,
  loading: () => (
    <div className="grid h-[72vh] min-h-[560px] place-items-center rounded-[28px] bg-[#1c1e22] text-sm text-neutral-300">
      Cargando la oficina en 3D…
    </div>
  ),
});

/**
 * Frontera del mapa.
 * La vista principal es 3D. El plano 2D sigue disponible como respaldo
 * sin cambiar la presencia, el chat ni el tablero.
 */
export function OfficeMap(props: OfficeMapProps) {
  const [mode, setMode] = useState<"3d" | "2d">("3d");

  useEffect(() => {
    const saved = window.localStorage.getItem("ve-vista");
    if (saved === "2d" || saved === "3d") setMode(saved);
  }, []);

  function choose(next: "3d" | "2d") {
    setMode(next);
    window.localStorage.setItem("ve-vista", next);
  }

  return (
    <div className="relative">
      <div className="mb-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => choose("3d")}
          className={`rounded-full border px-3 py-1.5 text-sm ${mode === "3d" ? "border-[#3ec6ff] bg-[#3ec6ff] text-black" : "border-[#3ec6ff]/40 text-white"}`}
        >
          Oficina 3D
        </button>
        <button
          type="button"
          onClick={() => choose("2d")}
          className={`rounded-full border px-3 py-1.5 text-sm ${mode === "2d" ? "border-[#3ec6ff] bg-[#3ec6ff] text-black" : "border-[#3ec6ff]/40 text-white"}`}
        >
          Plano
        </button>
      </div>
      {mode === "3d" ? <OfficeMap3D {...props} /> : <OfficeMap2D {...props} />}
    </div>
  );
}
