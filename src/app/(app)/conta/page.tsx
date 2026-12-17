import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountView } from "@/components/account/account-view";
import { requireUser } from "@/server/auth/current";
import { listOwnSessions } from "@/server/auth/service";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Minha conta" };

async function Content() {
  const user = await requireUser();
  const sessions = await listOwnSessions(db, user.id);
  return <AccountView user={user} currentSessionId={user.sessionId} sessions={sessions} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}
