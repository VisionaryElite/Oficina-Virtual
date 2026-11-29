const base = process.env.BASE_URL || "http://localhost:3000";

function jar() {
  const cookies = new Map();
  return {
    store(response) {
      const list = typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [response.headers.get("set-cookie")].filter(Boolean);
      for (const raw of list) {
        const part = raw.split(";")[0];
        const index = part.indexOf("=");
        cookies.set(part.slice(0, index), part.slice(index + 1));
      }
    },
    header() {
      return [...cookies.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
    },
  };
}

async function request(cookie, path, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      cookie: cookie.header(),
      ...(options.headers || {}),
    },
  });
  cookie.store(response);
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text.slice(0, 200);
  }
  if (!response.ok) {
    throw new Error(`${options.method || "GET"} ${path} -> ${response.status} ${JSON.stringify(data)}`);
  }
  return data;
}

async function login(email, password) {
  const cookie = jar();
  const data = await request(cookie, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!data.user?.id) throw new Error("Login sin usuario");
  return { cookie, user: data.user };
}

const admin = await login("admin@visionaryelite.com", "Admin1234!");
const agent = await login("agente@visionaryelite.com", "Agente1234!");

await request(admin.cookie, "/api/presencia/latido", { method: "POST" });
await request(agent.cookie, "/api/presencia/latido", { method: "POST" });

const moved = await request(agent.cookie, "/api/presencia/mover", {
  method: "POST",
  body: JSON.stringify({ roomId: "contrataciones" }),
});
const agentPresence = moved.agents.find((item) => item.id === agent.user.id);
if (!agentPresence || agentPresence.targetRoomId !== "contrataciones") {
  throw new Error("El agente no caminó a Contrataciones");
}
if (!moved.agents.some((item) => item.id === admin.user.id)) {
  throw new Error("El administrador no aparece en el mapa");
}

const known = await request(agent.cookie, "/api/chat", {
  method: "POST",
  body: JSON.stringify({ text: "¿Cómo funciona la licencia de seguros de vida?" }),
});
if (known.question.status !== "answered" || !/licencia/i.test(known.question.answer)) {
  throw new Error("Visionario no respondió la guía de licencia: " + JSON.stringify(known.question));
}
if (known.question.roomId !== "universidad") {
  throw new Error("La pregunta de licencia no fue a Universidad");
}

const blocked = await request(agent.cookie, "/api/chat", {
  method: "POST",
  body: JSON.stringify({ text: "¿Cuál es el porcentaje de comisión del primer año?" }),
});
if (blocked.question.status !== "blocked") {
  throw new Error("La pregunta prohibida no se bloqueó");
}

const escalated = await request(agent.cookie, "/api/chat", {
  method: "POST",
  body: JSON.stringify({ text: "¿El recordatorio automático de citas ya está activo para el equipo?" }),
});
if (escalated.question.status !== "escalated") {
  throw new Error("La pregunta desconocida no se escaló: " + escalated.question.status + " " + escalated.question.answer);
}

const inbox = await request(admin.cookie, "/api/admin/preguntas?estado=escalated");
if (!inbox.questions.some((item) => item.id === escalated.question.id)) {
  throw new Error("La pregunta escalada no llegó a la bandeja");
}

await request(admin.cookie, `/api/admin/preguntas/${escalated.question.id}`, {
  method: "PATCH",
  body: JSON.stringify({
    adminReply: "Todavía no. VE Tech lo avisará cuando el recordatorio esté disponible para todos.",
    saveToKb: true,
  }),
});

const thread = await request(agent.cookie, "/api/chat");
const answered = thread.questions.find((item) => item.id === escalated.question.id);
if (!answered?.adminReply.includes("VE Tech")) {
  throw new Error("El agente no recibió la respuesta de dirección");
}

const sale = await request(agent.cookie, "/api/ventas", {
  method: "POST",
  body: JSON.stringify({
    clientName: "Familia demo Ruiz",
    carrier: "Ethos",
    product: "Vida a término",
    note: "Prueba",
  }),
});
if (sale.banner?.kind !== "venta" && sale.banner?.kind !== "camino") {
  throw new Error("La venta no se anunció: " + JSON.stringify(sale.banner));
}

const today = new Date().toISOString().slice(0, 10);
const summary = await request(admin.cookie, `/api/admin/resumen?desde=${today}&hasta=${today}`);
const row = summary.agentes.find((item) => item.email === "agente@visionaryelite.com");
if (!row || row.ventas < 1 || row.preguntas < 1) {
  throw new Error("El tablero no muestra la actividad: " + JSON.stringify(row));
}

const created = await request(admin.cookie, "/api/admin/agentes", {
  method: "POST",
  body: JSON.stringify({
    name: "Prueba temporal",
    email: "temporal@visionaryelite.com",
    password: "Temporal123!",
    role: "agente",
    departmentId: "marketing",
  }),
});
if (!created.agent?.id) throw new Error("No se pudo crear un agente desde el tablero");
await request(admin.cookie, `/api/admin/agentes/${created.agent.id}`, {
  method: "PATCH",
  body: JSON.stringify({ active: false }),
});

console.log("Humo OK");
console.log("agentes en mapa:", moved.agents.map((item) => item.name).join(", "));
console.log("banner venta:", sale.banner?.title, "—", sale.banner?.message);
console.log("tablero:", JSON.stringify(summary.totales));
