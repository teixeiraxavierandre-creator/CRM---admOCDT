import type { Metadata } from "next";
import { TransfersView } from "@/components/views/transferencias";

export const metadata: Metadata = { title: "Transferências" };

export default function Page() {
  return <TransfersView />;
}
