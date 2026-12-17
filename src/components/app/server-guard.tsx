import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/current";
import { can, type Permission } from "@/server/permissions/policy";

/**
 * Proteção de página feita NO SERVIDOR: sem a permissão, o conteúdo nem é gerado
 * (nada dele chega ao navegador). A matriz de permissões fica em server/permissions/policy.ts.
 */
export async function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const user = await requireUser();
  if (!can(user, permission)) return <Restricted />;
  return <>{children}</>;
}

export function Restricted() {
  return (
    <Card>
      <EmptyState
        icon={Lock}
        title="Acesso restrito"
        description="Seu perfil não tem permissão para acessar esta área. Fale com o administrador se precisar de acesso."
      />
    </Card>
  );
}
