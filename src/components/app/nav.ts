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

export type NavItem = { href: string; label: string | Partial<Record<Role, string>> & { default: string }; icon: LucideIcon; roles: Role[] };

export const NAV: { section?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "GESTOR", "VENDEDOR"] },
      { href: "/funil", label: { default: "Funis de vendas", VENDEDOR: "Meu funil" }, icon: KanbanSquare, roles: ["ADMIN", "GESTOR", "VENDEDOR"] },
      { href: "/leads", label: { default: "Leads", VENDEDOR: "Meus leads" }, icon: Users, roles: ["ADMIN", "GESTOR", "VENDEDOR"] },
      { href: "/atividades", label: "Atividades", icon: ListChecks, roles: ["ADMIN", "GESTOR", "VENDEDOR"] },
    ],
  },
  {
    section: "Gestão",
    items: [
      { href: "/equipe", label: "Equipe", icon: UsersRound, roles: ["ADMIN", "GESTOR"] },
      { href: "/transferencias", label: "Transferências", icon: ArrowRightLeft, roles: ["ADMIN", "GESTOR"] },
    ],
  },
  {
    section: "Administração",
    items: [
      { href: "/usuarios", label: "Usuários", icon: UserCog, roles: ["ADMIN"] },
      { href: "/auditoria", label: "Auditoria", icon: ShieldCheck, roles: ["ADMIN"] },
      { href: "/configuracoes", label: "Configurações", icon: Settings, roles: ["ADMIN", "VENDEDOR"] },
    ],
  },
];

export function navLabel(item: NavItem, role: Role) {
  return typeof item.label === "string" ? item.label : (item.label[role] ?? item.label.default);
}
