import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/server/auth/current";
import { db } from "@/server/db";
import { getRequestInfo } from "@/server/request";
import { recordDenied } from "@/server/security";
import { can, type Permission } from "@/server/permissions/policy";

/**
 * Proteção de página feita NO SERVIDOR: sem a permissão, o conteúdo nem é gerado
 * (nada dele chega ao navegador). A matriz de permissões fica em server/permissions/policy.ts.
 */
export async function RequirePermission({ permission, area, children }: { permission: Permission; area: string; children: ReactNode }) {
  const user = await requireUser();
  if (!can(user, permission)) return <Denied area={area} />;
  return <>{children}</>;
}

/** Tela de acesso restrito + registro da tentativa na auditoria (Etapa 11). */
export async function Denied({ area }: { area: string }) {
  const user = await requireUser();
  await recordDenied(db, user, { area: `página ${area}` }, await getRequestInfo());
  return <Restricted />;
}

export function Restricted() {
  return (
    <Card>
      <EmptyState
        icon={Lock}
        asHeading
        title="Acesso restrito"
        description="Seu perfil não tem permissão para acessar esta área. Fale com o administrador se precisar de acesso."
      />
    </Card>
  );
}
