import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadsTable } from "@/components/leads/leads-table";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <LeadsTable />
    </Suspense>
  );
}
