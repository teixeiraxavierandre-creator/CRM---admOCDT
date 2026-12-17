import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ icon: Icon, title, description, action, asHeading }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode; asHeading?: boolean }) {
  const Title = asHeading ? "h1" : "p";
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-surface-muted text-muted">
        <Icon className="size-6" />
      </span>
      <div>
        <Title className="font-semibold">{title}</Title>
        {description && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
