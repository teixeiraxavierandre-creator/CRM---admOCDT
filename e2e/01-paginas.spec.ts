/*
 * Todas as páginas × todos os perfis: carregam, têm título, não mostram lixo técnico,
 * não estouram no celular, passam na checagem de acessibilidade e respeitam as permissões.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, leadHref, main, open, test, type Who } from "./helpers";

const ALL = ["/dashboard", "/funil", "/leads", "/atividades", "/equipe", "/transferencias", "/usuarios", "/auditoria", "/configuracoes", "/conta"];
const ALLOWED: Record<Who, string[]> = {
  admin: ALL,
  gestor: ["/dashboard", "/funil", "/leads", "/atividades", "/equipe", "/transferencias", "/conta"],
  ana: ["/dashboard", "/funil", "/leads", "/atividades", "/configuracoes", "/conta"],
  bruno: ["/dashboard", "/funil", "/leads", "/atividades", "/configuracoes", "/conta"],
  camila: ["/dashboard", "/funil", "/leads", "/atividades", "/configuracoes", "/conta"],
};
// Um lead que cada perfil pode abrir (seed de teste).
const OWN_LEAD: Record<Who, string> = { admin: "Bistrô Alecrim", gestor: "Cantina da Nona", ana: "Bistrô Alecrim", bruno: "Cantina da Nona", camila: "Beatriz Nunes Arquitetura" };

const JUNK = /\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date/;

for (const who of ["admin", "gestor", "ana"] as Who[]) {
  test.describe(`perfil ${who}`, () => {
    for (const path of [...ALLOWED[who], `ficha: ${OWN_LEAD[who]}`]) {
      test(`${path} abre corretamente`, async ({ as }) => {
        const page = await as(who);
        const target = path.startsWith("ficha: ") ? await leadHref(page, OWN_LEAD[who]) : path;
        const text = await open(page, target);
        expect(text).not.toContain("Acesso restrito");
        expect(text, "texto técnico vazando na tela").not.toMatch(JUNK);
        await expect(page.locator("h1")).toHaveCount(1);

        // Acessibilidade (WCAG 2.1 A/AA): nenhuma falha grave ou crítica.
        const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}x) ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);

        // Links internos da página não levam a 404.
        const hrefs = await page.locator('#conteudo a[href^="/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
        for (const href of hrefs.filter((h) => !h.includes("/exportar")).slice(0, 25)) {
          const r = await page.request.get(href);
          expect(r.status(), `link ${href}`).toBeLessThan(400);
        }

        // Celular: sem rolagem horizontal da página.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(300);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, "rolagem horizontal no celular").toBeLessThanOrEqual(0);
      });
    }

    for (const path of ALL.filter((p) => !ALLOWED[who].includes(p))) {
      test(`${path} fica restrito`, async ({ as }) => {
        const page = await as(who);
        const text = await open(page, path);
        expect(text).toContain("Acesso restrito");
      });
    }

    test("menu mostra só o que o perfil pode usar", async ({ as }) => {
      const page = await as(who);
      await open(page, "/dashboard");
      const menu = await page.locator("aside nav").first().innerText();
      const labels: Record<string, string> = { "/equipe": "Equipe", "/transferencias": "Transferências", "/usuarios": "Usuários", "/auditoria": "Auditoria" };
      for (const [path, label] of Object.entries(labels)) {
        if (ALLOWED[who].includes(path)) expect(menu).toContain(label);
        else expect(menu).not.toContain(label);
      }
    });
  });
}

test("vendedores bruno e camila também carregam os próprios painéis", async ({ as }) => {
  for (const who of ["bruno", "camila"] as Who[]) {
    const page = await as(who);
    for (const path of ["/dashboard", "/funil", "/leads", await leadHref(page, OWN_LEAD[who])]) {
      const text = await open(page, path);
      expect(text).not.toMatch(JUNK);
    }
  }
});

test("tela de login: acessível, sem lixo técnico e responsiva", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("h1")).toHaveCount(1);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("endereço inexistente mostra página 404 amigável", async ({ as }) => {
  const page = await as("ana");
  const r = await page.goto("/pagina-que-nao-existe");
  expect(r?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  await expect(main(page)).toHaveCount(0);
});
