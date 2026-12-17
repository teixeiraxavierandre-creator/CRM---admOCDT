"use client";

import { useRouter } from "next/navigation";
import { Bell, Menu, Plus, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { NewLeadDialog } from "./new-lead-dialog";
import { useComingSoon } from "@/components/ui/toast";

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const router = useRouter();
  const [newLead, setNewLead] = useState(false);
  const soon = useComingSoon();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 md:px-6">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMenu} aria-label="Abrir menu">
          <Menu />
        </Button>

        <form
          role="search"
          className="relative max-w-md flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            router.push(q ? `/leads?q=${encodeURIComponent(q)}` : "/leads");
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <Input name="q" placeholder="Buscar lead, empresa, telefone…" className="h-10 pl-9" aria-label="Buscar leads" />
        </form>

        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="Notificações" onClick={() => soon("Etapa 10", "A central de notificações")}>
            <Bell />
          </Button>
          <Button onClick={() => setNewLead(true)}>
            <Plus /> <span className="hidden sm:inline">Novo lead</span>
          </Button>
        </div>
      </div>
      <NewLeadDialog open={newLead} onClose={() => setNewLead(false)} />
    </header>
  );
}
