// Prepara o projeto para rodar localmente (Windows, macOS ou Linux):
// cria o .env (se não existir), aplica as migrations e carrega os dados iniciais.
import { copyFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const run = (cmd) => execSync(cmd, { stdio: "inherit" });

if (!existsSync(".env")) {
  copyFileSync(".env.example", ".env");
  console.log("• .env criado a partir de .env.example");
}
run("npx prisma generate");
run("npx prisma migrate deploy");
run("npx prisma db seed");
console.log("\n✔ Pronto.");
console.log("  1. Crie o seu acesso de administrador: npm run user:create-admin");
console.log("  2. Rode o sistema: npm run dev  →  http://localhost:3000");
console.log("  Contas de TESTE (@teste.ocdt) usam a senha TesteOCDT2026 — veja docs/ETAPA-05-LOGIN.md");
