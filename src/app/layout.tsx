import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { connection } from "next/server";
import { ensureInitialData } from "@/lib/bootstrap";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Oficina virtual · Visionary Elite",
  description: "Oficina virtual del equipo Visionary Elite. Presencia, salas y el asistente Visionario.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  await ensureInitialData();
  return (
    <html lang="es">
      <body className={`${outfit.className} antialiased`}>{children}</body>
    </html>
  );
}
