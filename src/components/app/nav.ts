import {
  ArrowRightLeft,
  KanbanSquare,
  LayoutDashboard,
  ListChecks,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/demo/data";
import { can, type Permission } from "@/server/permissions/policy";

export type NavItem = { href: string; label: string | Partial<Record<Role, string>> & { default: string }; icon: LucideIcon; permission: Permission };

export const NAV: { section?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "lead.view" },
      { href: "/funil", label: { default: "Funis de vendas", VENDEDOR: "Meu funil" }, icon: KanbanSquare, permission: "lead.view" },
      { href: "/leads", label: { default: "Leads", VENDEDOR: "Meus leads" }, icon: Users, permission: "lead.view" },
      { href: "/atividades", label: "Atividades", icon: ListChecks, permission: "lead.view" },
    ],
  },
  {
    section: "Gestão",
    items: [
      { href: "/equipe", label: "Equipe", icon: UsersRound, permission: "team.view" },
      { href: "/transferencias", label: "Transferências", icon: ArrowRightLeft, permission: "transfer.view" },
    ],
  },
  {
    section: "Administração",
    items: [
      { href: "/usuarios", label: "Usuários", icon: UserCog, permission: "user.manage" },
      { href: "/auditoria", label: "Auditoria", icon: ShieldCheck, permission: "audit.view" },
      { href: "/configuracoes", label: "Configurações", icon: Settings, permission: "settings.view" },
    ],
  },
];

export function navLabel(item: NavItem, role: Role) {
  return typeof item.label === "string" ? item.label : (item.label[role] ?? item.label.default);
}

/** O menu usa a MESMA matriz de permissões do servidor (server/permissions/policy.ts). */
export function navAllowed(item: NavItem, role: Role) {
  return can({ id: "", role }, item.permission);
}
