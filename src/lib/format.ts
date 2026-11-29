export function formatWhen(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatMinutes(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  if (hours <= 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

export function todayInputValue(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function daysAgoInputValue(days: number, date = new Date()): string {
  const copy = new Date(date.getTime() - days * 24 * 60 * 60 * 1000);
  return copy.toISOString().slice(0, 10);
}

export function parseDateRange(desde?: string | null, hasta?: string | null) {
  const end = hasta && /^\d{4}-\d{2}-\d{2}$/.test(hasta) ? new Date(`${hasta}T23:59:59.999Z`) : new Date();
  const start =
    desde && /^\d{4}-\d{2}-\d{2}$/.test(desde)
      ? new Date(`${desde}T00:00:00.000Z`)
      : new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
  start.setUTCHours(0, 0, 0, 0);
  if (!hasta) end.setUTCHours(23, 59, 59, 999);
  return { start, end };
}
