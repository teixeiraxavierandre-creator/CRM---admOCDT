import type { Metadata } from "next";
import { RequirePermission } from "@/components/app/server-guard";
import { TransfersView } from "@/components/views/transferencias";

export const metadata: Metadata = { title: "Transferências" };

export default function Page() {
  return (
    <RequirePermission permission="transfer.view">
      <TransfersView />
    </RequirePermission>
  );
}
