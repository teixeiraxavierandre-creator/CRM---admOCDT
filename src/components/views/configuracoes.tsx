"use client";

import { GripVertical, Lock, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { RoleGate } from "@/components/app/restricted";
import { useDemoSession } from "@/components/app/role-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { useComingSoon } from "@/components/ui/toast";
import { LOSS_REASONS, SERVICES, SOURCES, STAGES } from "@/lib/demo/data";

type Tab = "funil" | "perdas" | "origens" | "servicos";

export function SettingsView() {
  const { role } = useDemoSession();
  const [tab, setTab] = useState<Tab>("funil");
  const tabs = [
    { id: "funil" as const, label: "Meu funil" },
    ...(role === "ADMIN"
      ? [
          { id: "perdas" as const, label: "Motivos de perda" },
          { id: "origens" as const, label: "Origens de lead" },
          { id: "servicos" as const, label: "Serviços" },
        ]
      : []),
  ];

  return (
    <RoleGate allow={["ADMIN", "VENDEDOR"]}>
      <PageHeader title="Configurações" description={role === "ADMIN" ? "Listas usadas em todo o CRM e o seu funil." : "Personalize as etapas do seu funil de vendas."} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-6" />
      {tab === "funil" && <StagesEditor />}
      {tab === "perdas" && <ListEditor title="Motivos de perda" hint="Obrigatório escolher um destes ao marcar um lead como perdido." items={LOSS_REASONS} />}
      {tab === "origens" && <ListEditor title="Origens de lead" hint="De onde o lead chegou. Usado em filtros e relatórios." items={SOURCES} />}
      {tab === "servicos" && <ListEditor title="Serviços" hint="O que a OCDT vende. Aparece no cadastro do lead." items={SERVICES} />}
    </RoleGate>
  );
}

function StagesEditor() {
  const soon = useComingSoon();
  return (
    <Card className="max-w-2xl">
      <div className="border-b border-border p-5">
        <h2 className="font-bold">Etapas do funil</h2>
        <p className="mt-1 text-sm text-muted">
          Renomeie, reordene, crie ou remova etapas em andamento. <strong>Venda concluída</strong> e <strong>Perdido</strong> são fixas para os relatórios funcionarem.
        </p>
      </div>
      <ul className="divide-y divide-border">
        {STAGES.map((s) => {
          const fixed = s.type !== "OPEN";
          return (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3">
              {fixed ? <Lock className="size-4 text-subtle" /> : <GripVertical className="size-4 cursor-grab text-subtle" />}
              <span className="size-3 shrink-0 rounded-full" style={{ background: s.color }} />
              <Input defaultValue={s.name} disabled={fixed} className="h-9" aria-label={`Nome da etapa ${s.order}`} />
              {fixed ? (
                <Badge tone={s.type === "WON" ? "success" : "danger"} className="shrink-0">{s.type === "WON" ? "Ganho" : "Perda"}</Badge>
              ) : (
                <Button variant="ghost" size="sm" aria-label={`Remover ${s.name}`} onClick={() => soon("Etapa 8", "A personalização do funil")}><Trash2 /></Button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex justify-between border-t border-border p-4">
        <Button variant="secondary" onClick={() => soon("Etapa 8", "A personalização do funil")}><Plus /> Adicionar etapa</Button>
        <Button onClick={() => soon("Etapa 8", "A personalização do funil")}>Salvar funil</Button>
      </div>
    </Card>
  );
}

function ListEditor({ title, hint, items }: { title: string; hint: string; items: string[] }) {
  const soon = useComingSoon();
  return (
    <Card className="max-w-2xl">
      <div className="border-b border-border p-5">
        <h2 className="font-bold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{hint}</p>
      </div>
      <ul className="divide-y divide-border">
        {items.map((i) => (
          <li key={i} className="flex items-center gap-3 px-5 py-2.5">
            <Input defaultValue={i} className="h-9" aria-label={title} />
            <Button variant="ghost" size="sm" aria-label={`Desativar ${i}`} onClick={() => soon("Etapa 7", "A edição de listas")}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2 border-t border-border p-4" onSubmit={(e) => { e.preventDefault(); soon("Etapa 7", "A edição de listas"); }}>
        <Input placeholder="Novo item…" aria-label={`Novo item em ${title}`} />
        <Button type="submit"><Plus /> Adicionar</Button>
      </form>
    </Card>
  );
}
