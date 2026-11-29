export const MAP_W = 1120;
export const MAP_H = 690;

export const ROOM_IDS = [
  "universidad",
  "contrataciones",
  "marketing",
  "sala",
  "ve-tech",
  "aseguradores",
  "ventas",
  "posventa",
  "finanzas",
  "auditoria",
] as const;

export type RoomId = (typeof ROOM_IDS)[number];

export type Point = { x: number; y: number };

export type RoomGeometry = {
  id: RoomId | "elite";
  x: number;
  y: number;
  w: number;
  h: number;
  walkable: boolean;
  name: string;
  subtitle: string;
  align: "left" | "center";
};

export const GEOMETRY: Record<RoomId | "elite", RoomGeometry> = {
  elite: {
    id: "elite",
    x: 400,
    y: 18,
    w: 340,
    h: 74,
    walkable: false,
    name: "VISIONARY ELITE",
    subtitle: "Oficina virtual",
    align: "center",
  },
  "ve-tech": {
    id: "ve-tech",
    x: 912,
    y: 18,
    w: 188,
    h: 82,
    walkable: true,
    name: "VE Tech",
    subtitle: "Sistemas · bots · soporte",
    align: "left",
  },
  universidad: {
    id: "universidad",
    x: 16,
    y: 118,
    w: 300,
    h: 108,
    walkable: true,
    name: "Universidad Visionary",
    subtitle: "Someter · vender · licencias · Cranwell",
    align: "left",
  },
  aseguradores: {
    id: "aseguradores",
    x: 912,
    y: 116,
    w: 188,
    h: 96,
    walkable: true,
    name: "Aseguradores",
    subtitle: "Carriers",
    align: "left",
  },
  contrataciones: {
    id: "contrataciones",
    x: 16,
    y: 242,
    w: 300,
    h: 112,
    walkable: true,
    name: "Contrataciones",
    subtitle: "Contratos · códigos",
    align: "left",
  },
  sala: {
    id: "sala",
    x: 392,
    y: 150,
    w: 440,
    h: 268,
    walkable: true,
    name: "Sala de vendedores",
    subtitle: "Escritorios del equipo",
    align: "center",
  },
  ventas: {
    id: "ventas",
    x: 912,
    y: 228,
    w: 188,
    h: 100,
    walkable: true,
    name: "Ventas",
    subtitle: "Proceso · cierre",
    align: "left",
  },
  marketing: {
    id: "marketing",
    x: 16,
    y: 370,
    w: 300,
    h: 108,
    walkable: true,
    name: "Marketing",
    subtitle: "Canva · creativo",
    align: "left",
  },
  posventa: {
    id: "posventa",
    x: 912,
    y: 344,
    w: 188,
    h: 104,
    walkable: true,
    name: "Pos-venta",
    subtitle: "Retención",
    align: "left",
  },
  finanzas: {
    id: "finanzas",
    x: 392,
    y: 500,
    w: 210,
    h: 112,
    walkable: true,
    name: "Finanzas",
    subtitle: "Cobros · comisiones",
    align: "left",
  },
  auditoria: {
    id: "auditoria",
    x: 622,
    y: 500,
    w: 210,
    h: 112,
    walkable: true,
    name: "Auditoría",
    subtitle: "Revisión · control",
    align: "left",
  },
};

export const SALA_SLOTS: Point[] = [
  { x: 110, y: 120 },
  { x: 190, y: 120 },
  { x: 330, y: 112 },
  { x: 110, y: 205 },
  { x: 200, y: 205 },
  { x: 325, y: 198 },
];

const LANE_L = 348;
const LANE_R = 868;
const LANE_TOP = 112;
const LANE_BOTTOM = 468;

type Side = "left" | "right" | "bottom" | "center";

const SIDE: Record<RoomId, Side> = {
  universidad: "left",
  contrataciones: "left",
  marketing: "left",
  "ve-tech": "right",
  aseguradores: "right",
  ventas: "right",
  posventa: "right",
  finanzas: "bottom",
  auditoria: "bottom",
  sala: "center",
};

export function isRoomId(value: string): value is RoomId {
  return (ROOM_IDS as readonly string[]).includes(value);
}

export function roomMeta(id: string) {
  if (id in GEOMETRY) return GEOMETRY[id as RoomId | "elite"];
  return null;
}

