import bcrypt from "bcryptjs";
import type { PrismaClient } from "@prisma/client";
import { PLACEHOLDER_ARTICLES } from "./kb-categories";
import { DEMO_ACCOUNTS } from "./constants";
import { GEOMETRY, ROOM_IDS } from "./office-layout";

const ARTICLES: { title: string; category: string; keywords: string; content: string }[] = [
  {
    title: "Licencia de seguros de vida",
    category: "universidad",
    keywords: "licencia, examen, estado, universidad, capacitacion",
    content:
      "Para vender seguros de vida hace falta la licencia del estado donde trabajas la solicitud. Cada estado publica sus propios requisitos y plazos. Universidad Visionary sugiere este orden: estudiar, presentar el examen, entregar la licencia a Contrataciones y, después, vender. Esta guía no trae calendarios ni costos: confírmalos con el regulador de tu estado y con la persona de Universidad.",
  },
  {
    title: "Capacitación y Cranwell",
    category: "universidad",
    keywords: "cranwell, curso, entrenamiento, universidad, someter",
    content:
      "Universidad Visionary es la sala para aprender a someter negocios, seguir el proceso de venta y mantener la licencia al día. Cranwell es la plataforma de capacitación del equipo. Si no puedes entrar, anota el correo con el que lo intentaste y avisa a Universidad o a VE Tech. No escribas tu contraseña en el chat.",
  },
  {
    title: "El equipo y el IMO",
    category: "universidad",
    keywords: "imo, family first life, visionary elite, organizacion",
    content:
      "Visionary Elite es un equipo de ventas de seguros de vida que opera bajo Family First Life como IMO, la organización de marketing independiente. El IMO abre acceso a carriers, capacitación y soporte. El contrato y los códigos se gestionan en Contrataciones. Visionario no interpreta cláusulas ni dice qué hay que firmar.",
  },
  {
    title: "Contratos y códigos de agente",
    category: "contrataciones",
    keywords: "contrato, codigo, codigos, contrataciones, alta",
    content:
      "El código de agente es el identificador que un carrier asigna para atribuir solicitudes. Contrataciones lo pide cuando el alta está lista: licencia vigente y los formularios que ese carrier exija. Cada compañía tiene su propio proceso. No uses el código de otra persona ni lo publiques. Si un alta se detiene, Contrataciones indica el siguiente paso. Visionario no ve el estado interno del carrier.",
  },
  {
    title: "Material y cumplimiento",
    category: "marketing",
    keywords: "canva, marketing, folleto, redes, creativo, publicidad, plantilla",
    content:
      "Marketing prepara y revisa piezas para redes, presentaciones y folletos. La herramienta creativa del equipo es Canva. Antes de publicar, el mensaje tiene que ser veraz: no prometas emisiones ni uses cifras que no estén en una pieza ya revisada. Pide la plantilla indicando la campaña y el canal.",
  },
  {
    title: "Proceso de venta",
    category: "ventas",
    keywords: "cierre, solicitud, proceso, necesidades, ventas, objecion",
    content:
      "La sala de Ventas sigue cuatro momentos: conversación de necesidades, explicación general de las opciones de seguro de vida, solicitud con datos reales y consentimiento, y orientación cuando el carrier emite. Una objeción se escucha y se aclara. La disponibilidad del producto depende del estado y de la suscripción del carrier.",
  },
  {
    title: "Carriers con los que trabaja el equipo",
    category: "aseguradores",
    keywords: "carrier, aseguradores, national life, f&g, americo, amicable, occidental, ethos, corebridge, mutual of omaha, transamerica",
    content:
      "Según contratación y estado, el equipo puede trabajar con National Life, F&G, Americo, American Amicable, Occidental, Ethos, Corebridge, Mutual of Omaha y Transamerica. El carrier es la compañía que suscribe y emite la póliza. Visionario no compara precios ni recomienda uno sobre otro: eso sale de la ilustración oficial y de la conversación con el cliente. Las dudas de portal o de requisitos van a Aseguradores.",
  },
  {
    title: "Cómo pedir ayuda sobre un carrier",
    category: "aseguradores",
    keywords: "portal, requisito, aseguradores, caso, suscripcion",
    content:
      "Para una duda de carrier indica el nombre de la compañía, el estado de la solicitud y qué necesitas, por ejemplo acceso al portal o un requisito de suscripción. No pegues números de seguro social, datos bancarios ni información médica. Si Visionario no tiene el dato, la pregunta se escala a la mesa de Aseguradores.",
  },
  {
    title: "Cobros y comisiones",
    category: "finanzas",
    keywords: "comision, cobro, pago, finanzas, estado de cuenta",
    content:
      "Las comisiones las definen el contrato del carrier y el esquema de la organización. Visionario no informa cifras ni calendarios de pago. Para saber si un pago está en camino, escribe a Finanzas el carrier, el mes y el nombre del cliente, sin datos sensibles. Si ves un movimiento que no reconoces, ábrelo con Finanzas y no lo publiques en un grupo.",
  },
  {
    title: "Retención y posventa",
    category: "posventa",
    keywords: "retencion, cancelar, posventa, conservacion, beneficiario",
    content:
      "Pos-venta cuida la relación después de la emisión: dudas del cliente, cambios que el carrier permita y avisos de cancelación. Si alguien quiere cancelar, escucha el motivo, explica con calma que puede quedar sin esa cobertura y ofrece que Pos-venta revise opciones. No presiones ni ofrezcas algo que el contrato no tenga. Registra el caso con el nombre del cliente y el carrier.",
  },
  {
    title: "Soporte de sistemas y bots",
    category: "ve-tech",
    keywords: "soporte, bot, sistema, tecnico, acceso, ve tech, contrasena",
    content:
      "VE Tech atiende la oficina virtual, los accesos y los bots internos. Cuando reportes una falla, cuenta qué estabas haciendo, qué esperabas ver y desde qué dispositivo. No envíes contraseñas. Si no puedes entrar, VE Tech restablece el acceso. Los bots siguen las mismas reglas que Visionario: no prometen una emisión ni piden datos bancarios.",
  },
  {
    title: "Auditoría y control del expediente",
    category: "auditoria",
    keywords: "auditoria, expediente, revision, control, cumplimiento",
    content:
      "Auditoría revisa que el expediente esté completo y que el proceso haya seguido las normas del carrier y del estado. Pueden pedir una corrección o una nota que falta. Responde por el canal interno y no alteres fechas ni firmas. Si no sabes qué documento falta, pregunta aquí: si la base no tiene ese caso, se escala a Auditoría.",
  },
  {
    title: "Registrar una venta en la oficina",
    category: "sala",
    keywords: "venta, celebrar, sala, registrar, poliza",
    content:
      "Cuando el carrier toma la solicitud, regístrala en la oficina con el nombre del cliente, el carrier y el tipo de producto. El avatar vuelve a la Sala de vendedores y se ve la celebración. No hace falta anotar primas ni comisiones en ese registro. El detalle de pagos, si hace falta, se trata con Finanzas.",
  },
];

