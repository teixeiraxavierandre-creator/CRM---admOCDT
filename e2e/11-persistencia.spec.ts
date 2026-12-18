/*
 * Persistência: o que foi gravado continua lá depois de "fechar e abrir" o sistema.
 * Sobe um SEGUNDO servidor (processo novo, sem memória do primeiro) sobre o mesmo banco
 * e confere os dados e a sessão.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { expect, main, open, settle, test, unique } from "./helpers";

const PORT = 3101;
let server: ChildProcess | undefined;

// Mata o grupo de processos inteiro: só matar o "npx" deixaria o next-server órfão na porta.
test.afterAll(() => {
  if (server?.pid) process.kill(-server.pid, "SIGTERM");
});

async function waitUp(url: string) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("servidor não subiu");
}

test("dados e sessão sobrevivem a um novo processo do servidor", async ({ as }) => {
  test.setTimeout(120_000);
  const ana = await as("ana");
  const company = unique("Persistência");
  await open(ana, "/leads");
  await ana.locator("header").getByRole("button", { name: "Novo lead" }).click();
  await ana.fill("#lf-name", "Contato Persistência");
  await ana.fill("#lf-company", company);
  await ana.fill("#lf-value", "9.900");
  await ana.click('dialog[open] button[type="submit"]');
  await ana.waitForURL(/\/leads\/[^/?]+$/);
  const leadPath = new URL(ana.url()).pathname;
  await ana.fill('textarea[name="body"]', "Anotação que precisa sobreviver");
  await ana.getByRole("button", { name: "Salvar anotação" }).click();
  await settle(ana);

  const busy = await fetch(`http://localhost:${PORT}/login`).then(() => true, () => false);
  expect(busy, `porta ${PORT} já está ocupada por outro processo`).toBe(false);
  server = spawn("npx", ["next", "start", "-p", String(PORT)], { env: { ...process.env, DATABASE_URL: "file:./prisma/e2e.db" }, stdio: "ignore", detached: true });
  await waitUp(`http://localhost:${PORT}/login`);

  // Mesmo cookie de sessão (a sessão está no banco, não na memória do servidor).
  await ana.goto(`http://localhost:${PORT}${leadPath}`);
  await ana.getByRole("heading", { name: company }).waitFor();
  const t = await main(ana).innerText();
  expect(t).toMatch(/R\$\s9\.900/);
  expect(t).toContain("Anotação que precisa sobreviver");
  await ana.goto(`http://localhost:${PORT}/funil`);
  await expect(main(ana)).toContainText(company);
});