function doorOf(room: RoomId): Point {
  const g = GEOMETRY[room];
  const side = SIDE[room];
  if (side === "left") return { x: g.x + g.w, y: g.y + g.h / 2 };
  if (side === "right") return { x: g.x, y: g.y + g.h / 2 };
  if (side === "bottom") return { x: g.x + g.w / 2, y: g.y };
  return { x: g.x + g.w / 2, y: g.y + g.h / 2 };
}

function salaDoor(towards: RoomId): Point {
  const side = SIDE[towards];
  const sala = GEOMETRY.sala;
  if (side === "left") return { x: sala.x, y: sala.y + sala.h / 2 };
  if (side === "right") return { x: sala.x + sala.w, y: sala.y + sala.h / 2 };
  return { x: sala.x + sala.w / 2, y: sala.y + sala.h };
}

export function standPosition(roomId: RoomId, index: number, total: number): Point {
  const g = GEOMETRY[roomId];
  if (roomId === "sala") {
    const slot = SALA_SLOTS[index % SALA_SLOTS.length];
    return { x: g.x + slot.x, y: g.y + slot.y };
  }
  const y = g.y + g.h - 36;
  const left = g.x + 28;
  const right = g.x + g.w - 28;
  if (total <= 1) return { x: (left + right) / 2, y };
  const t = index / Math.max(total - 1, 1);
  return { x: left + (right - left) * t, y };
}

function dedupe(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const point of points) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(prev.x - point.x, prev.y - point.y) > 1) out.push(point);
  }
  return out;
}

function spineTo(room: RoomId): Point[] {
  const door = doorOf(room);
  const side = SIDE[room];
  if (side === "left") return [{ x: LANE_L, y: door.y }, door];
  if (side === "right") return [{ x: LANE_R, y: door.y }, door];
  return [{ x: door.x, y: LANE_BOTTOM }, door];
}

function spineFrom(room: RoomId): Point[] {
  const door = doorOf(room);
  const side = SIDE[room];
  if (side === "left") return [door, { x: LANE_L, y: door.y }];
  if (side === "right") return [door, { x: LANE_R, y: door.y }];
  return [door, { x: door.x, y: LANE_BOTTOM }];
}

/** Puertas y pasillos entre dos salas. No incluye el puesto del avatar. */
export function routeDoors(fromRoom: RoomId, toRoom: RoomId): Point[] {
  if (fromRoom === toRoom) return [doorOf(fromRoom)];
  if (fromRoom === "sala") {
    return dedupe([salaDoor(toRoom), ...spineTo(toRoom)]);
  }
  if (toRoom === "sala") {
    return dedupe([...spineFrom(fromRoom), salaDoor(fromRoom)]);
  }

  const a = SIDE[fromRoom];
  const b = SIDE[toRoom];
  const fromDoor = doorOf(fromRoom);
  const toDoor = doorOf(toRoom);
  const points: Point[] = [fromDoor];

  if (a === "left") points.push({ x: LANE_L, y: fromDoor.y });
  else if (a === "right") points.push({ x: LANE_R, y: fromDoor.y });
  else points.push({ x: fromDoor.x, y: LANE_BOTTOM });

  if (a === b && a === "left") {
    points.push({ x: LANE_L, y: toDoor.y }, toDoor);
    return dedupe(points);
  }
  if (a === b && a === "right") {
    points.push({ x: LANE_R, y: toDoor.y }, toDoor);
    return dedupe(points);
  }
  if (a === b && a === "bottom") {
    points.push({ x: toDoor.x, y: LANE_BOTTOM }, toDoor);
    return dedupe(points);
  }

  if (a === "left" && b === "right") {
    points.push(
      { x: LANE_L, y: LANE_TOP },
      { x: LANE_R, y: LANE_TOP },
      { x: LANE_R, y: toDoor.y },
      toDoor,
    );
    return dedupe(points);
  }
  if (a === "right" && b === "left") {
    points.push(
      { x: LANE_R, y: LANE_TOP },
      { x: LANE_L, y: LANE_TOP },
      { x: LANE_L, y: toDoor.y },
      toDoor,
    );
    return dedupe(points);
  }
  if (a === "left" && b === "bottom") {
    points.push({ x: LANE_L, y: LANE_BOTTOM }, { x: toDoor.x, y: LANE_BOTTOM }, toDoor);
    return dedupe(points);
  }
  if (a === "bottom" && b === "left") {
    points.push({ x: LANE_L, y: LANE_BOTTOM }, { x: LANE_L, y: toDoor.y }, toDoor);
    return dedupe(points);
  }
  if (a === "right" && b === "bottom") {
    points.push({ x: LANE_R, y: LANE_BOTTOM }, { x: toDoor.x, y: LANE_BOTTOM }, toDoor);
    return dedupe(points);
  }
  points.push({ x: LANE_R, y: LANE_BOTTOM }, { x: LANE_R, y: toDoor.y }, toDoor);
  return dedupe(points);
}

