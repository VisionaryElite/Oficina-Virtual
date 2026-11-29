export const CARRIERS = [
  "National Life",
  "F&G",
  "Americo",
  "American Amicable",
  "Occidental",
  "Ethos",
  "Corebridge",
  "Mutual of Omaha",
  "Transamerica",
] as const;

export const PRODUCTS = [
  "Vida a término",
  "Vida entera",
  "Gastos finales",
  "IUL",
  "Otro",
] as const;

export const QUICK_ACTIONS = [
  {
    id: "capacitacion",
    label: "Pedir capacitación",
    hint: "Universidad Visionary",
    roomId: "universidad",
    detail: "Pidió capacitación.",
  },
  {
    id: "contratos",
    label: "Contratos y códigos",
    hint: "Contrataciones",
    roomId: "contrataciones",
    detail: "Viene por contratos y códigos.",
  },
  {
    id: "marketing",
    label: "Material de marketing",
    hint: "Marketing",
    roomId: "marketing",
    detail: "Pidió material creativo.",
  },
  {
    id: "soporte",
    label: "Problema técnico",
    hint: "VE Tech",
    roomId: "ve-tech",
    detail: "Reportó un tema de sistemas.",
  },
  {
    id: "carrier",
    label: "Consulta de carrier",
    hint: "Aseguradores",
    roomId: "aseguradores",
    detail: "Trae una consulta de carrier.",
  },
  {
    id: "proceso",
    label: "Proceso de cierre",
    hint: "Ventas",
    roomId: "ventas",
    detail: "Revisa el proceso de cierre.",
  },
  {
    id: "retencion",
    label: "Retención de cliente",
    hint: "Pos-venta",
    roomId: "posventa",
    detail: "Trae un caso de retención.",
  },
  {
    id: "comisiones",
    label: "Cobros y comisiones",
    hint: "Finanzas",
    roomId: "finanzas",
    detail: "Consulta cobros y comisiones.",
  },
  {
    id: "auditoria",
    label: "Revisión de expediente",
    hint: "Auditoría",
    roomId: "auditoria",
    detail: "Solicita revisión y control.",
  },
] as const;

export type QuickActionId = (typeof QUICK_ACTIONS)[number]["id"];

export function actionById(id: string) {
  return QUICK_ACTIONS.find((action) => action.id === id) ?? null;
}

export const DEMO_ACCOUNTS = {
  admin: {
    email: "admin@visionaryelite.com",
    password: "Admin1234!",
    name: "Administrador",
  },
  agent: {
    email: "agente@visionaryelite.com",
    password: "Agente1234!",
    name: "Agente de prueba",
  },
} as const;

export const ONLINE_MS = 20_000;
export const SESSION_GAP_MS = 45_000;
export const CELEBRATE_MS = 8_000;
