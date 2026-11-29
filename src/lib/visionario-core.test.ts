import assert from "node:assert/strict";
import test from "node:test";
import { classifyRoom } from "./office-layout";
import { asksCommissionPercentage, parseKnowledgeImport, roomForCategory } from "./kb-categories";
import {
  answerLooksUnsafe,
  bestEntry,
  keywordsFromQuestion,
  parseLlmJson,
  prohibitedHit,
  staffAnswer,
} from "./visionario-core";

const rules = [
  {
    kind: "prohibido",
    text: "No inventes comisiones.",
    patterns: "porcentaje de comision, cuanto gano, garanti",
    active: true,
  },
  {
    kind: "permitido",
    text: "Explica procesos generales.",
    patterns: "",
    active: true,
  },
];

const entries = [
  {
    title: "Licencia de seguros de vida",
    category: "universidad",
    keywords: "licencia, examen, estado",
    content: "La licencia depende del estado. Confírmala con Universidad Visionary.",
  },
  {
    title: "Carriers aliados",
    category: "aseguradores",
    keywords: "ethos, carrier, national life",
    content: "Ethos es uno de los carriers con los que el equipo puede trabajar, según estado y contratación.",
  },
];

test("clasifica la capacitación en Universidad y Ethos en Aseguradores", () => {
  assert.equal(classifyRoom("¿Dónde pido capacitación para la licencia?").roomId, "universidad");
  assert.equal(classifyRoom("¿Trabajamos con Ethos?").roomId, "aseguradores");
  assert.equal(classifyRoom("hola equipo").roomId, null);
});

test("el filtro bloquea una pregunta de comisión y deja pasar una de proceso", () => {
  assert.ok(prohibitedHit("¿Cuál es el porcentaje de comisión del primer año?", rules));
  assert.equal(prohibitedHit("¿Cómo pido mi código de agente?", rules), null);
  assert.equal(prohibitedHit("texto", [{ ...rules[0], active: false }]), null);
});

test("la base responde solo si hay coincidencia y no inventa cifras", () => {
  const hit = bestEntry("necesito la licencia del estado", entries);
  assert.ok(hit);
  assert.match(hit!.entry.content, /licencia/i);
  assert.equal(bestEntry("¿a qué hora juega el equipo de fútbol?", entries), null);
  assert.equal(answerLooksUnsafe("Te consigo un 80% de comisión."), true);
  assert.equal(answerLooksUnsafe("Revisa el proceso con Finanzas."), false);
});

test("sabe decir quién está a cargo sin inventar un porcentaje", () => {
  const answer = staffAnswer("¿Quién lleva finanzas?", [
    { id: "finanzas", name: "Finanzas", subtitle: "Cobros · comisiones", staffName: "Miguel Torres" },
  ]);
  assert.match(answer ?? "", /Miguel Torres/);
  assert.equal(answerLooksUnsafe(answer ?? ""), false);
});

test("un porcentaje de comisión se reconoce para escalarlo y no para contestarlo", () => {
  assert.equal(asksCommissionPercentage("¿Cuál es el porcentaje de comisión del primer año?"), true);
  assert.equal(asksCommissionPercentage("¿Cuánto gano con National Life?"), true);
  assert.equal(asksCommissionPercentage("¿Cómo funciona la licencia?"), false);
  assert.equal(asksCommissionPercentage("¿Cómo pido un bono, sin cifras?"), false);
});

test("las categorías del cerebro caen en la sala correcta", () => {
  assert.equal(roomForCategory("academia"), "universidad");
  assert.equal(roomForCategory("licencias"), "universidad");
  assert.equal(roomForCategory("contratos"), "contrataciones");
  assert.equal(roomForCategory("visa"), "contrataciones");
  assert.equal(roomForCategory("bonos"), "finanzas");
  assert.equal(roomForCategory("porcentajes"), "finanzas");
  assert.equal(roomForCategory("tareas"), "auditoria");
});

test("se pueden pegar varias guías en un solo texto", () => {
  const parsed = parseKnowledgeImport(`# Bonos
## Cómo se pide un bono
palabras: bono, incentivo
ejemplo – reemplazar
Describe el paso sin cifras.

# Contratos
## Alta
palabras: contrato
ejemplo – reemplazar
Lista los papeles que pide Contrataciones.`);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.entries.length, 2);
  assert.equal(parsed.entries[0].category, "bonos");
  assert.equal(parsed.entries[1].category, "contratos");
  assert.match(parsed.entries[0].content, /sin cifras/);
});

test("interpreta el JSON del modelo y arma palabras clave", () => {
  assert.deepEqual(parseLlmJson('```json\n{"respuesta":"Hola","escalar":false}\n```'), {
    respuesta: "Hola",
    escalar: false,
  });
  assert.equal(parseLlmJson("no es json"), null);
  assert.match(keywordsFromQuestion("¿Cómo funciona el código de agente?"), /codigo|agente/);
});