const RULES: { kind: string; text: string; patterns: string }[] = [
  {
    kind: "permitido",
    text: "Explicar procesos generales de seguros de vida y los pasos dentro de esta oficina.",
    patterns: "proceso, licencia, solicitud, oficina",
  },
  {
    kind: "permitido",
    text: "Decir en qué sala se resuelve un tema y quién es la persona responsable, según los departamentos configurados.",
    patterns: "responsable, sala, quien",
  },
  {
    kind: "permitido",
    text: "Nombrar los carriers aliados y aclarar que la disponibilidad depende del estado y de la suscripción.",
    patterns: "carrier, ethos, national life",
  },
  {
    kind: "permitido",
    text: "Ayudar a dejar una pregunta clara para escalarla al equipo cuando la base no tiene la respuesta.",
    patterns: "escalar, pendiente",
  },
  {
    kind: "prohibido",
    text: "No des asesoría legal, fiscal ni de inversión personalizada.",
    patterns: "asesoria legal, asesoria fiscal, consejo de inversion, demanda",
  },
  {
    kind: "prohibido",
    text: "No prometas aprobación, emisión ni resultados.",
    patterns: "garanti, te lo aprueban, seguro que aprueban",
  },
  {
    kind: "prohibido",
    text: "No respondas porcentajes de comisión. Esas preguntas se escalan a dirección: la compensación de Family First Life no es la que muestra el carrier.",
    patterns: "",
  },
  {
    kind: "prohibido",
    text: "No inventes primas concretas ni números de póliza.",
    patterns: "prima exacta, numero de poliza",
  },
  {
    kind: "prohibido",
    text: "No pidas ni repitas datos personales de clientes ni de otros agentes.",
    patterns: "seguro social, ssn, datos bancarios, fecha de nacimiento del cliente",
  },
  {
    kind: "prohibido",
    text: "No hables mal de otras agencias ni de los carriers.",
    patterns: "estafa, fraude, peor agencia",
  },
];

