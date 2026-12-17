import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeadDetail } from "@/components/leads/lead-detail";
import { requireUser } from "@/server/auth/current";
import { loadLeadDetail } from "@/server/data/workspace";
import { db } from "@/server/db";
import { NotFoundError } from "@/server/errors";

// Título genérico de propósito: não pode revelar o nome do lead para quem não tem acesso a ele.
export const metadata: Metadata = { title: "Lead" };

async function Content({ params }: { params: PageProps<"/leads/[id]">["params"] }) {
  const { id } = await params;
  const user = await requireUser();
  // Lead inexistente e lead fora do escopo recebem a mesma resposta: "não encontrado".
  const detail = await loadLeadDetail(db, user, id).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });
  return <LeadDetail detail={detail} />;
}

export default function LeadPage({ params }: PageProps<"/leads/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <Content params={params} />
    </Suspense>
  );
}
