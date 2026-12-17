import { redirect } from "next/navigation";

// Etapa 2: a página inicial leva ao design system para aprovação.
// Na Etapa 3 esta rota passa a ser o dashboard.
export default function Home() {
  redirect("/design-system");
}
