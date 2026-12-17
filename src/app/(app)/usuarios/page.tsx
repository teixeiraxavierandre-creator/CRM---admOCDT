import type { Metadata } from "next";
import { Suspense } from "react";
import { Denied } from "@/components/app/server-guard";
import { UsersView } from "@/components/views/usuarios";
import { requireUser } from "@/server/auth/current";
import { db } from "@/server/db";
import { listUsers } from "@/server/users/service";
import { can } from "@/server/permissions/policy";

export const metadata: Metadata = { title: "Usuários" };

async function Content() {
  const me = await requireUser();
  // Verificação no servidor: só o administrador recebe a lista. Outros perfis nem chegam a consultar o banco.
  if (!can(me, "user.manage")) return <Denied area="Usuários" />;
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
