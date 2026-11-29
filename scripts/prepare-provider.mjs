import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const schemaPath = path.join(root, "prisma", "schema.prisma");
const url = process.env.DATABASE_URL || "";
const provider = url.startsWith("postgres") ? "postgresql" : "sqlite";

let schema = fs.readFileSync(schemaPath, "utf8");
const next = schema.replace(
  /provider\s*=\s*"(sqlite|postgresql)"/,
  `provider = "${provider}"`,
);

if (next === schema) {
  console.log(`Prisma: el esquema ya usa "${provider}".`);
} else {
  fs.writeFileSync(schemaPath, next);
  console.log(`Prisma: proveedor ajustado a "${provider}" según DATABASE_URL.`);
}
