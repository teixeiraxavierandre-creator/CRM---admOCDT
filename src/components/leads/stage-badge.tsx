"use client";

import { Badge } from "@/components/ui/badge";
import { useApp } from "@/components/app/role-context";

export function StageBadge({ stageId }: { stageId: string }) {
  const s = useApp().stageById(stageId);
  if (!s) return <Badge tone="neutral">—</Badge>;
  const tone = s.type === "WON" ? "success" : s.type === "LOST" ? "danger" : "neutral";
  return (
    <Badge tone={tone} dot={s.type === "OPEN" ? s.color : undefined}>
      {s.name}
    </Badge>
  );
}
