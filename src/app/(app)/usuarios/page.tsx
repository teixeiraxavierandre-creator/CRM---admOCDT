import type { Metadata } from "next";
import { UsersView } from "@/components/views/usuarios";

export const metadata: Metadata = { title: "Usuários" };

export default function Page() {
  return <UsersView />;
}
