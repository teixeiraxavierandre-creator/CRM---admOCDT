"use client";

import { Suspense, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { ToastProvider } from "@/components/ui/toast";
import { DemoBanner } from "./demo-banner";
import type { Workspace } from "@/lib/types";
import { AppProvider, type ClientSession } from "./role-context";
import { SidebarFrame, SidebarNav } from "./sidebar";
import { Topbar } from "./topbar";

function NavFallback() {
  return <div className="flex flex-col gap-2 px-3">{Array.from({ length: 5 }, (_, i) => <span key={i} className="h-8 rounded-lg bg-sidebar-elevated/50" />)}</div>;
}

export function AppShell({ session, workspace, children }: { session: ClientSession; workspace: Workspace; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <AppProvider session={session} workspace={workspace}>
      <ToastProvider>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
          Pular para o conteúdo
        </a>
        <div className="flex min-h-screen">
          <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
            <SidebarFrame nav={<Suspense fallback={<NavFallback />}><SidebarNav /></Suspense>} />
          </aside>

          {menuOpen && (
            <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
              <div className="absolute inset-0 bg-[#252928]/50" onClick={() => setMenuOpen(false)} />
              <div className="absolute inset-y-0 left-0 w-72 max-w-[85%]">
                <SidebarFrame nav={<Suspense fallback={<NavFallback />}><SidebarNav onNavigate={() => setMenuOpen(false)} /></Suspense>} />
                <button onClick={() => setMenuOpen(false)} aria-label="Fechar menu" className="absolute top-5 right-3 rounded-md p-1.5 text-sidebar-muted hover:text-sidebar-fg">
                  <X className="size-5" />
                </button>
              </div>
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
            <Topbar onOpenMenu={() => setMenuOpen(true)} />
            <DemoBanner />
            <main id="conteudo" className="flex-1 px-4 py-6 md:px-6 md:py-8">
              <div className="mx-auto max-w-[1400px]">{children}</div>
            </main>
          </div>
        </div>
      </ToastProvider>
    </AppProvider>
  );
}
