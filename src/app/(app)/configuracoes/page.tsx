import type { Metadata } from "next";
import { Suspense } from "react";
import { Denied } from "@/components/app/server-guard";
import { SettingsView } from "@/components/views/configuracoes";
import { requireUser } from "@/server/auth/current";
import { db } from "@/server/db";
import { can } from "@/server/permissions/policy";
import { listAll } from "@/server/settings/lists";

export const metadata: Metadata = { title: "Configurações" };

async function Content() {
  const user = await requireUser();
  if (!can(user, "settings.view")) return <Denied area="Configurações" />;
  // As listas globais só são carregadas para quem pode editá-las (Admin).
  const lists = can(user, "settings.lists")
    ? {
        sources: await listAll(db, user, "sources"),
        services: await listAll(db, user, "services"),
        lossReasons: await listAll(db, user, "lossReasons"),
      }
    : null;
  return <SettingsView lists={lists} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <Content />
    </Suspense>
  );
}
