import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  Bell,
  CalendarClock,
  CircleDollarSign,
  Filter,
  KanbanSquare,
  LayoutDashboard,
  ListChecks,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Target,
  Trophy,
  Users,
  ArrowRightLeft,
  Settings,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { KpiCard } from "@/components/ui/kpi-card";
import { STAGE_COLORS } from "@/lib/stage-colors";
import { ThemeSwitcher } from "./theme-switcher";

export const metadata: Metadata = { title: "Identidade visual" };

/*
 * Página de aprovação da identidade visual (Etapa 2).
 * Todos os nomes, empresas e valores abaixo são ILUSTRATIVOS: não existem no banco.
 */

function Section({ id, title, desc, children }: { id: string; title: string; desc?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-border py-12">
      <div className="mb-6">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {desc && <p className="mt-1 max-w-2xl text-sm text-muted">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

function Swatch({ name, token, hex, dark }: { name: string; token: string; hex?: string; dark?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="h-16" style={{ background: `var(${token})` }} />
      <div className="px-3 py-2">
        <p className={dark ? "text-[13px] font-semibold" : "text-[13px] font-semibold"}>{name}</p>
        <p className="font-mono text-[11px] text-muted">{hex ?? token}</p>
      </div>
    </div>
  );
}

const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

const KANBAN = [
  {
    stage: STAGE_COLORS[1],
    cards: [
      { name: "Marina Couto", company: "Bistrô Alecrim", value: 450000, source: "Meta Ads", due: "Hoje, 14h", late: false },
      { name: "Diego Paiva", company: "Paiva Imóveis", value: 1200000, source: "Google Ads", due: "Atrasada 2 dias", late: true },
    ],
  },
  {
    stage: STAGE_COLORS[3],
    cards: [{ name: "Luana Reis", company: "Studio Reis Moda", value: 780000, source: "Indicação", due: "Amanhã, 10h", late: false }],
  },
  {
    stage: STAGE_COLORS[4],
    cards: [
      { name: "Paulo Henrique", company: "Fest Kids Locações", value: 320000, source: "Orgânico", due: "Sex, 09h", late: false },
    ],
  },
];

const NAV = [
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: KanbanSquare, label: "Funil de vendas", active: true },
  { icon: Users, label: "Leads" },
  { icon: ListChecks, label: "Atividades" },
  { icon: ArrowRightLeft, label: "Transferências" },
  { icon: ShieldCheck, label: "Auditoria" },
  { icon: Settings, label: "Configurações" },
];

export default function DesignSystemPage() {
  return (
    <ThemeSwitcher>
      <main className="mx-auto max-w-6xl px-6 pb-24">
        {/* Cabeçalho */}
        <header className="flex flex-col gap-6 py-12 md:flex-row md:items-end md:justify-between">
          <div>
            <Logo />
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight md:text-5xl">Identidade visual</h1>
            <p className="mt-3 max-w-xl text-[15px] text-muted">
              Etapa 2 do CRM OCDT. Escolha a direção visual no topo da página: todas as telas e componentes abaixo
              mudam juntos. Nomes, empresas e valores são <strong className="text-foreground">ilustrativos</strong>.
            </p>
          </div>
          <Badge tone="outline">Dados ilustrativos · não são clientes reais</Badge>
        </header>

        {/* Prévia do aplicativo */}
        <Section id="preview" title="Prévia do aplicativo" desc="Menu lateral escuro para foco, área de trabalho clara para leitura. Funil em Kanban como tela principal do vendedor.">
          <div className="overflow-hidden rounded-2xl border border-border shadow-[var(--shadow-raised)]">
            <div className="flex min-h-[560px]">
              <aside className="hidden w-60 shrink-0 flex-col bg-sidebar p-4 md:flex">
                <Logo inverted className="px-2 py-1" />
                <nav className="mt-8 flex flex-col gap-1">
                  {NAV.map(({ icon: Icon, label, active }) => (
                    <span
                      key={label}
                      className={
                        active
                          ? "flex items-center gap-3 rounded-lg bg-sidebar-elevated px-3 py-2 text-sm font-semibold text-sidebar-fg"
                          : "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-muted"
                      }
                    >
                      <Icon className={active ? "size-4 text-brand" : "size-4"} />
                      {label}
                    </span>
                  ))}
                </nav>
                <div className="mt-auto flex items-center gap-3 rounded-xl bg-sidebar-elevated p-3">
                  <Avatar name="Ana Vendedora" size={32} />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-sidebar-fg">Ana Vendedora</p>
                    <p className="text-[11px] text-sidebar-muted">Vendedor</p>
                  </div>
                </div>
              </aside>

              <div className="flex min-w-0 flex-1 flex-col bg-background">
                <div className="flex items-center gap-3 border-b border-border bg-surface px-6 py-3">
                  <div className="relative max-w-sm flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
                    <Input placeholder="Buscar lead, empresa, telefone…" className="h-9 pl-9" aria-label="Buscar" />
                  </div>
                  <Button variant="ghost" size="icon" aria-label="Notificações" className="ml-auto">
                    <Bell />
                  </Button>
                  <Button size="sm">
                    <Plus /> Novo lead
                  </Button>
                </div>

                <div className="flex items-center justify-between px-6 pt-5">
                  <div>
                    <h3 className="text-lg font-bold tracking-tight">Meu funil</h3>
                    <p className="num text-[13px] text-muted">4 negociações abertas · {brl(2750000)} em potencial</p>
                  </div>
                  <Button variant="secondary" size="sm">
                    <Filter /> Filtros
                  </Button>
                </div>

                <div className="flex gap-4 overflow-x-auto p-6">
                  {KANBAN.map((col) => (
                    <div key={col.stage.name} className="flex w-64 shrink-0 flex-col gap-3 rounded-xl bg-surface-muted p-3">
                      <div className="flex items-center gap-2 px-1">
                        <span className="size-2 rounded-full" style={{ background: col.stage.color }} />
                        <span className="text-[13px] font-bold">{col.stage.name}</span>
                        <span className="num ml-auto text-xs font-semibold text-muted">{col.cards.length}</span>
                      </div>
                      {col.cards.map((c) => (
                        <Card key={c.name} className="flex flex-col gap-2.5 p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold">{c.company}</p>
                              <p className="truncate text-xs text-muted">{c.name}</p>
                            </div>
                            <Avatar name="Ana Vendedora" size={22} />
                          </div>
                          <p className="num text-[15px] font-bold">{brl(c.value)}</p>
                          <div className="flex items-center justify-between">
                            <Badge tone="neutral" className="h-5 px-2 text-[11px]">{c.source}</Badge>
                            <span className={c.late ? "flex items-center gap-1 text-[11px] font-semibold text-danger" : "flex items-center gap-1 text-[11px] font-medium text-muted"}>
                              <CalendarClock className="size-3" /> {c.due}
                            </span>
                          </div>
                        </Card>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Section>

        {/* Cores */}
        <Section id="cores" title="Cores" desc="A cor de marca é usada com moderação: ações principais, item ativo e destaques. Verde e vermelho são reservados para ganho e perda, para nunca haver dúvida no funil.">
          <h3 className="mb-3 text-sm font-bold text-muted">Marca</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Swatch name="Marca" token="--brand" />
            <Swatch name="Marca suave" token="--brand-soft" />
            <Swatch name="Marca em texto" token="--brand-text" />
            <Swatch name="Menu lateral" token="--sidebar" />
          </div>
          <h3 className="mt-8 mb-3 text-sm font-bold text-muted">Neutros</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Swatch name="Fundo" token="--background" hex="#F5F6F8" />
            <Swatch name="Superfície" token="--surface" hex="#FFFFFF" />
            <Swatch name="Borda" token="--border" hex="#E2E5EA" />
            <Swatch name="Texto secundário" token="--muted" hex="#5C6370" />
            <Swatch name="Texto" token="--foreground" hex="#12151B" />
          </div>
          <h3 className="mt-8 mb-3 text-sm font-bold text-muted">Status (significado fixo)</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Swatch name="Ganho / sucesso" token="--success" hex="#15803D" />
            <Swatch name="Perdido / erro" token="--danger" hex="#C62828" />
            <Swatch name="Atenção / atraso" token="--warning" hex="#A15C07" />
            <Swatch name="Informação" token="--info" hex="#1D5FD1" />
          </div>
          <h3 className="mt-8 mb-3 text-sm font-bold text-muted">Etapas do funil (padrão sugerido)</h3>
          <div className="flex flex-wrap gap-2">
            {STAGE_COLORS.map((s) => (
              <Badge key={s.name} dot={s.color} tone="neutral" className="bg-surface ring-1 ring-border">
                {s.name}
              </Badge>
            ))}
          </div>
        </Section>

        {/* Tipografia */}
        <Section id="tipografia" title="Tipografia" desc="Plus Jakarta Sans: moderna, geométrica e muito legível em telas densas. Números com largura fixa para valores e tabelas alinharem.">
          <Card className="divide-y divide-border">
            {[
              ["Display · 48/800", "text-5xl font-extrabold tracking-tight", "Vender mais, com método."],
              ["Título 1 · 30/700", "text-3xl font-bold tracking-tight", "Dashboard da equipe"],
              ["Título 2 · 20/700", "text-xl font-bold tracking-tight", "Negociações em andamento"],
              ["Título 3 · 16/600", "text-base font-semibold", "Próximas atividades"],
              ["Texto · 14/400", "text-sm", "Lead chegou pelo formulário da campanha de restaurantes e pediu proposta de gestão de tráfego."],
              ["Legenda · 12/500", "text-xs font-medium text-muted", "Atualizado há 5 minutos por Ana Vendedora"],
              ["Números · tabulares", "num text-2xl font-bold", "R$ 1.284.500   ·   38,4%   ·   1.209"],
            ].map(([label, cls, sample]) => (
              <div key={label} className="grid gap-2 px-6 py-5 md:grid-cols-[200px_1fr] md:items-baseline">
                <span className="font-mono text-xs text-muted">{label}</span>
                <span className={cls}>{sample}</span>
              </div>
            ))}
          </Card>
        </Section>

        {/* Botões */}
        <Section id="botoes" title="Botões">
          <div className="flex flex-wrap items-center gap-3">
            <Button><Plus /> Novo lead</Button>
            <Button variant="secondary">Cancelar</Button>
            <Button variant="ghost">Ver histórico</Button>
            <Button variant="success"><Trophy /> Marcar como ganho</Button>
            <Button variant="danger">Marcar como perdido</Button>
            <Button disabled>Desativado</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm">Pequeno</Button>
            <Button size="md">Médio</Button>
            <Button size="lg">Grande</Button>
            <Button variant="secondary" size="icon" aria-label="Ligar"><Phone /></Button>
            <Button variant="secondary" size="icon" aria-label="WhatsApp"><MessageCircle /></Button>
          </div>
        </Section>

        {/* Formulários */}
        <Section id="formularios" title="Formulários" desc="Rótulo sempre visível, campo obrigatório marcado e mensagem de erro logo abaixo do campo.">
          <Card className="grid gap-5 p-6 md:grid-cols-2">
            <Field label="Nome completo" htmlFor="ds-nome" required>
              <Input id="ds-nome" placeholder="Ex.: Marina Couto" />
            </Field>
            <Field label="WhatsApp" htmlFor="ds-wpp" hint="Com DDD. Usado para o botão de contato rápido.">
              <Input id="ds-wpp" placeholder="(11) 98765-4321" inputMode="tel" aria-describedby="ds-wpp-hint" />
            </Field>
            <Field label="E-mail" htmlFor="ds-email" error="Informe um e-mail válido.">
              <Input id="ds-email" defaultValue="marina@" aria-invalid aria-describedby="ds-email-error" />
            </Field>
            <Field label="Origem do lead" htmlFor="ds-origem">
              <Select id="ds-origem" defaultValue="meta">
                <option value="meta">Meta Ads</option>
                <option value="google">Google Ads</option>
                <option value="indicacao">Indicação</option>
              </Select>
            </Field>
            <Field label="Motivo da perda" htmlFor="ds-motivo" required>
              <Select id="ds-motivo" defaultValue="preco">
                <option value="preco">Preço</option>
                <option value="resposta">Sem resposta</option>
                <option value="concorrente">Escolheu concorrente</option>
              </Select>
            </Field>
            <Field label="Valor potencial" htmlFor="ds-valor">
              <Input id="ds-valor" className="num" defaultValue="R$ 4.500,00" />
            </Field>
            <div className="md:col-span-2">
              <Field label="Anotação" htmlFor="ds-nota">
                <Textarea id="ds-nota" placeholder="O que foi conversado, próximos passos…" />
              </Field>
            </div>
          </Card>
        </Section>

        {/* Badges */}
        <Section id="etiquetas" title="Etiquetas">
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">Ganho</Badge>
            <Badge tone="danger">Perdido</Badge>
            <Badge tone="warning">Atividade atrasada</Badge>
            <Badge tone="info">Transferido</Badge>
            <Badge tone="brand">Administrador</Badge>
            <Badge tone="neutral">Gestor</Badge>
            <Badge tone="neutral">Vendedor</Badge>
            <Badge tone="outline">[TESTE]</Badge>
          </div>
        </Section>

        {/* Indicadores */}
        <Section id="indicadores" title="Indicadores" desc="Cartões do dashboard: rótulo, valor grande, variação contra o período anterior.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard icon={Users} label="Leads no mês" value="128" delta={12.5} hint="vs. mês anterior" />
            <KpiCard icon={Target} label="Taxa de conversão" value="18,4%" delta={2.1} hint="vs. mês anterior" />
            <KpiCard icon={CircleDollarSign} label="Valor vendido" value={brl(9840000)} delta={-4.3} hint="vs. mês anterior" />
            <KpiCard icon={CalendarClock} label="Atividades atrasadas" value="7" hint="precisam de atenção" />
          </div>
        </Section>

        {/* Tabela */}
        <Section id="tabelas" title="Tabelas">
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold text-muted">
                  <th className="px-5 py-3">Lead</th>
                  <th className="px-5 py-3">Etapa</th>
                  <th className="px-5 py-3">Responsável</th>
                  <th className="px-5 py-3 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {[
                  ["Bistrô Alecrim", "Marina Couto", STAGE_COLORS[1], "Ana Vendedora", 450000],
                  ["Paiva Imóveis", "Diego Paiva", STAGE_COLORS[5], "Bruno Vendedor", 1200000],
                  ["Studio Reis Moda", "Luana Reis", STAGE_COLORS[6], "Ana Vendedora", 780000],
                ].map(([company, contact, stage, owner, value]) => {
                  const s = stage as (typeof STAGE_COLORS)[number];
                  return (
                    <tr key={company as string} className="hover:bg-surface-muted/60">
                      <td className="px-5 py-3">
                        <p className="font-semibold">{company as string}</p>
                        <p className="text-xs text-muted">{contact as string}</p>
                      </td>
                      <td className="px-5 py-3">
                        <Badge dot={s.color} tone="neutral">{s.name}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2">
                          <Avatar name={owner as string} size={24} /> {owner as string}
                        </span>
                      </td>
                      <td className="num px-5 py-3 text-right font-semibold">{brl(value as number)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </Section>

        {/* Marca */}
        <Section id="marca" title="Símbolo (provisório)" desc="Funil com seta de crescimento: o que a OCDT faz pelo cliente. Se a OCDT já tem logo oficial, ele substitui este símbolo mantendo as cores escolhidas.">
          <div className="flex flex-wrap items-center gap-8">
            <LogoMark className="size-16" />
            <Logo />
            <span className="rounded-xl bg-sidebar px-5 py-4">
              <Logo inverted />
            </span>
          </div>
        </Section>
      </main>
    </ThemeSwitcher>
  );
}
