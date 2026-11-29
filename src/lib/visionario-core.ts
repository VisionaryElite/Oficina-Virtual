import { roomForCategory } from "@/lib/kb-categories";
import { classifyRoom, isRoomId, normalizeText, type RoomId } from "@/lib/office-layout";

export type RuleLike = {
  kind: string;
  text: string;
  patterns: string;
  active?: boolean;
};

export type EntryLike = {
  title: string;
  category: string;
  content: string;
  keywords: string;
  links?: string;
};

export type AnswerCard = {
  resumen: string;
  pasos: string[];
  enlaces: { etiqueta: string; url: string }[];
  sala: string;
  responsable: string;
};

export type RankedEntry<T> = { entry: T; score: number; strong: number; bodyHits: number };

const REFUSAL =
  "No puedo responder eso dentro de las reglas de Visionario. Puedo explicar procesos generales de la oficina, sin asesoría personalizada, sin promesas de emisión y sin cifras de pago.";

export const ESCALATION_MESSAGE =
  "No tengo esa información en la base de conocimiento. Escalé tu pregunta al equipo: quedará en Preguntas pendientes y verás la respuesta aquí cuando dirección la escriba.";

export function refusalMessage() {
  return REFUSAL;
}

export function patternList(patterns: string): string[] {
  return patterns
    .split(",")
    .map((part) => normalizeText(part.trim()))
    .filter((part) => part.length >= 3);
}

export function textHitsPatterns(text: string, patterns: string): boolean {
  const norm = normalizeText(text);
  return patternList(patterns).some((pattern) => norm.includes(pattern));
}

export function prohibitedHit(text: string, rules: RuleLike[]): RuleLike | null {
  for (const rule of rules) {
    if (rule.active === false) continue;
    if (rule.kind !== "prohibido") continue;
    if (textHitsPatterns(text, rule.patterns)) return rule;
  }
  return null;
}

/** Red de seguridad sobre la respuesta, independiente de cómo esté escrita la regla. */
export function answerLooksUnsafe(text: string): boolean {
  const norm = normalizeText(text);
  if (/\d+\s*%/.test(text)) return true;
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(text)) return true;
  if (/garanti\w*/.test(norm) && /aprob/.test(norm)) return true;
  if (/comision[^.]{0,30}\d+/.test(norm)) return true;
  if (/prima[^.]{0,20}\$\s*\d+/.test(norm) || /\$\s*\d+/.test(text)) return true;
  return false;
}

export function rankEntries<T extends EntryLike>(question: string, entries: T[]): RankedEntry<T>[] {
  const norm = normalizeText(question);
  const stop = new Set(["para", "como", "esta", "este", "esto", "donde", "cuando", "porque", "sobre", "entre", "desde", "hasta", "tiene", "puede", "tambien", "despues", "antes"]);
  const tokens = Array.from(
    new Set(norm.split(/[^a-z0-9&]+/).filter((token) => token.length >= 5 && !stop.has(token))),
  );
  return entries
    .map((entry) => {
      const hayTitle = normalizeText(entry.title);
      const hayKeywords = normalizeText(entry.keywords);
      const hayBody = normalizeText(entry.content);
      let strong = 0;
      let bodyHits = 0;
      for (const token of tokens) {
        if (hayKeywords.includes(token) || (token.length >= 8 && hayTitle.includes(token))) strong += 1;
        else if (hayBody.includes(token) || hayTitle.includes(token)) bodyHits += 1;
      }
      const category = classifyRoom(question).roomId;
      const entryRoom = roomForCategory(entry.category);
      const score = strong * 4 + bodyHits + (category && entryRoom === category ? 1 : 0);
      return { entry, score, strong, bodyHits };
    })
    .filter((row) => row.strong > 0 || row.bodyHits > 0)
    .sort((a, b) => b.score - a.score);
}

export function bestEntry<T extends EntryLike>(question: string, entries: T[]): RankedEntry<T> | null {
  const ranked = rankEntries(question, entries);
  const top = ranked[0];
  if (!top || (top.strong < 1 && top.bodyHits < 2)) return null;
  return top;
}

export function formatKnowledgeAnswer(entry: EntryLike): string {
  return `${entry.content.trim()}\n\nFuente: ${entry.title}.`;
}

