import type { Metadata } from "next";
import { RequirePermission } from "@/components/app/server-guard";
import { SettingsView } from "@/components/views/configuracoes";

export const metadata: Metadata = { title: "Configurações" };

export default function Page() {
  return (
    <RequirePermission permission="settings.view">
      <SettingsView />
    </RequirePermission>
  );
}
