/*
 * Teste de carga local:  npm run test:carga   (precisa de "npm run build" antes)
 *
 * 1. Recria prisma/carga.db (banco SEPARADO — nunca toca no prisma/dev.db) com o seed de teste.
 * 2. Insere milhares de leads/atividades de TESTE (scripts/carga-dados.ts).
 * 3. Sobe o sistema em http://localhost:3102 sobre esse banco.
 * 4. Entra como admin, gestora e vendedora e mede o tempo de resposta e o tamanho das páginas.
 * 5. Confere que, mesmo com volume, a vendedora não recebe lead de outro vendedor.
 *
 * Variáveis: CARGA_LEADS (padrão 6000), CARGA_REPETICOES (padrão 5).
 */
import { execSync, spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const PORT = 3102;
const BASE = `http://localhost:${PORT}`;
const RUNS = Number(process.env.CARGA_REPETICOES ?? 5);
const env = { ...process.env, DATABASE_URL: "file:./prisma/carga.db" };
const PASSWORD = "TesteOCDT2026";

for (const f of ["prisma/carga.db", "prisma/carga.db-wal", "prisma/carga.db-shm", "prisma/carga.db-journal"]) rmSync(f, { force: true });
execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
execSync("npx prisma db seed", { env, stdio: "pipe" });
execSync("npx tsx scripts/carga-dados.ts", { env, stdio: "inherit" });

if (await fetch(`${BASE}/login`).then(() => true, () => false)) {
  console.error(`A porta ${PORT} já está em uso. Feche o processo que está nela e rode de novo.`);
  process.exit(1);
}
const server = spawn("npx", ["next", "start", "-p", String(PORT)], { env, stdio: "ignore", detached: true });
const stop = () => { try { process.kill(-server.pid, "SIGTERM"); } catch {} };
process.on("exit", stop);

for (let i = 0; ; i++) {
  if (await fetch(`${BASE}/login`).then((r) => r.status < 500, () => false)) break;
  if (i > 120) throw new Error("O servidor não subiu");
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch();
const profiles = [
  { who: "Admin (Marcos)", email: "marcos@teste.ocdt", routes: ["/dashboard", "/dashboard?periodo=tudo", "/leads", "/leads?q=Carga%20Ana%2000042", "/funil", "/atividades", "/auditoria"] },
  { who: "Gestora (Juliana)", email: "juliana@teste.ocdt", routes: ["/dashboard", "/leads", "/funil", "/equipe"] },
  { who: "Vendedora (Ana)", email: "ana@teste.ocdt", routes: ["/dashboard", "/leads", "/funil", "/atividades"] },
];
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const rows = [];
let leak = false;

for (const p of profiles) {
  const ctx = await browser.newContext({ baseURL: BASE });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.fill("#login-email", p.email);
  await page.fill("#login-password", PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard");

  for (const route of p.routes) {
    // Tempo até a resposta COMPLETA (HTML + dados transmitidos), como o navegador recebe.
    const times = [];
    let bytes = 0;
    let body = "";
    for (let i = 0; i <= RUNS; i++) {
      const t0 = performance.now();
      const res = await ctx.request.get(route);
      body = await res.text();
      const ms = performance.now() - t0;
      if (res.status() >= 400) throw new Error(`${route} respondeu ${res.status()}`);
      if (i > 0) times.push(ms); // a 1ª é aquecimento
      bytes = Buffer.byteLength(body);
    }
    if (p.email.startsWith("ana") && /Carga (Bruno|Camila) \d/.test(body)) leak = true;

    // Tempo de abrir a página de verdade no navegador (até ficar pronta para uso).
    const t0 = performance.now();
    await page.goto(route);
    await page.locator("h1").first().waitFor();
    await page.waitForLoadState("networkidle");
    const browserMs = performance.now() - t0;

    rows.push({ perfil: p.who, rota: route, mediana: Math.round(median(times)), max: Math.round(Math.max(...times)), navegador: Math.round(browserMs), kb: Math.round(bytes / 1024) });
  }
  await ctx.close();
}
await browser.close();
stop();

const leads = execSync(`node -e "const D=require('better-sqlite3');const d=new D('prisma/carga.db');const c=(s)=>d.prepare(s).get().n;console.log(JSON.stringify({leads:c('select count(*) n from Lead'),atividades:c('select count(*) n from Activity')}))"`).toString().trim();
const header = "| Perfil | Página | Mediana (ms) | Máx. (ms) | Abrir no navegador (ms) | Tamanho (KB) |\n|---|---|---:|---:|---:|---:|";
const table = rows.map((r) => `| ${r.perfil} | \`${r.rota}\` | ${r.mediana} | ${r.max} | ${r.navegador} | ${r.kb} |`).join("\n");
const report = `# Resultado do teste de carga\n\nGerado em ${new Date().toLocaleString("pt-BR")} · banco: ${leads} · ${RUNS} repetições por página.\n\n${header}\n${table}\n\nVazamento entre vendedores com volume: ${leak ? "**ENCONTRADO**" : "nenhum"}.\n`;
mkdirSync("docs/etapa-12", { recursive: true });
writeFileSync(`docs/etapa-12/carga-${process.env.CARGA_LEADS ?? 6000}-leads.md`, report);
console.log("\n" + report);
if (leak) process.exit(1);
