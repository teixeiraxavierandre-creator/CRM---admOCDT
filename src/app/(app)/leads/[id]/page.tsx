import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeadDetail } from "@/components/leads/lead-detail";
import { LEADS, leadById } from "@/lib/demo/data";

export function generateStaticParams() {
  return LEADS.map((l) => ({ id: l.id }));
}

export async function generateMetadata({ params }: PageProps<"/leads/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: leadById(id)?.company ?? "Lead" };
}

export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  const { id } = await params;
  const lead = leadById(id);
  if (!lead) notFound();
  return <LeadDetail leadId={lead.id} />;
}