export function buildRoute(fromRoom: RoomId, toRoom: RoomId, fromPoint: Point, toPoint: Point): Point[] {
  if (fromRoom === toRoom) return dedupe([fromPoint, toPoint]);
  return dedupe([fromPoint, ...routeDoors(fromRoom, toRoom), toPoint]);
}

export function pathLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

export function durationFromPoints(points: Point[]): number {
  const ms = (pathLength(points) / 150) * 1000;
  return Math.round(Math.min(9000, Math.max(2600, ms)));
}

export function travelMs(fromRoom: RoomId, toRoom: RoomId): number {
  if (fromRoom === toRoom) return 900;
  return durationFromPoints(routeDoors(fromRoom, toRoom));
}

export function pointAlong(points: Point[], t: number): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1 || t <= 0) return points[0];
  if (t >= 1) return points[points.length - 1];
  const total = pathLength(points);
  let remain = t * total;
  for (let i = 1; i < points.length; i++) {
    const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (remain <= length || i === points.length - 1) {
      const k = length === 0 ? 0 : remain / length;
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * k,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * k,
      };
    }
    remain -= length;
  }
  return points[points.length - 1];
}

export function moveProgress(startedAtMs: number | null, durationMs: number, nowMs: number): number {
  if (!startedAtMs || durationMs <= 0) return 1;
  return Math.min(1, Math.max(0, (nowMs - startedAtMs) / durationMs));
}

export const TOUR_ROOMS: RoomId[] = [
  "sala",
  "contrataciones",
  "universidad",
  "marketing",
  "finanzas",
  "auditoria",
  "posventa",
  "ventas",
  "aseguradores",
  "ve-tech",
  "sala",
];

const TOPIC_WORDS: { roomId: RoomId; words: string[] }[] = [
  {
    roomId: "universidad",
    words: ["licencia", "licencias", "capacit", "curso", "entren", "cranwell", "universidad", "examen", "certific", "imo", "academia", "aprender"],
  },
  {
    roomId: "contrataciones",
    words: ["contrato", "contratos", "codigo", "codigos", "contratacion", "contrataciones", "alta de agente", "visa", "visas"],
  },
  {
    roomId: "marketing",
    words: ["canva", "marketing", "folleto", "creativo", "publicidad", "diseno", "redes", "plantilla"],
  },
  {
    roomId: "ve-tech",
    words: ["soporte", "bot", "bots", "sistema", "sistemas", "tecnico", "contrasena", "plataforma", "ve tech", "acceso"],
  },
  {
    roomId: "aseguradores",
    words: [
      "carrier",
      "carriers",
      "asegurador",
      "aseguradores",
      "national life",
      "f&g",
      "americo",
      "amicable",
      "occidental",
      "ethos",
      "corebridge",
      "mutual of omaha",
      "transamerica",
      "suscripcion",
    ],
  },
  {
    roomId: "ventas",
    words: ["cierre", "cerrar", "solicitud", "objecion", "cotiz", "proceso de venta", "ventas", "vender"],
  },
  {
    roomId: "posventa",
    words: ["retencion", "posventa", "pos-venta", "cancel", "conservar", "beneficiario"],
  },
  {
    roomId: "finanzas",
    words: ["comision", "comisiones", "cobro", "cobros", "pago", "pagos", "finanzas", "bono", "bonos", "porcentaje", "porcentajes"],
  },
  {
    roomId: "auditoria",
    words: ["auditor", "auditoria", "expediente", "cumplimiento", "compliance", "revision", "tarea administrativa", "tareas admin", "administrativ"],
  },
];

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function includesTerm(text: string, term: string): boolean {
  if (term.length <= 3) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(text);
  }
  return text.includes(term);
}

export function classifyRoom(text: string): { roomId: RoomId | null; score: number } {
  const norm = normalizeText(text);
  let best: { roomId: RoomId | null; score: number } = { roomId: null, score: 0 };
  for (const topic of TOPIC_WORDS) {
    let score = 0;
    for (const word of topic.words) {
      if (includesTerm(norm, word)) score += word.length > 8 ? 2 : 1;
    }
    if (score > best.score) best = { roomId: topic.roomId, score };
  }
  return best;
}
