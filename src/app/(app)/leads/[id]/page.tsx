import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeadDetail } from "@/components/leads/lead-detail";
import { LEADS, leadById, userById } from "@/lib/demo/data";
import { requireUser } from "@/server/auth/current";
import { listVisibleSellers } from "@/server/data/access";
import { db } from "@/server/db";

export function generateStaticParams() {
  return LEADS.map((l) => ({ id: l.id }));
}

// Título genérico de propósito: o título da aba é gerado antes da checagem de escopo
// e não pode revelar o nome do lead para quem não tem acesso a ele.
export const metadata: Metadata = { title: "Lead" };

export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  const { id } = await params;
  const lead = leadById(id);
  if (!lead) notFound();
  // Verificação no servidor, pelo escopo do banco: lead de vendedor fora do seu alcance
  // responde "não encontrado" (mesma resposta de um ID inexistente).
  const user = await requireUser();
  const sellers = await listVisibleSellers(db, user, { includeInactive: true });
  const ownerEmail = userById(lead.ownerId)?.email;
  if (!sellers.some((s) => s.email === ownerEmail)) notFound();
  return <LeadDetail leadId={lead.id} />;
}
