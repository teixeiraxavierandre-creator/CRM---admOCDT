"use client";

import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import type { Role } from "@/lib/demo/data";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useDemoSession } from "./role-context";

/** Prévia visual da restrição por perfil. A proteção real será feita no servidor (Etapa 6). */
export function RoleGate({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const { role } = useDemoSession();
  if (allow.includes(role)) return <>{children}</>;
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
