"use client";

import { AlertCircle, ChevronDown, ChevronUp, Eye, EyeOff, Lock, Plus, Save, Trash2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { useApp } from "@/components/app/role-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { STAGE_COLORS } from "@/lib/types";
import { saveStagesAction } from "@/server/pipeline/actions";
import type { FormState } from "@/server/auth/actions";
import { addListItemAction, renameListItemAction, setListItemActiveAction } from "@/server/settings/actions";

type Tab = "funil" | "perdas" | "origens" | "servicos";
export type ListItem = { id: string; name: string; active: boolean };
export type SettingsLists = { sources: ListItem[]; services: ListItem[]; lossReasons: ListItem[] };
type Kind = keyof SettingsLists;

/** `lists` só vem preenchido para o Admin (o servidor nem consulta para os outros perfis). */
export function SettingsView({ lists }: { lists: SettingsLists | null }) {
  const { role } = useApp();
  const [tab, setTab] = useState<Tab>("funil");
  const tabs = [
    { id: "funil" as const, label: role === "VENDEDOR" ? "Meu funil" : "Funis dos vendedores" },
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
      {tab === "funil" && <StagesTab />}
      {lists && tab === "perdas" && <ListEditor kind="lossReasons" title="Motivos de perda" hint="Obrigatório escolher um destes ao marcar um lead como perdido." items={lists.lossReasons} />}
      {lists && tab === "origens" && <ListEditor kind="sources" title="Origens de lead" hint="De onde o lead chegou. Usado em filtros e relatórios." items={lists.sources} />}
      {lists && tab === "servicos" && <ListEditor kind="services" title="Serviços" hint="O que a OCDT vende. Aparece no cadastro do lead." items={lists.services} />}
    </>
  );
}

function StagesTab() {
  const { role, session, sellers, stagesOf } = useApp();
  const active = sellers.filter((u) => u.active);
  const [ownerId, setOwnerId] = useState(role === "VENDEDOR" ? session.id : (active[0]?.id ?? ""));
  const stages = stagesOf(ownerId);
  // Remonta o editor quando o servidor devolve o funil atualizado.
  const signature = stages.map((s) => `${s.id}:${s.name}:${s.color}:${s.order}`).join("|");
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      {role === "ADMIN" && (
        <Field label="Funil do vendedor" htmlFor="stages-owner">
          <Select id="stages-owner" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className="max-w-xs">
            {active.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>
        </Field>
      )}
      {ownerId ? <StagesEditor key={`${ownerId}#${signature}`} ownerId={ownerId} /> : <p className="text-sm text-muted">Nenhum vendedor ativo.</p>}
    </div>
  );
}

type Row = { key: string; id?: string; name: string; color: string };

function StagesEditor({ ownerId }: { ownerId: string }) {
  const { ws, stagesOf } = useApp();
  const toast = useToast();
  const stages = stagesOf(ownerId);
  const fixed = stages.filter((s) => s.type !== "OPEN");
  const initial: Row[] = stages.filter((s) => s.type === "OPEN").map((s) => ({ key: s.id, id: s.id, name: s.name, color: s.color }));
  const [rows, setRows] = useState<Row[]>(initial);
  const [palette, setPalette] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const counts = new Map<string, number>();
  for (const l of ws.leads) counts.set(l.stageId, (counts.get(l.stageId) ?? 0) + 1);
  const dirty = JSON.stringify(rows.map(({ id, name, color }) => ({ id, name, color }))) !== JSON.stringify(initial.map(({ id, name, color }) => ({ id, name, color })));

  const update = (key: string, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const shift = (i: number, d: -1 | 1) =>
    setRows((r) => {
      const n = [...r];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  const save = () =>
    start(async () => {
      setError(null);
      const r = await saveStagesAction(ownerId, rows.map(({ id, name, color }) => ({ id, name: name.trim(), color })));
      if (r.ok) toast({ tone: "success", title: "Funil salvo." });
      else setError(r.error ?? "Não foi possível salvar.");
    });

  return (
    <Card>
      <div className="border-b border-border p-5">
        <h2 className="font-bold">Etapas do funil</h2>
        <p className="mt-1 text-sm text-muted">
          Renomeie, troque a cor, reordene, crie ou remova etapas em andamento. <strong>Venda concluída</strong> e <strong>Perdido</strong> são fixas para os relatórios funcionarem.
          Uma etapa só pode ser removida quando estiver vazia.
        </p>
      </div>
      {error && (
        <p role="alert" className="mx-5 mt-4 flex gap-2 rounded-lg bg-danger-soft p-3 text-[13px] font-medium text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </p>
      )}
      <ul className="divide-y divide-border">
        {rows.map((r, i) => {
          const n = r.id ? (counts.get(r.id) ?? 0) : 0;
          return (
            <li key={r.key} className="px-5 py-2.5">
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <button type="button" className="text-subtle hover:text-foreground disabled:opacity-30" disabled={i === 0} onClick={() => shift(i, -1)} aria-label={`Subir ${r.name}`}><ChevronUp className="size-4" /></button>
                  <button type="button" className="text-subtle hover:text-foreground disabled:opacity-30" disabled={i === rows.length - 1} onClick={() => shift(i, 1)} aria-label={`Descer ${r.name}`}><ChevronDown className="size-4" /></button>
                </div>
                <button
                  type="button"
                  onClick={() => setPalette(palette === r.key ? null : r.key)}
                  className="size-5 shrink-0 rounded-full ring-2 ring-surface outline-offset-2 hover:ring-border-strong"
                  style={{ background: r.color }}
                  aria-label={`Cor da etapa ${r.name}`}
                  aria-expanded={palette === r.key}
                />
                <Input value={r.name} maxLength={40} onChange={(e) => update(r.key, { name: e.target.value })} className="h-9" aria-label={`Nome da etapa ${i + 1}`} />
                <span className="num w-16 shrink-0 text-right text-xs text-muted">{n} lead{n === 1 ? "" : "s"}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={n > 0 || rows.length === 1}
                  title={n > 0 ? "Mova os leads desta etapa antes de removê-la" : undefined}
                  aria-label={`Remover ${r.name}`}
                  onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}
                >
                  <Trash2 />
                </Button>
              </div>
              {palette === r.key && (
                <div role="radiogroup" aria-label={`Cor da etapa ${r.name}`} className="mt-2 ml-7 flex flex-wrap gap-2">
                  {STAGE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={r.color === c}
                      aria-label={c}
                      onClick={() => { update(r.key, { color: c }); setPalette(null); }}
                      className={cn("size-6 rounded-full", r.color === c && "ring-2 ring-foreground ring-offset-2")}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              )}
            </li>
          );
        })}
        {fixed.map((s) => (
          <li key={s.id} className="flex items-center gap-2 bg-surface-muted/50 px-5 py-3">
            <Lock className="size-4 text-subtle" />
            <span className="ml-1 size-3 shrink-0 rounded-full" style={{ background: s.color }} />
            <span className="flex-1 text-sm font-medium">{s.name}</span>
            <span className="num w-16 text-right text-xs text-muted">{counts.get(s.id) ?? 0} lead{(counts.get(s.id) ?? 0) === 1 ? "" : "s"}</span>
            <Badge tone={s.type === "WON" ? "success" : "danger"} className="shrink-0">{s.type === "WON" ? "Ganho" : "Perda"}</Badge>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-between gap-2 border-t border-border p-4">
        <Button
          variant="secondary"
          disabled={rows.length >= 15}
          onClick={() => setRows((r) => [...r, { key: `novo-${Date.now()}`, name: "Nova etapa", color: STAGE_COLORS[r.length % STAGE_COLORS.length] }])}
        >
          <Plus /> Adicionar etapa
        </Button>
        <div className="flex gap-2">
          {dirty && <Button variant="ghost" onClick={() => { setRows(initial); setError(null); }}>Descartar</Button>}
          <Button onClick={save} disabled={!dirty || pending}><Save /> {pending ? "Salvando…" : "Salvar funil"}</Button>
        </div>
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
