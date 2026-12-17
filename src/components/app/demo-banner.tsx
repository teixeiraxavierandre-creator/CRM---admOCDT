import { FlaskConical } from "lucide-react";

export function DemoBanner() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-warning/20 bg-warning-soft px-4 py-2 text-[13px] text-warning md:px-6">
      <FlaskConical className="size-4 shrink-0" />
      <span>
        <strong>Login e usuários já são reais.</strong> Leads, funis, atividades e painéis ainda exibem <strong>dados de teste</strong> e não gravam alterações (passam a ser reais na Etapa 7).
      </span>
    </div>
  );
}
