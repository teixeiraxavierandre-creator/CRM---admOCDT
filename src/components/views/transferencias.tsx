import Link from "next/link";
import { ArrowRight, ArrowRightLeft } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { formatDateTime } from "@/lib/format";

export type TransferRow = {
  id: string; at: string; leadId: string; leadName: string; leadDeleted: boolean;
  from: string; to: string; by: string; reason: string | null; activitiesReassigned: number;
  fromStage: string | null; toStage: string | null;
};

/** Histórico de transferências (dados vindos do servidor, já no escopo de quem vê). */
export function TransfersView({ rows }: { rows: TransferRow[] }) {
  return (
    <>
      <PageHeader
        title="Transferências"
        description="Histórico de leads transferidos entre vendedores. Para transferir, abra o lead e use o botão Transferir."
      />
      <Card className="overflow-x-auto">
        {rows.length === 0 ? (
          <EmptyState icon={ArrowRightLeft} title="Nenhuma transferência registrada" description="Quando um lead mudar de vendedor, o registro aparece aqui com data, horário e responsável." />
        ) : (
          <table className="w-full min-w-[1040px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold text-muted">
                <th className="px-5 py-3">Data e hora</th>
                <th className="px-4 py-3">Lead</th>
                <th className="px-4 py-3">De → Para</th>
                <th className="px-4 py-3">Etapa</th>
                <th className="px-4 py-3 text-right">Tarefas</th>
                <th className="px-4 py-3">Realizada por</th>
                <th className="px-5 py-3">Motivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((t) => (
                <tr key={t.id} className="hover:bg-surface-muted/60">
                  <td className="num px-5 py-3 text-muted">{formatDateTime(t.at)}</td>
                  <td className="px-4 py-3">
                    {t.leadDeleted ? (
                      <span className="text-muted">{t.leadName} (excluído)</span>
                    ) : (
                      <Link href={`/leads/${t.leadId}`} className="font-semibold hover:text-brand-text">{t.leadName}</Link>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <Avatar name={t.from} size={22} /> {t.from}
                      <ArrowRight className="size-4 text-subtle" />
                      <Avatar name={t.to} size={22} /> <strong>{t.to}</strong>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted">{t.fromStage && t.toStage ? (t.fromStage === t.toStage ? t.toStage : `${t.fromStage} → ${t.toStage}`) : "—"}</td>
                  <td className="num px-4 py-3 text-right">{t.activitiesReassigned}</td>
                  <td className="px-4 py-3">{t.by}</td>
                  <td className="px-5 py-3 text-muted">{t.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-subtle">
        <ArrowRightLeft className="size-3.5" /> Cada transferência guarda gestor responsável, vendedor anterior, novo vendedor, data e horário.
      </p>
    </>
  );
}
