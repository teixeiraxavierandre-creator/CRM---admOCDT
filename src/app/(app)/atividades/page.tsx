import type { Metadata } from "next";
import { ActivitiesView } from "@/components/views/atividades";

export const metadata: Metadata = { title: "Atividades" };

export default function Page() {
  return <ActivitiesView />;
}
