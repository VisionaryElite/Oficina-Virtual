import type { RoomId } from "@/lib/office-layout";
import { isRoomId, normalizeText } from "@/lib/office-layout";

export type KnowledgeCategory = {
  id: string;
  label: string;
  roomId: RoomId;
  hint: string;
};

/** Categorías del cerebro administrativo, más las salas que ya existían. */
export const KNOWLEDGE_CATEGORIES: KnowledgeCategory[] = [
  { id: "licencias", label: "Licencias", roomId: "universidad", hint: "Universidad Visionary" },
  { id: "academia", label: "Academia", roomId: "universidad", hint: "Universidad Visionary" },
  { id: "contratos", label: "Contratos", roomId: "contrataciones", hint: "Contrataciones" },
  { id: "visa", label: "Visa", roomId: "contrataciones", hint: "Contrataciones" },
  { id: "bonos", label: "Bonos", roomId: "finanzas", hint: "Finanzas" },
  { id: "porcentajes", label: "Porcentajes de comisión", roomId: "finanzas", hint: "Finanzas · se escala, no se responde" },
  { id: "tareas", label: "Tareas administrativas", roomId: "auditoria", hint: "Auditoría" },
  { id: "marketing", label: "Marketing", roomId: "marketing", hint: "Marketing" },
  { id: "ventas", label: "Ventas", roomId: "ventas", hint: "Ventas" },
  { id: "aseguradores", label: "Aseguradores", roomId: "aseguradores", hint: "Aseguradores" },
  { id: "posventa", label: "Pos-venta", roomId: "posventa", hint: "Pos-venta" },
  { id: "ve-tech", label: "VE Tech", roomId: "ve-tech", hint: "VE Tech" },
  { id: "sala", label: "Sala de vendedores", roomId: "sala", hint: "Sala de vendedores" },
  { id: "finanzas", label: "Finanzas", roomId: "finanzas", hint: "Finanzas" },
  { id: "auditoria", label: "Auditoría", roomId: "auditoria", hint: "Auditoría" },
  { id: "general", label: "General", roomId: "sala", hint: "Sin sala fija" },
];

const BY_ID = new Map(KNOWLEDGE_CATEGORIES.map((category) => [category.id, category]));
const BY_LABEL = new Map(KNOWLEDGE_CATEGORIES.map((category) => [normalizeText(category.label), category]));
const ALIASES: Record<string, string> = {
  universidad: "licencias",
  "universidad visionary": "licencias",
  contrataciones: "contratos",
  "tareas admin": "tareas",
  "sala de vendedores": "sala",
  "ve tech": "ve-tech",
  "pos-venta": "posventa",
  "pos venta": "posventa",
};

export function isKnowledgeCategory(value: string): boolean {
  return categoryById(value) !== null || isRoomId(value);
}

export function categoryById(value: string): KnowledgeCategory | null {
  const direct = BY_ID.get(value);
  if (direct) return direct;
  const normalized = normalizeText(value);
  const alias = ALIASES[normalized];
  if (alias) return BY_ID.get(alias) ?? null;
  return BY_LABEL.get(normalized) ?? null;
}

export function roomForCategory(value: string): RoomId | null {
  if (isRoomId(value)) return value;
  return categoryById(value)?.roomId ?? null;
}

export function categoryLabel(value: string): string {
  return categoryById(value)?.label ?? value;
}

export const COMMISSION_ESCALATION_MESSAGE =
  "Esta pregunta es sobre un porcentaje de comisión, y no la contesto yo. Lo que muestra el carrier no es la compensación de Family First Life, así que se la dejé a dirección. Te van a responder en persona por aquí.";

