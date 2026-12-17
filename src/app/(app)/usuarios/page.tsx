import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { UsersView } from "@/components/views/usuarios";
import { requireUser } from "@/server/auth/current";
import { db } from "@/server/db";
import { listUsers } from "@/server/users/service";

export const metadata: Metadata = { title: "Usuários" };

async function Content() {
  const me = await requireUser();
  // Verificação no servidor: só o administrador recebe a lista. Outros perfis nem chegam a consultar o banco.
  if (me.role !== "ADMIN") {
    return (
      <Card>
        <EmptyState icon={Lock} title="Acesso restrito" description="Somente o administrador gerencia usuários. Fale com ele se precisar de acesso." />
      </Card>
    );
  }
  const users = await listUsers(db, me);
  return <UsersView users={users} currentUserId={me.id} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando usuários…</p>}>
      <Content />
    </Suspense>
  );
}
