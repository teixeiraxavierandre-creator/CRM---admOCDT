import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { requireUser } from "@/server/auth/current";
import { getDashboard } from "@/server/dashboard/service";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Dashboard" };

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const user = await requireUser();
  const data = await getDashboard(db, user, { period: one(sp.periodo), sellerId: one(sp.vendedor) ?? null });
  return <DashboardView data={data} />;
}

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
