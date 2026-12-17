import type { Metadata } from "next";
import { TeamView } from "@/components/views/equipe";

export const metadata: Metadata = { title: "Equipe" };

export default function Page() {
  return <TeamView />;
}
