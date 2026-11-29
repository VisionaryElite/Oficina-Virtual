import { redirect } from "next/navigation";
import { OfficeExperience } from "@/components/office/OfficeExperience";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function OfficePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/api/auth/cerrar");
  return <OfficeExperience name={user.name} role={user.role} />;
}
