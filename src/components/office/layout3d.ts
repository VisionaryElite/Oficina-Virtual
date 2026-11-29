import type { RoomId } from "@/lib/office-layout";

export type V3 = { x: number; y: number; z: number };

export type Seat = {
  index: number;
  desk: V3;
  monitor: V3;
  chair: V3;
  yaw: number;
};

export type FloorPlan = {
  cols: number;
  rows: number;
  seats: Seat[];
  halfW: number;
  halfD: number;
};

export type ZoneBox = {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  stand: V3;
  clickable: boolean;
};

const COL_GAP = 2.2;
const ROW_GAP = 2.9;

export function buildFloor(count: number): FloorPlan {
  const seatsNeeded = Math.max(8, count);
  const cols = seatsNeeded > 40 ? 8 : seatsNeeded > 18 ? 6 : 4;
  const rows = Math.ceil(seatsNeeded / cols);
  const seats: Seat[] = [];
  for (let index = 0; index < cols * rows; index += 1) {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = (col - (cols - 1) / 2) * COL_GAP;
    const z = (row - (rows - 1) / 2) * ROW_GAP;
    const faceNorth = row % 2 === 0;
    const yaw = faceNorth ? 0 : Math.PI;
    const dir = faceNorth ? 1 : -1;
    seats.push({
      index,
      desk: { x, y: 0.74, z },
      monitor: { x, y: 1.05, z: z - dir * 0.26 },
      chair: { x, y: 0, z: z + dir * 0.92 },
      yaw,
    });
  }
  return {
    cols,
    rows,
    seats,
    halfW: (cols * COL_GAP) / 2 + 1.8,
    halfD: (rows * ROW_GAP) / 2 + 1.8,
  };
}

function zone(id: string, x: number, z: number, w: number, d: number, clickable: boolean): ZoneBox {
  return {
    id,
    x,
    z,
    w,
    d,
    stand: { x, y: 0, z: z + d * 0.18 },
    clickable,
  };
}

export function buildZones(floor: FloorPlan): ZoneBox[] {
  const left = -floor.halfW - 3.6;
  const right = floor.halfW + 3.6;
  const span = floor.halfD;
  return [
    zone("universidad", left, -span * 0.78, 5.4, 3.6, true),
    zone("contrataciones", left, -span * 0.08, 5.4, 3.6, true),
    zone("marketing", left, span * 0.62, 5.4, 3.6, true),
    zone("ve-tech", right, -span * 0.9, 5.2, 3.4, true),
    zone("aseguradores", right, -span * 0.28, 5.2, 3.4, true),
    zone("ventas", right, span * 0.28, 5.2, 3.4, true),
    zone("posventa", right, span * 0.86, 5.2, 3.4, true),
    zone("finanzas", -floor.halfW * 0.42, floor.halfD + 3.5, 5.2, 3.5, true),
    zone("auditoria", floor.halfW * 0.42, floor.halfD + 3.5, 5.2, 3.5, true),
    zone("juntas", 0, -floor.halfD - 4.4, 6.2, 4.4, false),
  ];
}

export function anchorFor(roomId: string, seat: Seat | undefined, zones: ZoneBox[]): V3 {
  if (roomId === "sala" && seat) return { ...seat.chair };
  const zoneBox = zones.find((item) => item.id === roomId);
  if (zoneBox) return { ...zoneBox.stand };
  return seat ? { ...seat.chair } : { x: 0, y: 0, z: 0 };
}

function dedupe(points: V3[]): V3[] {
  const out: V3[] = [];
  for (const point of points) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(prev.x - point.x, prev.z - point.z) > 0.2) out.push(point);
  }
  return out;
}

export function routeWalk(from: V3, to: V3, floor: FloorPlan): V3[] {
  const inside = (point: V3) => Math.abs(point.x) <= floor.halfW && Math.abs(point.z) <= floor.halfD;
  if (Math.hypot(from.x - to.x, from.z - to.z) < 0.35) return [from, to];
  if (inside(from) && inside(to)) {
    return dedupe([
      from,
      { x: from.x, y: 0, z: 0 },
      { x: to.x, y: 0, z: 0 },
      to,
    ]);
  }
  const exitX = Math.min(floor.halfW, Math.max(-floor.halfW, from.x));
  const side = Math.abs(to.x) >= Math.abs(to.z) ? Math.sign(to.x || 1) * floor.halfW : exitX;
  const exit = inside(from) ? { x: side, y: 0, z: from.z } : from;
  return dedupe([from, exit, { x: exit.x, y: 0, z: to.z }, to]);
}

export function pointAlong3(points: V3[], t: number, out: V3): V3 {
  if (points.length === 0) {
    out.x = 0;
    out.y = 0;
    out.z = 0;
    return out;
  }
  if (points.length === 1 || t <= 0) {
    out.x = points[0].x;
    out.y = points[0].y;
    out.z = points[0].z;
    return out;
  }
  if (t >= 1) {
    const last = points[points.length - 1];
    out.x = last.x;
    out.y = last.y;
    out.z = last.z;
    return out;
  }
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  let remain = t * total;
  for (let i = 1; i < points.length; i += 1) {
    const length = Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    if (remain <= length || i === points.length - 1) {
      const k = length === 0 ? 0 : remain / length;
      out.x = points[i - 1].x + (points[i].x - points[i - 1].x) * k;
      out.y = 0;
      out.z = points[i - 1].z + (points[i].z - points[i - 1].z) * k;
      return out;
    }
    remain -= length;
  }
  const last = points[points.length - 1];
  out.x = last.x;
  out.y = 0;
  out.z = last.z;
  return out;
}

export function shirtColor(id: string): string {
  const palette = ["#3c7fd0", "#e07a3d", "#2f9e8f", "#d45d79", "#6b7fd7", "#c9a227", "#3e9a5b", "#8d6e63", "#4aa3c7", "#c46b4a"];
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

export function skinColor(id: string): string {
  const palette = ["#f0c7a0", "#e0b08a", "#c68642", "#8d5524", "#f3d2b5"];
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 17 + id.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

export type ZoneId = RoomId | "juntas";
