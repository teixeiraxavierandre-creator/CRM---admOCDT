import Link from "next/link";
import { SearchX } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/** Mesma resposta para lead inexistente e para lead fora do seu escopo. */
export default function LeadNotFound() {
  return (
    <Card>
      <EmptyState
        icon={SearchX}
        asHeading
        title="Lead não encontrado"
        description="Este lead não existe ou não está disponível para o seu perfil."
        action={<Link href="/leads" className="text-sm font-semibold text-brand-text hover:underline">Voltar para leads</Link>}
      />
    </Card>
  );
}
