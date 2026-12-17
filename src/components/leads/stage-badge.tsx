import { Badge } from "@/components/ui/badge";
import { stageById } from "@/lib/demo/data";

export function StageBadge({ stageId }: { stageId: string }) {
  const s = stageById(stageId)!;
  const tone = s.type === "WON" ? "success" : s.type === "LOST" ? "danger" : "neutral";
  return (
    <Badge tone={tone} dot={s.type === "OPEN" ? s.color : undefined}>
      {s.name}
    </Badge>
  );
}
