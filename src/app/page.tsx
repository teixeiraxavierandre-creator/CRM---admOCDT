import { redirect } from "next/navigation";

// A partir da Etapa 5, usuários sem sessão serão levados ao /login.
export default function Home() {
  redirect("/dashboard");
}
