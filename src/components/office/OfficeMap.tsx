import { OfficeMap2D } from "@/components/office/OfficeMap2D";
import type { OfficeMapProps } from "@/components/office/types";

/**
 * Frontera del mapa.
 * El MVP dibuja el plano 2D. Una vista 3D puede reemplazar OfficeMap2D
 * sin tocar la presencia, el chat, las ventas ni el tablero:
 * las props ya dicen quién está en cada sala y hacia dónde camina.
 */
export function OfficeMap(props: OfficeMapProps) {
  return <OfficeMap2D {...props} />;
}