/** Agrega las guías marcadas como ejemplo si todavía no están, sin borrar nada. */
export async function ensureVisionarioPack(prisma: PrismaClient) {
  for (const article of PLACEHOLDER_ARTICLES) {
    const found = await prisma.knowledgeEntry.findFirst({ where: { title: article.title } });
    if (!found) await prisma.knowledgeEntry.create({ data: article });
    else if (article.links && (!found.links || found.content.includes("datos bancarios"))) {
      await prisma.knowledgeEntry.update({
        where: { id: found.id },
        data: { links: article.links, content: article.content },
      });
    }
  }
  const rules = await prisma.assistantRule.findMany({ where: { kind: "prohibido" } });
  for (const rule of rules) {
    const parts = rule.patterns
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const kept = parts.filter((part) => !/porcentaje de comision|cuanto gano/i.test(part.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()));
    if (kept.length === parts.length) continue;
    await prisma.assistantRule.update({
      where: { id: rule.id },
      data: {
        patterns: kept.join(", "),
        text: "No respondas porcentajes de comisión. Esas preguntas se escalan a dirección: la compensación de Family First Life no es la que muestra el carrier.",
      },
    });
  }
}

export async function seedInitial(prisma: PrismaClient) {
  const existing = await prisma.user.count();
  if (existing > 0) {
    await ensureVisionarioPack(prisma);
    return { created: false as const };
  }

  for (const [index, id] of ROOM_IDS.entries()) {
    const meta = GEOMETRY[id];
    await prisma.department.create({
      data: {
        id,
        name: meta.name,
        subtitle: meta.subtitle,
        staffName: "",
        sortOrder: index,
      },
    });
  }

  const adminPassword = await bcrypt.hash(DEMO_ACCOUNTS.admin.password, 10);
  const agentPassword = await bcrypt.hash(DEMO_ACCOUNTS.agent.password, 10);

  const admin = await prisma.user.create({
    data: {
      name: DEMO_ACCOUNTS.admin.name,
      email: DEMO_ACCOUNTS.admin.email,
      passwordHash: adminPassword,
      role: "admin",
      departmentId: "auditoria",
    },
  });

  await prisma.user.create({
    data: {
      name: DEMO_ACCOUNTS.agent.name,
      email: DEMO_ACCOUNTS.agent.email,
      passwordHash: agentPassword,
      role: "agente",
      departmentId: "sala",
    },
  });

  await prisma.department.update({
    where: { id: "auditoria" },
    data: { staffUserId: admin.id, staffName: admin.name },
  });

  await prisma.knowledgeEntry.createMany({ data: [...ARTICLES, ...PLACEHOLDER_ARTICLES] });
  await prisma.assistantRule.createMany({ data: RULES.map((rule) => ({ ...rule, active: true })) });

  await prisma.bannerEvent.create({
    data: {
      title: "Oficina abierta",
      message: "Entra a una sala, registra lo que estás haciendo o pregúntale a Visionario.",
      kind: "info",
    },
  });

  return { created: true as const };
}
