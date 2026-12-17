import Link from "next/link";
import { CalendarClock, CalendarX2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { DEMO_TODAY, userById, type DemoActivity, type DemoLead } from "@/lib/demo/data";
import { formatBRL, formatDue } from "@/lib/format";

export function LeadCard({ lead, next, showOwner }: { lead: DemoLead; next?: DemoActivity; showOwner: boolean }) {
  const due = next ? formatDue(next.dueAt, DEMO_TODAY) : null;
  return (
    <Link
      href={`/leads/${lead.id}`}
      className="group flex flex-col gap-2.5 rounded-xl border border-border bg-surface p-3.5 shadow-[var(--shadow-card)] transition hover:border-border-strong hover:shadow-[var(--shadow-raised)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold group-hover:text-brand-text">{lead.company}</p>
          <p className="truncate text-xs text-muted">{lead.fullName}</p>
        </div>
        {showOwner && <Avatar name={userById(lead.ownerId)!.name} size={22} />}
      </div>
      <p className="num text-[15px] font-bold">{formatBRL(lead.valueCents)}</p>
      <div className="flex items-center justify-between gap-2">
        <Badge tone="neutral" className="h-5 px-2 text-[11px]">{lead.source}</Badge>
        {lead.status === "LOST" ? (
          <span className="truncate text-[11px] font-medium text-danger">{lead.lossReason}</span>
        ) : lead.status === "WON" ? (
          <span className="text-[11px] font-semibold text-success">Ganho</span>
        ) : due ? (
          <span className={cn("flex items-center gap-1 text-[11px]", due.late ? "font-semibold text-danger" : "font-medium text-muted")}>
            <CalendarClock className="size-3" /> {due.label}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-[11px] font-semibold text-warning">
            <CalendarX2 className="size-3" /> Sem atividade
          </span>
        )}
      </div>
    </Link>
  );
}
