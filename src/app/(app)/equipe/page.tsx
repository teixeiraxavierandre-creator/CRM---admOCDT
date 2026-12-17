import type { Metadata } from "next";
import { RequirePermission } from "@/components/app/server-guard";
import { TeamView } from "@/components/views/equipe";

export const metadata: Metadata = { title: "Equipe" };

export default function Page() {
  return (
    <RequirePermission permission="team.view" area="Equipe">
      <TeamView />
    </RequirePermission>
  );
}