/** Preguntas de porcentaje o de “cuánto gano”. No se responden: se escalan. */
export function asksCommissionPercentage(text: string): boolean {
  const norm = normalizeText(text);
  if (/porcentaje/.test(norm) && /comision|bono|pago|gano|ganar|carrier|ffl|family first/.test(norm)) return true;
  if (/porcentajes? de comision|% de comision|comision del primer|cuanto (me )?gano|cuanto pagan|cuanto es la comision|cuanto me pagan/.test(norm)) {
    return true;
  }
  if (/comision/.test(norm) && (/%/.test(text) || /porcentaje|cuanto|override|spread|primer ano/.test(norm))) return true;
  if (/\d+\s*%/.test(text) && /comision|bono|pago|gano/.test(norm)) return true;
  if (/que porcentaje|cual es el porcentaje|los porcentajes/.test(norm)) return true;
  return false;
}

export type ImportedEntry = {
  title: string;
  category: string;
  keywords: string;
  content: string;
  links: string;
};

export function parseKnowledgeImport(raw: string): { entries: ImportedEntry[]; errors: string[] } {
  const errors: string[] = [];
  const entries: ImportedEntry[] = [];
  const text = raw.replace(/\r\n/g, "\n").trim();
  if (!text) return { entries, errors: ["Pega al menos una guía."] };

  if (/^#{1,2} /m.test(text)) {
    let category = "general";
    let title = "";
    let keywords = "";
    let links: string[] = [];
    let body: string[] = [];
    const flush = () => {
      if (!title && body.join("").trim() === "" && !keywords) return;
      if (title.length < 3) {
        errors.push("Falta el título de una guía (línea ##).");
        return;
      }
      const content = body.join("\n").trim();
      if (content.length < 10) {
        errors.push(`«${title}» necesita más texto.`);
        return;
      }
      entries.push({
        title: title.slice(0, 120),
        category,
        keywords: keywords.slice(0, 300),
        content: content.slice(0, 4000),
        links: links.join("\n").slice(0, 1000),
      });
    };
    for (const line of text.split("\n")) {
      const categoryLine = line.match(/^# (?!#)(.+)$/);
      const titleLine = line.match(/^## (.+)$/);
      const words = line.match(/^(?:palabras|keywords)\s*:\s*(.+)$/i);
      if (categoryLine) {
        flush();
        title = "";
        keywords = "";
        links = [];
        body = [];
        const found = categoryById(categoryLine[1].trim());
        if (!found) errors.push(`No conozco la categoría «${categoryLine[1].trim()}».`);
        else category = found.id;
      } else if (titleLine) {
        flush();
        title = titleLine[1].trim();
        keywords = "";
        links = [];
        body = [];
      } else if (words && title) keywords = words[1].trim();
      else if (/^enlace\s*:/i.test(line) && title) links.push(line.replace(/^enlace\s*:\s*/i, "").trim());
      else body.push(line);
    }
    flush();
    if (!entries.length && errors.length === 0) errors.push("Agrega cada guía con una línea que empiece por ## y el título.");
    return { entries, errors };
  }

  const blocks = text.split(/\n---\n/);
  blocks.forEach((block, index) => {
    const parsed = parseLabeledBlock(block);
    if ("error" in parsed) errors.push(`Bloque ${index + 1}: ${parsed.error}`);
    else entries.push(parsed.entry);
  });
  return { entries, errors };
}

function parseLabeledBlock(block: string): { entry: ImportedEntry } | { error: string } {
  const categoryLine = block.match(/categor[ií]a\s*:\s*(.+)/i);
  const titleLine = block.match(/t[ií]tulo\s*:\s*(.+)/i);
  const wordsLine = block.match(/palabras\s*:\s*(.+)/i);
  if (!categoryLine || !titleLine) return { error: "incluye Categoría: y Título:." };
  const found = categoryById(categoryLine[1].trim());
  if (!found) return { error: `categoría desconocida «${categoryLine[1].trim()}».` };
  const content = block
    .replace(/categor[ií]a\s*:.+/i, "")
    .replace(/t[ií]tulo\s*:.+/i, "")
    .replace(/palabras\s*:.+/i, "")
    .trim();
  if (content.length < 10) return { error: "el texto es demasiado corto." };
  const linkLines = [...block.matchAll(/^enlace\s*:\s*(.+)$/gim)].map((match) => match[1].trim());
  return {
    entry: {
      title: titleLine[1].trim().slice(0, 120),
      category: found.id,
      keywords: (wordsLine?.[1] ?? "").trim().slice(0, 300),
      content: content.replace(/^enlace\s*:.+$/gim, "").trim().slice(0, 4000),
      links: linkLines.join("\n").slice(0, 1000),
    },
  };
}

export const PLACEHOLDER_ARTICLES: { title: string; category: string; keywords: string; content: string; links: string }[] = [
  {
    title: "Ejemplo – cómo someter una póliza en Americo",
    category: "aseguradores",
    keywords: "americo, someter, poliza, solicitud, portal",
    links: "Portal de ejemplo | https://ejemplo.invalid/americo-portal",
    content:
      "ejemplo – reemplazar. Para someter una póliza en Americo usa el portal del carrier con tu código de agente y la solicitud del estado del cliente.\n1. Confirma en Contrataciones que tu código de Americo está activo.\n2. Abre el portal del enlace de ejemplo e inicia la solicitud.\n3. Si el portal no deja avanzar, avisa a Aseguradores solo con el nombre del cliente.",
  },
  {
    title: "Ejemplo – reemplazar · Licencias",
    category: "licencias",
    keywords: "licencia, examen, estado",
    links: "Guía de ejemplo | https://ejemplo.invalid/licencias",
    content:
      "ejemplo – reemplazar. Pega aquí el proceso real de licencias de la agencia. Mientras tanto, el orden general es estudiar, presentar el examen del estado y entregar la licencia a Contrataciones. No incluye fechas ni costos.",
  },
  {
    title: "Ejemplo – reemplazar · Academia",
    category: "academia",
    keywords: "academia, cranwell, curso, capacitacion",
    links: "Academia de ejemplo | https://ejemplo.invalid/academia",
    content:
      "ejemplo – reemplazar. Describe cómo entra un agente a la academia y a quién avisa si no puede acceder. Cranwell es la plataforma de capacitación del equipo. No escribas contraseñas en el chat.",
  },
  {
    title: "Ejemplo – reemplazar · Contratos",
    category: "contratos",
    keywords: "contrato, alta, codigo",
    links: "Formulario de ejemplo | https://ejemplo.invalid/contratos",
    content:
      "ejemplo – reemplazar. Describe el alta y qué papeles pide Contrataciones, sin números de contrato ni códigos de otras personas. Cada carrier tiene su propio proceso.",
  },
  {
    title: "Ejemplo – reemplazar · Visa",
    category: "visa",
    keywords: "visa, migracion, permiso",
    links: "Nota de ejemplo | https://ejemplo.invalid/visa",
    content:
      "ejemplo – reemplazar. Indica a qué persona de Contrataciones se le consulta un tema de visa y qué datos no se pegan en el chat. Visionario no da asesoría migratoria.",
  },
  {
    title: "Ejemplo – reemplazar · Bonos",
    category: "bonos",
    keywords: "bono, incentivo",
    links: "Guía de ejemplo | https://ejemplo.invalid/bonos",
    content:
      "ejemplo – reemplazar. Explica cómo se pide un bono y en qué sala, sin cifras. Los montos los confirma dirección.",
  },
  {
    title: "Ejemplo – reemplazar · Porcentajes de comisión",
    category: "porcentajes",
    keywords: "porcentaje, comision",
    links: "",
    content:
      "ejemplo – reemplazar. Nota interna: Visionario no responde estas preguntas. La compensación de Family First Life no es la que muestra el carrier. La pregunta queda en Preguntas pendientes para que dirección conteste en persona.",
  },
  {
    title: "Ejemplo – reemplazar · Tareas administrativas",
    category: "tareas",
    keywords: "tarea, administrativa, pendiente",
    links: "Lista de ejemplo | https://ejemplo.invalid/tareas",
    content:
      "ejemplo – reemplazar. Lista las tareas que el agente puede cerrar solo y cuáles hay que escalar a dirección o a Auditoría.",
  },
];
