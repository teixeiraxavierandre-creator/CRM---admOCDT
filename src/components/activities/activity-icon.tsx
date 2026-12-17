import { CalendarDays, CheckSquare, Mail, MessageCircle, Phone } from "lucide-react";
import type { ActivityType } from "@/lib/demo/data";

export const ACTIVITY_META: Record<ActivityType, { label: string; icon: typeof Phone; cls: string }> = {
  LIGACAO: { label: "Ligação", icon: Phone, cls: "bg-info-soft text-info" },
  WHATSAPP: { label: "WhatsApp", icon: MessageCircle, cls: "bg-success-soft text-success" },
  EMAIL: { label: "E-mail", icon: Mail, cls: "bg-surface-muted text-muted" },
  REUNIAO: { label: "Reunião", icon: CalendarDays, cls: "bg-[#f1eafb] text-[#6b3fb0]" },
  TAREFA: { label: "Tarefa", icon: CheckSquare, cls: "bg-warning-soft text-warning" },
};

export function ActivityIcon({ type }: { type: ActivityType }) {
  const m = ACTIVITY_META[type];
  const Icon = m.icon;
  return (
    <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${m.cls}`} title={m.label}>
      <Icon className="size-4" />
    </span>
  );
}
