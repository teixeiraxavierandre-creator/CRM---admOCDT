"use client";

import Link from "next/link";
import { ArrowRight, ArrowRightLeft } from "lucide-react";
import { RoleGate } from "@/components/app/restricted";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { TRANSFERS, leadById, userById } from "@/lib/demo/data";
import { formatDateTime } from "@/lib/format";

export function TransfersView() {
  return (
    <RoleGate allow={["ADMIN", "GESTOR"]}>
      <PageHeader
        title="Transferências"
        description="Histórico de leads transferidos entre vendedores. Para transferir, abra o lead e use o botão Transferir."
      />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold text-muted">
              <th className="px-5 py-3">Data e hora</th>
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">De → Para</th>
              <th className="px-4 py-3">Realizada por</th>
              <th className="px-5 py-3">Motivo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {TRANSFERS.map((t) => {
              const lead = leadById(t.leadId)!;
              const from = userById(t.fromUserId)!;
              const to = userById(t.toUserId)!;
              const by = userById(t.byUserId)!;
              return (
                <tr key={t.id} className="hover:bg-surface-muted/60">
                  <td className="num px-5 py-3 text-muted">{formatDateTime(t.at)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/leads/${lead.id}`} className="font-semibold hover:text-brand-text">{lead.company}</Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <Avatar name={from.name} size={22} /> {from.name}
                      <ArrowRight className="size-4 text-subtle" />
                      <Avatar name={to.name} size={22} /> <strong>{to.name}</strong>
                    </span>
                  </td>
                  <td className="px-4 py-3">{by.name}</td>
                  <td className="px-5 py-3 text-muted">{t.reason}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-subtle">
        <ArrowRightLeft className="size-3.5" /> Cada transferência guarda gestor responsável, vendedor anterior, novo vendedor, data e horário.
      </p>
    </RoleGate>
  );
}
