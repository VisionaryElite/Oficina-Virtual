import { CARRIERS, PRODUCTS } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOfficeState, heartbeat, startMove } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    clientName?: string;
    carrier?: string;
    product?: string;
    note?: string;
  } | null;

  const clientName = String(body?.clientName ?? "").trim().replace(/\s+/g, " ");
  const carrier = String(body?.carrier ?? "").trim();
  const product = String(body?.product ?? "").trim();
  const note = String(body?.note ?? "").trim().slice(0, 280);

  if (clientName.length < 2 || clientName.length > 80) {
    return Response.json({ error: "Escribe el nombre del cliente." }, { status: 400 });
  }
  if (!(CARRIERS as readonly string[]).includes(carrier)) {
    return Response.json({ error: "Elige un carrier de la lista." }, { status: 400 });
  }
  if (!(PRODUCTS as readonly string[]).includes(product)) {
    return Response.json({ error: "Elige el tipo de producto." }, { status: 400 });
  }

  await prisma.sale.create({
    data: { userId: user.id, clientName, carrier, product, note },
  });
  await heartbeat(user.id);
  await startMove(user.id, "sala", "venta", `${product} · ${carrier} · ${clientName}`);
  return Response.json(await getOfficeState(user.id));
}