export function parseResourceLinks(raw: string): { etiqueta: string; url: string }[] {
  const links: { etiqueta: string; url: string }[] = [];
  for (const line of raw.split(/\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const pieces = trimmed.split("|").map((part) => part.trim());
    const url = pieces.length > 1 ? pieces[1] : pieces[0];
    const etiqueta = pieces.length > 1 ? pieces[0] : "Recurso";
    if (!/^https?:\/\//i.test(url)) continue;
    links.push({ etiqueta: etiqueta || "Recurso", url });
  }
  return links;
}

export function cardFromGuide(entry: EntryLike, sala: string, responsable: string): AnswerCard {
  const lines = entry.content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const pasos = lines.filter((line) => /^\d+[\.\)]\s/.test(line)).map((line) => line.replace(/^\d+[\.\)]\s*/, ""));
  const resumen = lines.filter((line) => !/^\d+[\.\)]\s/.test(line)).join(" ");
  return {
    resumen: resumen || entry.content.trim(),
    pasos,
    enlaces: parseResourceLinks(entry.links ?? ""),
    sala,
    responsable: responsable.trim() || "Por asignar",
  };
}

export function cardFromText(resumen: string, sala: string, responsable: string, enlaces: { etiqueta: string; url: string }[] = []): AnswerCard {
  return { resumen, pasos: [], enlaces, sala, responsable };
}

export function parseLlmJson(raw: string): { respuesta: string; escalar: boolean } | null {
  const trimmed = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(trimmed) as { respuesta?: unknown; escalar?: unknown };
    if (typeof parsed.respuesta !== "string") return null;
    return { respuesta: parsed.respuesta.trim(), escalar: Boolean(parsed.escalar) };
  } catch {
    return null;
  }
}

export function keywordsFromQuestion(text: string): string {
  const tokens = normalizeText(text)
    .split(/[^a-z0-9&]+/)
    .filter((token) => token.length >= 5);
  return Array.from(new Set(tokens)).slice(0, 8).join(", ");
}

export function asksForStaff(text: string): boolean {
  return /quien|responsable|encargad|persona de|a cargo/.test(normalizeText(text));
}

export function staffAnswer(
  question: string,
  departments: { id: string; name: string; subtitle: string; staffName: string }[],
): string | null {
  if (!asksForStaff(question)) return null;
  const classified = classifyRoom(question);
  const target = classified.roomId
    ? departments.find((department) => department.id === classified.roomId)
    : null;
  if (target) {
    const who = target.staffName?.trim() ?? "";
    if (!who || who.toLowerCase() === "por asignar") {
      return `${target.name} (${target.subtitle}) todavía no tiene una persona asignada. Dirección puede elegirla en Departamentos.`;
    }
    return `${target.name} (${target.subtitle}) está a cargo de ${who}. Puedes ir a esa sala desde el mapa.`;
  }
  const lines = departments
    .filter((department) => department.staffName.trim())
    .map((department) => `${department.name}: ${department.staffName}`);
  if (!lines.length) return null;
  return `Así está asignada la oficina ahora mismo:\n${lines.join("\n")}`;
}

export function buildSystemPrompt(rules: RuleLike[]): string {
  const allowed = rules.filter((rule) => rule.kind === "permitido" && rule.active !== false);
  const blocked = rules.filter((rule) => rule.kind === "prohibido" && rule.active !== false);
  return [
    "Eres Visionario, el asistente interno de la oficina virtual de Visionary Elite.",
    "Visionary Elite es un equipo de ventas de seguros de vida que opera bajo Family First Life como IMO.",
    "Hablas siempre en español, con frases cortas y un tono de compañero de equipo.",
    "",
    "PUEDES:",
    ...(allowed.length ? allowed.map((rule) => `- ${rule.text}`) : ["- Explicar procesos generales que estén en la base."]),
    "",
    "NO PUEDES:",
    ...(blocked.length
      ? blocked.map((rule) => `- ${rule.text}`)
      : ["- Inventar cifras, prometer emisiones ni dar asesoría legal o fiscal."]),
    "",
    "Usa solo la base de conocimiento y la lista de responsables que vienen en el mensaje.",
    "Si el dato no está ahí, responde con escalar=true y una respuesta vacía.",
    "Si la pregunta pide un porcentaje de comisión, no lo calcules ni lo cites: responde con escalar=true.",
    "No inventes porcentajes, primas, comisiones, números de póliza ni datos de clientes.",
    "La compensación de Family First Life no es la cifra que muestra el carrier.",
    'Responde únicamente JSON con esta forma: {"respuesta":"...","escalar":false}',
  ].join("\n");
}

export function topicLabel(roomId: RoomId | null, rooms: { id: string; name: string }[]): string {
  if (!roomId) return "General";
  return rooms.find((room) => room.id === roomId)?.name ?? roomId;
}

export { classifyRoom };
