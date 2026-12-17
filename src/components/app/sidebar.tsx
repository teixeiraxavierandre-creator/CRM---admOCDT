"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { BrandBars, Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { NAV, navLabel } from "./nav";
import { ROLE_LABEL, useDemoSession } from "./role-context";
import { useComingSoon } from "@/components/ui/toast";

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { role } = useDemoSession();

  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-5">
      {NAV.map((group, gi) => {
        const items = group.items.filter((i) => i.roles.includes(role));
        if (!items.length) return null;
        return (
          <div key={gi} className="flex flex-col gap-0.5">
            {group.section && (
              <span className="px-3 pb-1 text-[11px] font-semibold tracking-[0.08em] text-sidebar-muted/80 uppercase">
                {group.section}
              </span>
            )}
            {items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-sidebar-elevated font-semibold text-sidebar-fg"
                      : "font-medium text-sidebar-muted hover:bg-sidebar-elevated/60 hover:text-sidebar-fg",
                  )}
                >
                  {active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-ocdt-blue" aria-hidden />}
                  <Icon className={cn("size-[18px]", active && "text-ocdt-blue")} />
                  {navLabel(item, role)}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

export function SidebarUser() {
  const { user, role } = useDemoSession();
  const soon = useComingSoon();
  return (
    <div className="flex items-center gap-3 rounded-xl bg-sidebar-elevated p-3">
      <Avatar name={user.name} size={34} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-sidebar-fg">{user.name}</p>
        <p className="truncate text-[11px] text-sidebar-muted">{ROLE_LABEL[role]} · {user.jobTitle}</p>
      </div>
      <button
        onClick={() => soon("Etapa 5", "A saída do sistema (logout)")}
        aria-label="Sair"
        className="rounded-md p-1.5 text-sidebar-muted hover:bg-sidebar hover:text-sidebar-fg"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}

export function SidebarFrame({ nav, className }: { nav: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative flex h-full flex-col bg-sidebar px-3 pt-6 pb-3", className)}>
      <BrandBars className="absolute inset-x-0 top-0" />
      <Link href="/dashboard" className="mb-7 px-2">
        <Logo inverted />
      </Link>
      <div className="min-h-0 flex-1 overflow-y-auto">{nav}</div>
      <div className="pt-3">
        <SidebarUser />
      </div>
    </div>
  );
}
