/* Auditoria: antes/depois, filtros, histórico de um registro e exportação CSV (também auditada). */
import { readFileSync } from "node:fs";
import { dialog, expect, leadHref, main, open, settle, test } from "./helpers";

test("edição aparece com antes → depois, IP e navegador; filtros e exportação funcionam", async ({ as }) => {
  const admin = await as("admin");
  await open(admin, await leadHref(admin, "Game Point")); // lead do Bruno
  await main(admin).getByRole("button", { name: "Editar" }).click();
  const oldCity = await admin.inputValue("#lf-city");
  await admin.fill("#lf-value", "7.300");
  await admin.fill("#lf-city", "Santos");
  await admin.click('dialog[open] button[type="submit"]');
  await settle(admin);
  await expect(dialog(admin)).toHaveCount(0);
  await expect(main(admin)).toContainText(/R\$\s7\.300/);

  await open(admin, "/auditoria?categoria=lead");
  const first = main(admin).locator("details").first();
  await first.locator("summary").click();
  await expect(first).toContainText("Lead editado");
  await expect(first).toContainText(oldCity || "(vazio)");
  await expect(first).toContainText("Santos");
  await expect(first).toContainText(/R\$\s7\.300/);
  await expect(first).toContainText(/Chrome/);

  await first.getByRole("link", { name: "Tudo deste registro" }).click();
  await admin.waitForURL("**registro=**");
  await expect(main(admin)).toContainText("Histórico de um registro");

  await open(admin, "/auditoria");
  await admin.selectOption('select[name="quem"]', { label: "Ana Souza" });
  await admin.getByRole("button", { name: "Filtrar" }).click();
  await admin.waitForURL("**quem=**");
  await expect(main(admin).locator("details summary").first()).toBeVisible();
  const rows = await main(admin).locator("details summary").allInnerTexts();
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((r) => r.includes("Ana Souza"))).toBe(true);
  expect(await open(admin, "/auditoria?de=2999-01-01")).toContain("Nenhum registro");

  await open(admin, "/auditoria?categoria=lead");
  const [dl] = await Promise.all([admin.waitForEvent("download"), admin.getByRole("link", { name: "Exportar CSV" }).click()]);
  const csv = readFileSync((await dl.path())!, "utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("Data e hora;Usuário");
  expect(csv.split("\r\n").slice(1).filter(Boolean).every((l) => /;lead\./.test(l))).toBe(true);
  expect(await open(admin, "/auditoria?categoria=audit")).toContain("Auditoria exportada");
});

test("ninguém além do admin lê a auditoria", async ({ as }) => {
  for (const who of ["gestor", "ana"] as const) {
    const page = await as(who);
    expect(await open(page, "/auditoria")).toContain("Acesso restrito");
    expect((await page.request.get("/auditoria/exportar")).status()).toBe(403);
  }
});
