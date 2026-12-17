import { Suspense } from "react";
import { AppShell } from "@/components/app/app-shell";
import { requireUser } from "@/server/auth/current";
import { listVisibleSellers } from "@/server/data/access";
import { db } from "@/server/db";

/**
 * Toda a área interna exige login. A sessão é conferida no banco em cada requisição:
 * conta desativada ou sessão encerrada perde o acesso imediatamente.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthGate>{children}</AuthGate>
    </Suspense>
  );
}

async function AuthGate({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const session = { id: user.id, name: user.name, email: user.email, role: user.role, jobTitle: user.jobTitle };
  // Escopo calculado no servidor a partir do banco: quais vendedores esta pessoa pode ver.
  const sellers = await listVisibleSellers(db, user, { includeInactive: true });
  return <AppShell session={session} visibleSellerEmails={sellers.map((s) => s.email)}>{children}</AppShell>;
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen" aria-busy="true" aria-label="Carregando">
      <div className="fixed inset-y-0 left-0 hidden w-64 bg-sidebar lg:block" />
      <div className="flex flex-1 flex-col lg:pl-64">
        <div className="h-16 border-b border-border bg-surface" />
      </div>
    </div>
  );
}
