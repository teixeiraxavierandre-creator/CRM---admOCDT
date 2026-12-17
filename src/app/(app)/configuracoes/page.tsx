import type { Metadata } from "next";
import { SettingsView } from "@/components/views/configuracoes";

export const metadata: Metadata = { title: "Configurações" };

export default function Page() {
  return <SettingsView />;
}
