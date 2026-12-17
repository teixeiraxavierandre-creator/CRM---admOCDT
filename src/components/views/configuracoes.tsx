"use client";

import { Eye, EyeOff, GripVertical, Lock, Plus, Save } from "lucide-react";
import { useActionState, useState } from "react";
import { useApp } from "@/components/app/role-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { useComingSoon, useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { FormState } from "@/server/auth/actions";
import { addListItemAction, renameListItemAction, setListItemActiveAction } from "@/server/settings/actions";

type Tab = "funil" | "perdas" | "origens" | "servicos";
export type ListItem = { id: string; name: string; active: boolean };
export type SettingsLists = { sources: ListItem[]; services: ListItem[]; lossReasons: ListItem[] };
type Kind = keyof SettingsLists;

/** `lists` só vem preenchido para o Admin (o servidor nem consulta para os outros perfis). */
export function SettingsView({ lists }: { lists: SettingsLists | null }) {
  const { role } = useApp();
  const [tab, setTab] = useState<Tab>(role === "ADMIN" ? "perdas" : "funil");
  const tabs = [
    ...(role === "VENDEDOR" ? [{ id: "funil" as const, label: "Meu funil" }] : []),
    ...(lists
      ? [
          { id: "perdas" as const, label: "Motivos de perda" },
          { id: "origens" as const, label: "Origens de lead" },
          { id: "servicos" as const, label: "Serviços" },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Configurações"
        description={role === "ADMIN" ? "Listas usadas em todo o CRM. Cada vendedor personaliza o próprio funil." : "Personalize as etapas do seu funil de vendas."}
      />
      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-6" />
      {tab === "funil" && <StagesEditor />}
      {lists && tab === "perdas" && <ListEditor kind="lossReasons" title="Motivos de perda" hint="Obrigatório escolher um destes ao marcar um lead como perdido." items={lists.lossReasons} />}
      {lists && tab === "origens" && <ListEditor kind="sources" title="Origens de lead" hint="De onde o lead chegou. Usado em filtros e relatórios." items={lists.sources} />}
      {lists && tab === "servicos" && <ListEditor kind="services" title="Serviços" hint="O que a OCDT vende. Aparece no cadastro do lead." items={lists.services} />}
    </>
  );
}

function StagesEditor() {
  const { session, stagesOf } = useApp();
  const soon = useComingSoon();
  const stages = stagesOf(session.id);
  return (
    <Card className="max-w-2xl">
      <div className="border-b border-border p-5">
        <h2 className="font-bold">Etapas do funil</h2>
        <p className="mt-1 text-sm text-muted">
          Estas são as etapas atuais do seu funil. <strong>Venda concluída</strong> e <strong>Perdido</strong> são fixas para os relatórios funcionarem.
          A edição (renomear, reordenar, criar e remover) chega na Etapa 8.
        </p>
      </div>
      <ul className="divide-y divide-border">
        {stages.map((s) => {
          const fixed = s.type !== "OPEN";
          return (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3">
              {fixed ? <Lock className="size-4 text-subtle" /> : <GripVertical className="size-4 text-subtle" />}
              <span className="size-3 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="flex-1 text-sm font-medium">{s.name}</span>
              {fixed && <Badge tone={s.type === "WON" ? "success" : "danger"} className="shrink-0">{s.type === "WON" ? "Ganho" : "Perda"}</Badge>}
            </li>
          );
        })}
      </ul>
      <div className="flex justify-end border-t border-border p-4">
        <Button variant="secondary" onClick={() => soon("Etapa 8", "A personalização do funil")}><Plus /> Editar etapas</Button>
      </div>
    </Card>
  );
}

function useListAction(action: (s: FormState, fd: FormData) => Promise<FormState>) {
  const toast = useToast();
  return useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await action(prev, fd);
    toast(r.ok ? { tone: "success", title: r.message ?? "Salvo." } : { tone: "info", title: r.error ?? r.fieldErrors?.name ?? "Não foi possível salvar." });
    return r;
  }, {});
}

function ListEditor({ kind, title, hint, items }: { kind: Kind; title: string; hint: string; items: ListItem[] }) {
  const [state, add, adding] = useListAction(addListItemAction);
  return (
    <Card className="max-w-2xl">
      <div className="border-b border-border p-5">
        <h2 className="font-bold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{hint} Itens desativados deixam de aparecer nos formulários, mas continuam nos leads que já os usam.</p>
      </div>
      <ul className="divide-y divide-border">
        {items.map((i) => <ListRow key={`${i.id}:${i.name}`} kind={kind} item={i} title={title} />)}
      </ul>
      <form action={add} className="flex gap-2 border-t border-border p-4">
        <input type="hidden" name="kind" value={kind} />
        <Input name="name" placeholder="Novo item…" defaultValue={state.ok ? "" : state.values?.name} aria-label={`Novo item em ${title}`} aria-invalid={!!state.fieldErrors?.name || undefined} />
        <Button type="submit" disabled={adding}><Plus /> Adicionar</Button>
      </form>
    </Card>
  );
}

function ListRow({ kind, item, title }: { kind: Kind; item: ListItem; title: string }) {
  const [, rename, renaming] = useListAction(renameListItemAction);
  const [, toggle, toggling] = useListAction(setListItemActiveAction);
  return (
    <li className={cn("flex items-center gap-2 px-5 py-2.5", !item.active && "bg-surface-muted/50")}>
      <form action={rename} className="flex flex-1 items-center gap-2">
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={item.id} />
        <Input name="name" defaultValue={item.name} className={cn("h-9", !item.active && "text-muted")} aria-label={`${title}: ${item.name}`} />
        <Button type="submit" variant="ghost" size="sm" disabled={renaming} aria-label={`Salvar nome de ${item.name}`}><Save /></Button>
      </form>
      {!item.active && <Badge tone="neutral" className="shrink-0">Inativo</Badge>}
      <form action={toggle}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="active" value={String(!item.active)} />
        <Button type="submit" variant="ghost" size="sm" disabled={toggling} aria-label={`${item.active ? "Desativar" : "Reativar"} ${item.name}`}>
          {item.active ? <EyeOff /> : <Eye />}
        </Button>
      </form>
    </li>
  );
}
