/*
 * Cria o administrador (CEO) real do CRM, pelo terminal:
 *   npm run user:create-admin
 * A senha é digitada sem aparecer na tela e nunca fica salva em arquivo.
 */
import "dotenv/config";
import { createInterface } from "node:readline";
import { createPrismaClient } from "../src/server/db/create-client";
import { hashPassword, passwordProblems } from "../src/server/auth/password";
import { normalizeEmail } from "../src/server/auth/service";
import { audit } from "../src/server/audit";

const db = createPrismaClient();

// Uma única interface de leitura (funciona no terminal e com entrada redirecionada).
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
let muted = false;
// Enquanto a senha é digitada, nada do que a pessoa tecla aparece na tela.
const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput.bind(rl);
(rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => { if (!muted) write(s); };
const lines: string[] = [];
const waiting: ((l: string) => void)[] = [];
rl.on("line", (l) => (waiting.length ? waiting.shift()!(l) : lines.push(l)));

function ask(question: string, hidden = false): Promise<string> {
  process.stdout.write(question);
  muted = hidden;
  return new Promise((resolve) => {
    const done = (l: string) => {
      if (hidden) process.stdout.write("\n");
      muted = false;
      resolve(l.trim());
    };
    if (lines.length) done(lines.shift()!);
    else waiting.push(done);
  });
}

async function main() {
  console.log("\n— Criar administrador do CRM OCDT —\n");
  const name = await ask("Nome completo: ");
  if (name.length < 3) throw new Error("Nome muito curto.");
  const email = normalizeEmail(await ask("E-mail (login): "));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("E-mail inválido.");
  if (await db.user.findUnique({ where: { email } })) throw new Error("Já existe um usuário com este e-mail.");
  const jobTitle = (await ask("Cargo (ex.: CEO): ")) || "CEO";
  const password = await ask("Senha (mín. 10 caracteres, letras e números): ", true);
  const problem = passwordProblems(password);
  if (problem) throw new Error(problem);
  if ((await ask("Repita a senha: ", true)) !== password) throw new Error("As senhas não conferem.");

  const user = await db.user.create({
    data: { name, email, jobTitle, role: "ADMIN", passwordHash: await hashPassword(password), mustChangePassword: false },
  });
  await audit(db, { actorId: user.id, action: "user.created", entityType: "Usuário", entityId: user.id, summary: `Administrador ${name} criado pelo terminal` });
  console.log(`\n✔ Administrador criado: ${name} <${email}>. Entre em http://localhost:3000/login\n`);
}

main()
  .catch((e) => {
    console.error(`\n✖ ${e instanceof Error ? e.message : e}\n`);
    process.exitCode = 1;
  })
  .finally(() => {
    rl.close();
    return db.$disconnect();
  });
